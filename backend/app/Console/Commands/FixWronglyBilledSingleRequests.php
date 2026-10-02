<?php

namespace App\Console\Commands;

use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use App\Models\CrmContract;
use App\Models\CrmInvoice;
use App\Models\CrmInvoiceItem;
use App\Models\ProdRequestInbox;
use App\Models\Service;

/**
 * Fixes two classes of billing problems for client-portal single-service requests:
 *
 *  Case A — Request wrongly attached to a purchased contract (original bug).
 *            These requests are moved to the correct auto-generated monthly
 *            single-service contract and given their own dedicated invoice.
 *
 *  Case B — Multiple requests sharing one invoice within an auto-generated
 *            single-service contract (old "group by month" behaviour).
 *            Each request is extracted into its own dedicated 1-item invoice.
 *            Rule: 1 request = 1 invoice.
 *
 * Usage:
 *   php artisan portal:fix-single-requests          -- dry-run (shows what would change)
 *   php artisan portal:fix-single-requests --fix    -- applies the corrections
 */
class FixWronglyBilledSingleRequests extends Command
{
    protected $signature = 'portal:fix-single-requests {--fix : Apply corrections (default is dry-run)}';
    protected $description = 'Ensure every portal single-service request has its own dedicated invoice (1 request = 1 invoice).';

    /** Marker in the notes of an auto-created single-service monthly contract. */
    private const SINGLE_CONTRACT_MARKER = 'Auto-created monthly single-service contract from client portal requests.';

