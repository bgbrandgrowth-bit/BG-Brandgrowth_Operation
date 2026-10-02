<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use App\Models\CrmContract;
use App\Models\ContractPeriod;
use App\Models\ContractPeriodQuota;
use App\Models\ProdDeliverable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class ContractPeriodController extends Controller
{
    // ─── GET /work/production/contracts/{contractId}/periods ──────────
    public function index(int $contractId)
    {
        $contract = CrmContract::findOrFail($contractId);

        $periods = ContractPeriod::with('quotas')
            ->where('crm_contract_id', $contractId)
            ->orderBy('period_month')
            ->get();

        return response()->json([
            'data' => $periods->map(fn ($p) => $this->formatPeriod($p)),
        ]);
    }

    // ─── POST /work/production/contracts/{contractId}/periods/generate ─
    public function generate(Request $request, int $contractId)
    {
        $contract   = CrmContract::with('package')->findOrFail($contractId);
        $cutoffDay  = (int) $request->input('cutoff_day', 15);

        $contract->generatePeriods($cutoffDay);

        $periods = ContractPeriod::with('quotas')
            ->where('crm_contract_id', $contractId)
            ->orderBy('period_month')
            ->get();

        return response()->json([
            'message' => 'Periods generated successfully.',
            'data'    => $periods->map(fn ($p) => $this->formatPeriod($p)),
        ]);
    }

    // ─── GET /work/production/contracts/{contractId}/quota-check ──────
    // ?type=design&request_date=2026-03-16&cutoff_day=15
    public function quotaCheck(Request $request, int $contractId)
    {
        $contract = CrmContract::with('package')->findOrFail($contractId);

        $type        = $request->query('type');
        $requestDate = $request->query('request_date', today()->toDateString());
        $cutoffDay   = (int) $request->query('cutoff_day', 15);

        // Resolve which period this request falls into
        $period = ContractPeriod::resolvePeriodForDate($contract, $requestDate, $cutoffDay);
        $period->load('quotas');

        $quotaConfig = (array) ($contract->package?->quota_config ?? []);

        // Build per-type quota info for this period
        $quotaRows = [];
        foreach ($quotaConfig as $t => $allocated) {
            $quota = $period->quotas->firstWhere('quota_type', $t);
            $used  = $quota ? $quota->used : 0;
            $carryIn = $quota ? $quota->carry_over_in : 0;
            $total = (int) $allocated + $carryIn;
            $available = max(0, $total - $used);

            $quotaRows[$t] = [
                'allocated'     => (int) $allocated,
                'carry_over_in' => $carryIn,
                'used'          => $used,
                'available'     => $available,
                'is_exceeded'   => $available <= 0,
            ];
        }

        // Can request this type?
        $selectedQuota = $type ? ($quotaRows[$type] ?? null) : null;
        $isExtra       = $selectedQuota && $selectedQuota['is_exceeded'];
        $noQuotaConfig = empty($quotaConfig);

        // Cutoff warning
        $requestCarbon = Carbon::parse($requestDate);
        $pastCutoff    = $period->request_cutoff && $requestCarbon->gt($period->request_cutoff);

        return response()->json([
            'period'         => $this->formatPeriod($period),
            'quota_by_type'  => $quotaRows,
            'selected_type'  => $selectedQuota,
            'is_extra'       => $isExtra,
            'no_quota_config'=> $noQuotaConfig,
            'past_cutoff'    => $pastCutoff,
        ]);
    }

    // ─── PATCH /work/production/deliverables/{deliverableId}/carry-over ─
    public function carryOver(Request $request, int $deliverableId)
    {
        $deliverable = ProdDeliverable::findOrFail($deliverableId);

        if (! $deliverable->contract_period_id) {
            return response()->json(['error' => 'Deliverable has no period assigned.'], 422);
        }

        $currentPeriod = ContractPeriod::with('quotas')->findOrFail($deliverable->contract_period_id);
        $contract      = CrmContract::with('package')->findOrFail($deliverable->crm_contract_id);

        // Determine next period (month after current)
        $nextMonthKey = Carbon::parse($currentPeriod->period_month . '-01')->addMonth()->format('Y-m');
        $nextPeriod   = ContractPeriod::resolvePeriodForDate(
            $contract,
            Carbon::parse($nextMonthKey . '-01')->toDateString(),
            1 // day 1 so it always falls in the given month
        );
        $nextPeriod->load('quotas');

        DB::transaction(function () use ($deliverable, $currentPeriod, $nextPeriod, $request) {
            $type = $deliverable->type;
            $qty  = $deliverable->quota_consumed;

            // Release from current period quota (guard against UNSIGNED underflow)
            if (! $deliverable->is_extra) {
                $safeQty = (int) $qty;
                ContractPeriodQuota::where('contract_period_id', $currentPeriod->id)
                    ->where('quota_type', $type)
                    ->where('used', '>=', $safeQty)
                    ->decrement('used', $safeQty);

                ContractPeriodQuota::where('contract_period_id', $currentPeriod->id)
                    ->where('quota_type', $type)
                    ->where('used', '<', $safeQty)
                    ->update(['used' => 0]);

                // Add to next period carry_over_in
                $nextQuota = ContractPeriodQuota::firstOrCreate(
                    ['contract_period_id' => $nextPeriod->id, 'quota_type' => $type],
                    ['allocated' => 0, 'used' => 0, 'carry_over_in' => 0]
                );
                $nextQuota->increment('carry_over_in', $qty);
            }

            // Move deliverable to next period
            $deliverable->update([
                'contract_period_id' => $nextPeriod->id,
                'is_carry_over'      => true,
                'carry_over_note'    => $request->input('note', 'Carried over from ' . $currentPeriod->period_month),
            ]);
        });

        return response()->json([
            'message'     => 'Deliverable carried over to ' . $nextPeriod->period_month,
            'new_period'  => $this->formatPeriod($nextPeriod->fresh(['quotas'])),
        ]);
    }

    // ─── Private formatter ─────────────────────────────────────────────

    private function formatPeriod(ContractPeriod $p): array
    {
        $quotaSummary = [];
        foreach ($p->quotas as $q) {
            $quotaSummary[$q->quota_type] = [
                'allocated'     => $q->allocated,
                'carry_over_in' => $q->carry_over_in,
                'used'          => $q->used,
                'available'     => max(0, ($q->allocated + $q->carry_over_in) - $q->used),
                'pct'           => ($q->allocated + $q->carry_over_in) > 0
                    ? round(($q->used / ($q->allocated + $q->carry_over_in)) * 100)
                    : 0,
            ];
        }

        return [
            'id'             => $p->id,
            'period_month'   => $p->period_month,
            'period_start'   => $p->period_start?->toDateString(),
            'period_end'     => $p->period_end?->toDateString(),
            'request_cutoff' => $p->request_cutoff?->toDateString(),
            'status'         => $p->status,
            'notes'          => $p->notes,
            'quota_by_type'  => $quotaSummary,
        ];
    }
}
