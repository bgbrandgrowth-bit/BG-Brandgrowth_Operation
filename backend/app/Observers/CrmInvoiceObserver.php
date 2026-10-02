<?php

namespace App\Observers;

use App\Models\CrmInvoice;
use App\Models\IncomeRecord;
use Illuminate\Support\Facades\Log;

class CrmInvoiceObserver
{
    /**
     * Map a CrmInvoice status to an IncomeRecord payment_status.
     */
    private function mapStatus(string $status): string
    {
        return match ($status) {
            'paid'      => 'paid',
            'overdue'   => 'overdue',
            'cancelled' => 'cancelled',
            default     => 'unpaid',   // pending, partial, etc.
        };
    }

    /**
     * Build the income record payload from a CRM invoice.
     */
    private function payload(CrmInvoice $invoice): array
    {
        $isPaid      = $invoice->status === 'paid';
        $amount      = (float) $invoice->total_amount;
        $received    = $isPaid ? $amount : 0.0;
        $remaining   = $amount - $received;

        return [
            'client_id'      => $invoice->crm_client_id,
            'crm_deal_id'    => $invoice->id,          // back-reference to crm_invoice
            'income_type'    => 'client_invoice',
            'service_name'   => $invoice->service ?? null,
            'invoice_number' => $invoice->invoice_number,
            'amount'         => $amount,
            'received_amount'=> $received,
            'remaining_amount'=> $remaining,
            'invoice_date'   => $invoice->issue_date,
            'due_date'       => $invoice->due_date,
            'payment_date'   => $invoice->paid_date,
            'payment_status' => $this->mapStatus($invoice->status),
            'notes'          => $invoice->notes,
            'created_by'     => $invoice->created_by ?? 1,
        ];
    }

    /**
     * When a CRM invoice is created, create a matching income record.
     */
    public function created(CrmInvoice $invoice): void
    {
        try {
            // Skip if already synced
            if (IncomeRecord::where('invoice_number', $invoice->invoice_number)->exists()) {
                return;
            }
            IncomeRecord::create($this->payload($invoice));
        } catch (\Throwable $e) {
            Log::warning("CrmInvoiceObserver@created failed for invoice {$invoice->id}: " . $e->getMessage());
        }
    }

    /**
     * When a CRM invoice is updated, update the linked income record.
     */
    public function updated(CrmInvoice $invoice): void
    {
        try {
            $record = IncomeRecord::where('invoice_number', $invoice->invoice_number)->first();

            if ($record) {
                $record->update($this->payload($invoice));
            } else {
                // Wasn't synced yet — create it now
                IncomeRecord::create($this->payload($invoice));
            }
        } catch (\Throwable $e) {
            Log::warning("CrmInvoiceObserver@updated failed for invoice {$invoice->id}: " . $e->getMessage());
        }
    }
}
