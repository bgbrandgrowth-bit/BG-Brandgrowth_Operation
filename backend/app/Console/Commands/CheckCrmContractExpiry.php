<?php

namespace App\Console\Commands;

use App\Models\CrmContract;
use App\Models\ProdRequestInbox;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

/**
 * GAP 6 — Daily CRM contract expiry check.
 *
 * - Marks active CRM contracts as 'expired' when end_date has passed.
 * - Creates a renewal-reminder inbox notification for contracts expiring
 *   within the next NOTICE_DAYS days (default: 14) — deduped so only
 *   one notice is created per contract per day.
 */
class CheckCrmContractExpiry extends Command
{
    protected const NOTICE_DAYS = 14;

    protected $signature   = 'crm:check-contract-expiry';
    protected $description = 'Expire past-due CRM contracts and send renewal reminders for upcoming expirations';

    public function handle(): int
    {
        $today = Carbon::today();

        // ── 1. Mark expired contracts ────────────────────────────────────
        $expired = CrmContract::where('status', 'active')
            ->whereNotNull('end_date')
            ->where('end_date', '<', $today)
            ->whereNull('deleted_at')
            ->get();

        foreach ($expired as $contract) {
            $contract->update(['status' => 'expired']);
            $this->line("Marked expired: CRM Contract #{$contract->id} — {$contract->title} (client: {$contract->client_name})");
        }

        $this->info("Expired: {$expired->count()} contract(s).");

        // ── 2. Renewal reminders for expiring-soon contracts ─────────────
        $cutoff = $today->copy()->addDays(self::NOTICE_DAYS);

        $expiringSoon = CrmContract::where('status', 'active')
            ->whereNotNull('end_date')
            ->where('end_date', '>=', $today)
            ->where('end_date', '<=', $cutoff)
            ->whereNull('deleted_at')
            ->get();

        $reminded = 0;

        foreach ($expiringSoon as $contract) {
            // Dedup: skip if we already sent a renewal alert today for this contract
            $alreadyNotified = ProdRequestInbox::where('crm_contract_id', $contract->id)
                ->where('source', 'system')
                ->where('type', 'renewal_alert')
                ->whereDate('created_at', $today)
                ->exists();

            if ($alreadyNotified) {
                continue;
            }

            $daysLeft = (int) $today->diffInDays($contract->end_date);
            $label    = $daysLeft === 0 ? 'today' : "in {$daysLeft} day" . ($daysLeft > 1 ? 's' : '');

            try {
                ProdRequestInbox::create([
                    'crm_contract_id' => $contract->id,
                    'title'           => "Renewal Reminder: {$contract->title}",
                    'type'            => 'renewal_alert',
                    'description'     => "Contract for {$contract->client_name} expires {$label} ({$contract->end_date->toDateString()}). "
                        . "Please follow up with the client to discuss renewal.",
                    'status'          => 'new',
                    'source'          => 'system',
                    'requested_by'    => 'System',
                ]);

                $this->line("Renewal reminder created: Contract #{$contract->id} (expires {$contract->end_date->toDateString()})");
                $reminded++;
            } catch (\Exception $e) {
                Log::warning("checkCrmContractExpiry: failed to create reminder for contract #{$contract->id}: " . $e->getMessage());
            }
        }

        $this->info("Renewal reminders sent: {$reminded} contract(s).");

        return Command::SUCCESS;
    }
}
