<?php

namespace App\Console\Commands;

use App\Models\CrmInvoice;
use App\Models\IncomeRecord;
use Illuminate\Console\Command;

class SyncCrmInvoicesToIncome extends Command
{
    protected $signature   = 'finance:sync-crm-invoices {--force : Re-sync even if record already exists}';
    protected $description = 'Import / sync CRM invoices into finance income_records';

    public function handle(): int
    {
        $invoices = CrmInvoice::withTrashed(false)->get();

        $created = $updated = $skipped = 0;

        foreach ($invoices as $invoice) {
            $isPaid   = $invoice->status === 'paid';
            $amount   = (float) $invoice->total_amount;
            $received = $isPaid ? $amount : 0.0;

            $statusMap = [
                'paid'      => 'paid',
                'overdue'   => 'overdue',
                'cancelled' => 'cancelled',
            ];
            $paymentStatus = $statusMap[$invoice->status] ?? 'unpaid';

            $payload = [
                'client_id'       => $invoice->crm_client_id,
                'crm_deal_id'     => $invoice->id,
                'income_type'     => 'client_invoice',
                'service_name'    => $invoice->service ?? null,
                'invoice_number'  => $invoice->invoice_number,
                'amount'          => $amount,
                'received_amount' => $received,
                'remaining_amount'=> $amount - $received,
                'invoice_date'    => $invoice->issue_date,
                'due_date'        => $invoice->due_date,
                'payment_date'    => $invoice->paid_date,
                'payment_status'  => $paymentStatus,
                'notes'           => $invoice->notes,
                'created_by'      => $invoice->created_by ?? 1,
            ];

            $existing = IncomeRecord::where('invoice_number', $invoice->invoice_number)->first();

            if ($existing) {
                if ($this->option('force')) {
                    $existing->update($payload);
                    $updated++;
                } else {
                    $skipped++;
                }
            } else {
                IncomeRecord::create($payload);
                $created++;
            }
        }

        $this->info("Sync complete — Created: {$created}, Updated: {$updated}, Skipped: {$skipped}");
        return self::SUCCESS;
    }
}
