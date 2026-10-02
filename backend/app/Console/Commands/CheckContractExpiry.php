<?php

namespace App\Console\Commands;

use App\Models\Contract;
use Carbon\Carbon;
use Illuminate\Console\Command;

class CheckContractExpiry extends Command
{
    protected $signature   = 'contracts:check-expiry';
    protected $description = 'Mark expired contracts and flag expiring-soon contracts';

    public function handle(): int
    {
        $today = Carbon::today();

        // 1. Mark active contracts whose end_date has passed as expired
        $expired = Contract::where('status', 'active')
            ->whereNotNull('end_date')
            ->where('end_date', '<', $today)
            ->get();

        foreach ($expired as $contract) {
            $contract->update(['status' => 'expired']);
            $this->line("Marked expired: Contract #{$contract->id} (User {$contract->user_id})");
        }

        // 2. Set notified_at on expiring-soon contracts (for future email/notification)
        $expiringSoon = Contract::where('status', 'active')
            ->whereNotNull('end_date')
            ->whereNull('notified_at')
            ->whereRaw('end_date <= DATE_ADD(CURDATE(), INTERVAL notice_days DAY)')
            ->where('end_date', '>=', $today)
            ->get();

        foreach ($expiringSoon as $contract) {
            $contract->update(['notified_at' => now()]);
            $this->line("Flagged expiring soon: Contract #{$contract->id} (User {$contract->user_id}, ends {$contract->end_date->toDateString()})");
        }

        $this->info("Done. Expired: {$expired->count()}, Flagged: {$expiringSoon->count()}");

        return Command::SUCCESS;
    }
}
