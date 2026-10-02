<?php

namespace App\Services;

use App\Constants\CreditFlow;
use App\Models\ContractPeriod;
use App\Models\CreditCatalogue;
use App\Models\CreditTopupRequest;
use App\Models\ProdDeliverable;
use App\Models\CrmContract;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class CreditService
{
    // ─── Wallet Overview ───────────────────────────────────────────────

    /**
     * Return full wallet summary for a contract period.
     */
    public function walletSummary(ContractPeriod $period): array
    {
        $period->load(['deliverables', 'topupRequests.requestedByUser']);
        return $period->wallet_summary;
    }

    // ─── Credit Check ──────────────────────────────────────────────────

    /**
     * Check if the period has enough credits for a given cost.
     */
    public function checkCredits(ContractPeriod $period, int $cost): array
    {
        $remaining  = $period->credits_remaining;
        $canAfford  = $remaining >= $cost;
        $shortfall  = $canAfford ? 0 : ($cost - $remaining);
        $topupRate  = $period->contract?->package?->topup_rate ?? 2.00;
        $shortfallRm = round($shortfall * $topupRate, 2);

        return [
            'can_afford'   => $canAfford,
            'remaining'    => $remaining,
            'cost'         => $cost,
            'shortfall'    => $shortfall,
            'shortfall_rm' => $shortfallRm,
            'topup_rate'   => $topupRate,
        ];
    }

    // ─── Deduct / Release ──────────────────────────────────────────────

    /**
     * Apply credit deduction on a deliverable (marks credits_deducted = true).
     * Does NOT enforce the check — caller must call checkCredits first if needed.
     */
    public function deductCredits(ProdDeliverable $deliverable): bool
    {
        if ($deliverable->credits_deducted) {
            return false; // already deducted
        }

        $deliverable->update(['credits_deducted' => true]);

        Log::info('CreditService: deducted', [
            'deliverable_id' => $deliverable->id,
            'credit_cost'    => $deliverable->credit_cost,
            'period_id'      => $deliverable->contract_period_id,
        ]);

        return true;
    }

    /**
     * Release credits back to pool (e.g., when deliverable is deleted).
     */
    public function releaseCredits(ProdDeliverable $deliverable): void
    {
        if ($deliverable->credits_deducted) {
            $deliverable->update(['credits_deducted' => false]);
        }
    }

    // ─── Auto-Deduct ───────────────────────────────────────────────────

    /**
     * For a given period, find all auto_monthly items configured on the
     * contract's package (via suggested_items) and create deliverables + deduct credits.
     */
    public function autoDeductForPeriod(ContractPeriod $period): array
    {
        if ($period->auto_deducted) {
            return ['skipped' => true, 'reason' => 'already auto-deducted'];
        }

        $contract = $period->contract()->with('package')->first();
        if (!$contract || !$contract->package) {
            return ['skipped' => true, 'reason' => 'no contract or package'];
        }

        $suggestedItems = $contract->package->suggested_items ?? [];
        $autoItems = array_filter($suggestedItems, fn($i) => !empty($i['is_auto']));

        if (empty($autoItems)) {
            return ['skipped' => true, 'reason' => 'no auto items configured'];
        }

        // Allocate monthly credits if not set
        if ($period->credits_allocated === 0) {
            $period->update([
                'credits_allocated' => $contract->package->monthly_credits,
            ]);
            $period->refresh();
        }

        $created = [];
        $totalCost = 0;

        DB::beginTransaction();
        try {
            foreach ($autoItems as $item) {
                $catalogueId = $item['catalogue_id'] ?? null;
                $qty         = max(1, (int)($item['qty'] ?? 1));

                if (!$catalogueId) {
                    continue;
                }

                $catalogue = CreditCatalogue::find($catalogueId);
                if (!$catalogue || $catalogue->deduct_type !== CreditFlow::DEDUCT_AUTO_MONTHLY) {
                    continue;
                }

                for ($q = 0; $q < $qty; $q++) {
                    $deliverable = ProdDeliverable::create([
                        'crm_contract_id'     => $contract->id,
                        'contract_period_id'  => $period->id,
                        'name'                => $catalogue->name . ' — ' . $period->period_month,
                        'type'                => strtolower(str_replace(' ', '_', $catalogue->name)),
                        'status'              => 'pending',
                        'request_date'        => $period->period_start,
                        'requested_by'        => 'system',
                        'catalogue_id'        => $catalogue->id,
                        'credit_cost'         => $catalogue->credit_cost,
                        'deduct_type'         => CreditFlow::DEDUCT_AUTO_MONTHLY,
                        'credits_deducted'    => true,
                    ]);

                    $created[]  = $deliverable->id;
                    $totalCost += $catalogue->credit_cost;
                }
            }

            $period->update([
                'auto_deducted'    => true,
                'auto_deducted_at' => now(),
            ]);

            DB::commit();
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('CreditService autoDeductForPeriod failed', ['error' => $e->getMessage(), 'period_id' => $period->id]);
            return ['skipped' => true, 'reason' => $e->getMessage()];
        }

        return [
            'skipped'      => false,
            'period_id'    => $period->id,
            'deliverables' => $created,
            'total_cost'   => $totalCost,
        ];
    }

    // ─── Top-Up ────────────────────────────────────────────────────────

    /**
     * Create a top-up request for a contract period.
     */
    public function requestTopup(
        ContractPeriod $period,
        int $credits,
        int $userId,
        ?int $deliverableId = null,
        ?string $reason = null
    ): CreditTopupRequest {
        $topupRate = $period->contract?->package?->topup_rate ?? 2.00;
        $amountRm  = round($credits * $topupRate, 2);

        return CreditTopupRequest::create([
            'contract_period_id' => $period->id,
            'deliverable_id'     => $deliverableId,
            'requested_by'       => $userId,
            'credits_requested'  => $credits,
            'amount_rm'          => $amountRm,
            'status'             => 'pending',
            'reason'             => $reason,
        ]);
    }

    /**
     * Approve a top-up request — add credits to the period wallet.
     */
    public function approveTopup(CreditTopupRequest $topup, int $approvedBy): void
    {
        DB::transaction(function () use ($topup, $approvedBy) {
            $topup->update([
                'status'      => 'approved',
                'approved_by' => $approvedBy,
                'approved_at' => now(),
            ]);

            $topup->period()->increment('credits_topup', $topup->credits_requested);
        });
    }

    /**
     * Reject a top-up request.
     */
    public function rejectTopup(CreditTopupRequest $topup, int $approvedBy, ?string $note = null): void
    {
        $topup->update([
            'status'         => 'rejected',
            'approved_by'    => $approvedBy,
            'approved_at'    => now(),
            'rejection_note' => $note,
        ]);
    }

    // ─── Override ──────────────────────────────────────────────────────

    /**
     * Allow a deliverable to proceed despite insufficient credits (staff override).
     * Marks credits as deducted anyway (overdraft).
     */
    public function overrideCredit(ProdDeliverable $deliverable, int $overriddenBy, string $reason): void
    {
        $deliverable->update([
            'credits_deducted' => true,
            'override_by'      => $overriddenBy,
            'override_reason'  => $reason,
        ]);
    }

    // ─── Rollover ──────────────────────────────────────────────────────

    /**
     * Roll unused credits from $fromPeriod into the next period (if rollover is enabled).
     */
    public function rolloverCredits(ContractPeriod $fromPeriod): ?ContractPeriod
    {
        $contract = $fromPeriod->contract()->with('package')->first();
        if (!$contract || !$contract->package || !$contract->package->credit_rollover) {
            return null;
        }

        $remaining = $fromPeriod->credits_remaining;
        if ($remaining <= 0) {
            return null;
        }

        // Find or create the next period
        $nextMonth = Carbon::parse($fromPeriod->period_month . '-01')->addMonth()->format('Y-m');

        $nextPeriod = ContractPeriod::firstOrCreate(
            ['crm_contract_id' => $contract->id, 'period_month' => $nextMonth],
            [
                'period_start'      => Carbon::parse($nextMonth . '-01')->toDateString(),
                'period_end'        => Carbon::parse($nextMonth . '-01')->endOfMonth()->toDateString(),
                'request_cutoff'    => Carbon::parse($nextMonth . '-15')->toDateString(),
                'status'            => 'open',
                'credits_allocated' => $contract->package->monthly_credits,
            ]
        );

        $nextPeriod->increment('credits_rolled_over', $remaining);
        $nextPeriod->refresh();

        return $nextPeriod;
    }
}
