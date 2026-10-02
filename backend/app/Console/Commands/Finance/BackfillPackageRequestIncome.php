<?php

namespace App\Console\Commands\Finance;

use App\Models\CrmContract;
use App\Models\IncomeRecord;
use App\Models\ProdRequestInbox;
use Illuminate\Console\Command;

class BackfillPackageRequestIncome extends Command
{
    protected $signature = 'finance:backfill-package-request-income
                            {--dry-run : Preview changes without saving}';

    protected $description = 'Create income records for package-based service requests that have no invoice (covered by subscription).';

    public function handle(): int
    {
        $dryRun = $this->option('dry-run');

        // Find package-based requests: no CRM invoice, have a service with price > 0,
        // and no income record already linked via reference_number.
        $requests = ProdRequestInbox::whereNull('crm_invoice_id')
            ->whereNotNull('service_id')
            ->whereNull('deleted_at')
            ->with(['service', 'contract.client'])
            ->get();

        $created  = 0;
        $skipped  = 0;

        foreach ($requests as $req) {
            $service = $req->service;
            if (!$service || (float) ($service->pricing_amount ?? 0) <= 0) {
                $skipped++;
                continue;
            }

            // Skip if income record already exists for this request.
            if (IncomeRecord::where('reference_number', 'REQ-' . $req->id)->exists()) {
                $skipped++;
                continue;
            }

            $client   = $req->contract?->client;
            $contract = $req->contract;
            $price    = (float) $service->pricing_amount;
            $dueDate  = $req->due_date ?? $req->created_at?->toDateString() ?? now()->toDateString();
            $paidDate = $req->created_at?->toDateString() ?? now()->toDateString();

            if ($dryRun) {
                $this->line("  [DRY] REQ-{$req->id} | {$client?->company_name} | {$service->name} | \${$price}");
            } else {
                IncomeRecord::create([
                    'client_id'        => $client?->id,
                    'income_type'      => 'one_time_service',
                    'service_name'     => $service->name,
                    'reference_number' => 'REQ-' . $req->id,
                    'amount'           => $price,
                    'received_amount'  => $price,
                    'remaining_amount' => 0,
                    'invoice_date'     => $paidDate,
                    'due_date'         => $dueDate,
                    'payment_date'     => $paidDate,
                    'payment_status'   => 'paid',
                    'notes'            => 'Service covered by package subscription. Contract: ' . ($contract?->title ?? '#' . ($contract?->id ?? '?')) . '.',
                    'created_by'       => 1,
                ]);
            }

            $created++;
        }

        $label = $dryRun ? 'Would create' : 'Created';
        $this->info("Backfill complete — {$label}: {$created}, Skipped (no price / already exists): {$skipped}");

        return self::SUCCESS;
    }
}