    public function handle(): int
    {
        $dryRun = !$this->option('fix');

        if ($dryRun) {
            $this->warn('DRY-RUN mode — no changes will be written. Run with --fix to apply.');
        } else {
            $this->info('APPLY mode — corrections will be written to the database.');
        }

        $totalFixed   = 0;
        $totalSkipped = 0;

        $totalFixed   += $this->fixCaseA($dryRun, $totalSkipped);
        $this->line('');
        $totalFixed   += $this->fixCaseB($dryRun, $totalSkipped);

        $this->line('');
        if ($dryRun) {
            $this->warn('Re-run with --fix to apply all corrections.');
        } else {
            $this->info("All done. Fixed: {$totalFixed}  |  Skipped: {$totalSkipped}");
        }

        return 0;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Case A: Request is attached to a PURCHASED contract instead of the
    //         auto-generated single-service monthly contract.
    //         Fix: move request → single-service contract + dedicated invoice.
    // ─────────────────────────────────────────────────────────────────────────
    private function fixCaseA(bool $dryRun, int &$skipped): int
    {
        $this->line('<fg=cyan>── Case A: Requests wrongly on purchased contracts ──</>');

        $wrongRequests = ProdRequestInbox::with(['contract', 'service'])
            ->where('source', 'client_portal')
            ->whereNotIn('status', ['rejected', 'cancelled', 'completed'])
            ->whereNull('deleted_at')
            ->whereHas('contract', function ($q) {
                $q->where(function ($inner) {
                    $inner->where('service', '!=', 'Single Services')
                          ->orWhereNull('service');
                })
                ->where(function ($inner) {
                    $inner->whereNull('notes')
                          ->orWhereRaw('notes NOT LIKE ?', ['%Auto-created monthly single-service%']);
                });
            })
            ->get();

        if ($wrongRequests->isEmpty()) {
            $this->info('  No Case-A problems found.');
            return 0;
        }

        $this->table(
            ['Req ID', 'Title', 'Client', 'Current Contract', 'Service', 'Due Date', 'Status'],
            $wrongRequests->map(fn ($r) => [
                $r->id,
                mb_strimwidth((string) $r->title, 0, 40, '…'),
                $r->contract?->client_name ?? '—',
                $r->contract?->title ?? '—',
                $r->service?->name ?? '—',
                optional($r->due_date)->toDateString() ?? '—',
                $r->status,
            ])->toArray()
        );

        $this->info("  Found {$wrongRequests->count()} Case-A request(s).");

        if ($dryRun) {
            return 0;
        }

        if (!$this->confirm("Fix all {$wrongRequests->count()} Case-A request(s)?", true)) {
            $this->info('  Skipped (user aborted).');
            return 0;
        }

        $fixed = 0;

        foreach ($wrongRequests as $req) {
            $contract = $req->contract;
            $service  = $req->service;

            if (!$contract || !$service || !$req->due_date) {
                $this->warn("  Skipping request #{$req->id} — missing data.");
                $skipped++;
                continue;
            }

            $clientId    = $contract->crm_client_id;
            $clientName  = $contract->client_name;
            $due         = $req->due_date instanceof \Carbon\Carbon ? $req->due_date : Carbon::parse((string) $req->due_date);
            $contractTitle = $clientName . '_' . $due->format('F Y');
            $monthStart  = $due->copy()->startOfMonth()->toDateString();
            $monthEnd    = $due->copy()->endOfMonth()->toDateString();

            try {
                DB::transaction(function () use ($req, $clientId, $clientName, $service, $due, $contractTitle, $monthStart, $monthEnd) {
                    $singleContract = $this->findOrCreateSingleContract(
                        $clientId, $clientName, $service->id, $contractTitle, $monthStart, $monthEnd
                    );

                    $oldContractId = $req->crm_contract_id;
                    $invoice = $this->createDedicatedInvoice($singleContract, $clientId, $clientName, $service, $due);

                    // Re-point request.
                    $req->crm_contract_id = $singleContract->id;
                    $req->save();

                    // Remove item from old invoice (if it was ever added).
                    $this->removeItemFromOldInvoice($oldContractId, $service->name, $due);

                    $singleContract->update([
                        'value' => (float) CrmInvoice::where('crm_contract_id', $singleContract->id)
                            ->whereNotIn('status', ['cancelled'])->sum('total_amount'),
                    ]);

                    $this->info("  ✓ Req #{$req->id} moved → contract #{$singleContract->id} | invoice {$invoice->invoice_number}");
                });
                $fixed++;
            } catch (\Throwable $e) {
                $this->error("  ✗ Req #{$req->id}: {$e->getMessage()}");
                $skipped++;
            }
        }

        return $fixed;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Case B: Multiple requests sharing one invoice inside an auto-generated
    //         single-service contract. Rule: 1 request = 1 invoice.
    //         Fix: each request gets its own dedicated invoice extracted from
    //              the shared one (or created fresh when no item exists).
    // ─────────────────────────────────────────────────────────────────────────
    private function fixCaseB(bool $dryRun, int &$skipped): int
    {
        $this->line('<fg=cyan>── Case B: Requests sharing an invoice (1 request must = 1 invoice) ──</>');

        $autoContracts = CrmContract::whereRaw('notes LIKE ?', ['%Auto-created monthly single-service%'])
            ->get();

        if ($autoContracts->isEmpty()) {
            $this->info('  No auto single-service contracts found.');
            return 0;
        }

        // Collect all requests that don't yet have a dedicated invoice.
        $needsFix = [];

        foreach ($autoContracts as $contract) {
            $requests = ProdRequestInbox::where('crm_contract_id', $contract->id)
                ->where('source', 'client_portal')
                ->whereNotIn('status', ['rejected', 'cancelled'])
                ->whereNull('deleted_at')
                ->with('service')
                ->get();

            foreach ($requests as $req) {
                if (!$req->service || !$req->due_date) {
                    continue;
                }

                $dueFormatted  = Carbon::parse($req->due_date)->format('d M Y');
                $invoiceLabel  = $req->service->name . ' — ' . $dueFormatted;
                $itemDesc      = $req->service->name . ' (Due ' . $dueFormatted . ')';

                // Already has a dedicated invoice with exactly this service's line item?
                // We match by: contract + invoice label text + existence of the exact item.
                $alreadyDedicated = CrmInvoice::where('crm_contract_id', $contract->id)
                    ->where('service', $invoiceLabel)
                    ->whereNotIn('status', ['cancelled'])
                    ->whereHas('items', fn ($q) => $q->where('description', $itemDesc))
                    ->withCount('items')
                    ->get()
                    ->contains(fn ($inv) => $inv->items_count === 1);

                if ($alreadyDedicated) {
                    continue; // Already correct — skip.
                }

                $needsFix[] = [
                    'req'          => $req,
                    'contract'     => $contract,
                    'dueFormatted' => $dueFormatted,
                    'invoiceLabel' => $invoiceLabel,
                    'itemDesc'     => $itemDesc,
                ];
            }
        }

        if (empty($needsFix)) {
            $this->info('  No Case-B problems found. Every request already has its own invoice.');
            return 0;
        }

        $this->table(
            ['Req ID', 'Title', 'Contract', 'Service', 'Due Date', 'Status'],
            array_map(fn ($row) => [
                $row['req']->id,
                mb_strimwidth((string) $row['req']->title, 0, 40, '…'),
                $row['contract']->title,
                $row['req']->service->name,
                optional($row['req']->due_date)->toDateString() ?? '—',
                $row['req']->status,
            ], $needsFix)
        );

        $this->info('  Found ' . count($needsFix) . ' request(s) that need a dedicated invoice.');

        if ($dryRun) {
            return 0;
        }

        if (!$this->confirm('Create dedicated invoices for all ' . count($needsFix) . ' request(s)?', true)) {
            $this->info('  Skipped (user aborted).');
            return 0;
        }

        $fixed = 0;

        foreach ($needsFix as $row) {
            /** @var ProdRequestInbox $req */
            $req      = $row['req'];
            $contract = $row['contract'];
            $service  = $req->service;
            $due      = $req->due_date instanceof \Carbon\Carbon ? $req->due_date : Carbon::parse((string) $req->due_date);
            $itemDesc = $row['itemDesc'];

            try {
                DB::transaction(function () use ($req, $contract, $service, $due, $itemDesc) {

                    $linePrice    = (float) ($service->pricing_amount ?? 0);
                    $invoiceLabel = $service->name . ' — ' . $due->format('d M Y');
                    $clientId     = $contract->crm_client_id;
                    $clientName   = $contract->client_name;

                    // ── Step 1: find the existing shared item BEFORE we create
                    //   anything, so timestamp ties can never confuse the lookup.
                    $sharedItem = CrmInvoiceItem::whereHas(
                            'invoice',
                            fn ($q) => $q->where('crm_contract_id', $contract->id)
                                         ->whereNotIn('status', ['paid', 'cancelled'])
                        )
                        ->where('description', $itemDesc)
                        ->oldest('id')
                        ->first();

                    $sharedInvoiceId = $sharedItem?->crm_invoice_id;

                    // ── Step 2: create the dedicated invoice + item.
                    $invoice = CrmInvoice::create([
                        'crm_contract_id' => $contract->id,
                        'crm_client_id'   => $clientId,
                        'service_id'      => $service->id,
                        'package_id'      => null,
                        'invoice_number'  => CrmInvoice::nextNumber(),
                        'client_name'     => $clientName,
                        'service'         => $invoiceLabel,
                        'amount'          => $linePrice,
                        'tax_amount'      => 0,
                        'total_amount'    => $linePrice,
                        'currency'        => 'USD',
                        'status'          => 'pending',
                        'issue_date'      => now()->toDateString(),
                        'due_date'        => $due->toDateString(),
                        'notes'           => 'Single service request from client portal.',
                        'created_by'      => null,
                    ]);

                    CrmInvoiceItem::create([
                        'crm_invoice_id' => $invoice->id,
                        'description'    => $itemDesc,
                        'quantity'       => 1,
                        'unit_price'     => $linePrice,
                        'total'          => $linePrice,
                        'sort_order'     => 0,
                    ]);

                    // ── Step 3: remove the pre-located item from the shared invoice.
                    if ($sharedItem && $sharedInvoiceId && $sharedInvoiceId !== $invoice->id) {
                        $sharedItem->delete();

                        // Recalculate shared invoice totals.
                        $newTotal = (float) CrmInvoiceItem::where('crm_invoice_id', $sharedInvoiceId)->sum('total');
                        $shared   = CrmInvoice::find($sharedInvoiceId);
                        if ($shared) {
                            if ($newTotal <= 0 && CrmInvoiceItem::where('crm_invoice_id', $sharedInvoiceId)->count() === 0) {
                                $shared->update(['status' => 'cancelled', 'amount' => 0, 'total_amount' => 0]);
                                $this->line("  Cancelled now-empty shared invoice #{$shared->invoice_number}");
                            } else {
                                $shared->update(['amount' => $newTotal, 'total_amount' => $newTotal]);
                            }
                        }
                    }

                    // Recalculate contract running total.
                    $contract->update([
                        'value' => (float) CrmInvoice::where('crm_contract_id', $contract->id)
                            ->whereNotIn('status', ['cancelled'])->sum('total_amount'),
                    ]);

                    $this->info("  ✓ Req #{$req->id} → invoice {$invoice->invoice_number} ({$invoiceLabel} \${$linePrice})");
                });

                $fixed++;
            } catch (\Throwable $e) {
                $this->error("  ✗ Req #{$req->id}: {$e->getMessage()}");
                $skipped++;
            }
        }

        return $fixed;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Helpers
    // ─────────────────────────────────────────────────────────────────────────

    private function findOrCreateSingleContract(
        int $clientId, string $clientName, int $serviceId,
        string $title, string $monthStart, string $monthEnd
    ): CrmContract {
        $contract = CrmContract::where('crm_client_id', $clientId)
            ->where('title', $title)
            ->whereIn('status', ['active', 'pending'])
            ->whereRaw('notes LIKE ?', ['%Auto-created monthly single-service%'])
            ->first();

        if (!$contract) {
            $contract = CrmContract::create([
                'crm_client_id' => $clientId,
                'service_id'    => $serviceId,
                'client_name'   => $clientName,
                'title'         => $title,
                'service'       => 'Single Services',
                'value'         => 0,
                'currency'      => 'USD',
                'contract_type' => 'monthly',
                'status'        => 'active',
                'start_date'    => $monthStart,
                'end_date'      => $monthEnd,
                'notes'         => self::SINGLE_CONTRACT_MARKER,
                'progress'      => 0,
                'signed'        => true,
                'signed_by'     => $clientName,
                'signed_at'     => now(),
            ]);
            $this->line("  Created single-service contract: {$title} (ID {$contract->id})");
        }

        return $contract;
    }

    private function createDedicatedInvoice(
        CrmContract $contract, int $clientId, string $clientName, Service $service, Carbon $due
    ): CrmInvoice {
        $linePrice    = (float) ($service->pricing_amount ?? 0);
        $invoiceLabel = $service->name . ' — ' . $due->format('d M Y');
        $itemDesc     = $service->name . ' (Due ' . $due->format('d M Y') . ')';

        $invoice = CrmInvoice::create([
            'crm_contract_id' => $contract->id,
            'crm_client_id'   => $clientId,
            'service_id'      => $service->id,
            'package_id'      => null,
            'invoice_number'  => CrmInvoice::nextNumber(),
            'client_name'     => $clientName,
            'service'         => $invoiceLabel,
            'amount'          => $linePrice,
            'tax_amount'      => 0,
            'total_amount'    => $linePrice,
            'currency'        => 'USD',
            'status'          => 'pending',
            'issue_date'      => now()->toDateString(),
            'due_date'        => $due->toDateString(),
            'notes'           => 'Single service request from client portal.',
            'created_by'      => null,
        ]);

        CrmInvoiceItem::create([
            'crm_invoice_id' => $invoice->id,
            'description'    => $itemDesc,
            'quantity'       => 1,
            'unit_price'     => $linePrice,
            'total'          => $linePrice,
            'sort_order'     => 0,
        ]);

        return $invoice;
    }

    private function removeItemFromOldInvoice(int $contractId, string $serviceName, Carbon $due): void
    {
        $oldInvoice = CrmInvoice::where('crm_contract_id', $contractId)
            ->whereNotIn('status', ['paid'])
            ->orderByDesc('id')
            ->first();

        if (!$oldInvoice) {
            return;
        }

        $dueFmt  = $due->format('d M Y');
        $removed = CrmInvoiceItem::where('crm_invoice_id', $oldInvoice->id)
            ->where('description', 'LIKE', '%' . $serviceName . '%')
            ->where('description', 'LIKE', "%{$dueFmt}%")
            ->delete();

        if ($removed > 0) {
            $newTotal = (float) CrmInvoiceItem::where('crm_invoice_id', $oldInvoice->id)->sum('total');
            $oldInvoice->update(['amount' => $newTotal, 'total_amount' => $newTotal]);
            $this->line("  Removed {$removed} item(s) from old invoice #{$oldInvoice->invoice_number}");
        }
    }
}

