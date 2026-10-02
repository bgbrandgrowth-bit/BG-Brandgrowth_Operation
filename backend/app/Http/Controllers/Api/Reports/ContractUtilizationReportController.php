<?php

namespace App\Http\Controllers\Api\Reports;

use App\Http\Controllers\Controller;
use App\Models\CrmContract;
use App\Models\ContractPeriod;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class ContractUtilizationReportController extends Controller
{
    public function index(Request $request)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $query = CrmContract::with(['client:id,company_name', 'periods' => function ($q) {
            $q->orderBy('start_date', 'desc');
        }])
        ->whereNotIn('status', ['cancelled', 'completed']);

        if ($request->filled('client_id')) {
            $query->where('crm_client_id', $request->client_id);
        }
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        $contracts = $query->orderBy('created_at', 'desc')->paginate(20);

        $result = $contracts->through(function ($contract) {
            $activePeriod = $contract->periods
                ->where('start_date', '<=', Carbon::now()->toDateString())
                ->where('end_date', '>=', Carbon::now()->toDateString())
                ->first();

            $totalCredits    = (int) ($contract->periods->sum('credits_allocated') ?? 0);
            $usedCredits     = (int) ($contract->periods->sum('credits_used') ?? 0);
            $remainingCredits = $totalCredits - $usedCredits;
            $usageRate = $totalCredits > 0 ? round(($usedCredits / $totalCredits) * 100, 1) : 0;
            $riskLevel = $usageRate >= 90 ? 'critical' : ($usageRate >= 75 ? 'warning' : 'good');

            return [
                'contract_id'       => $contract->id,
                'contract_name'     => $contract->title ?? 'Untitled contract',
                'client_name'       => $contract->client?->company_name ?? '—',
                'period_label'      => $activePeriod ? "$activePeriod->start_date → $activePeriod->end_date" : 'No active period',
                'allocated_credits' => $totalCredits,
                'used_credits'      => $usedCredits,
                'remaining_credits' => $remainingCredits,
                'usage_rate'        => $usageRate,
                'risk_level'        => $riskLevel,
                'renewal_due_date'  => $contract->end_date ?? null,
            ];
        });

        return response()->json(['success' => true, 'data' => $result]);
    }

    public function summary(Request $request)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $month = (int) $request->input('month', Carbon::now()->month);
        $year  = (int) $request->input('year', Carbon::now()->year);
        $cacheKey = "reports_contract_utilization_summary_{$year}_{$month}";

        if ($request->boolean('refresh')) {
            \Illuminate\Support\Facades\Cache::forget($cacheKey);
        }

        $data = \Illuminate\Support\Facades\Cache::remember($cacheKey, 60, function () use ($year, $month) {
            $periodStart = Carbon::create($year, $month, 1)->startOfMonth();
            $periodEnd   = $periodStart->copy()->endOfMonth();

            $totalContracts  = DB::table('crm_contracts')->whereNotIn('status', ['cancelled'])->count();
            $activeContracts = DB::table('crm_contracts')->whereIn('status', ['active', 'signed', 'in_progress'])->count();
            $renewalsDue     = DB::table('crm_contracts')
                ->whereBetween('end_date', [Carbon::now()->toDateString(), Carbon::now()->addDays(30)->toDateString()])
                ->count();

            $creditStats = DB::table('contract_period_quotas')
                ->join('contract_periods', 'contract_period_quotas.contract_period_id', '=', 'contract_periods.id')
                ->where('contract_periods.period_start', '<=', $periodEnd->toDateString())
                ->where('contract_periods.period_end', '>=', $periodStart->toDateString())
                ->selectRaw('SUM(credits_allocated) as allocated, SUM(credits_used) as used')
                ->first();

            $topupCount = DB::table('credit_topup_requests')
                ->whereIn('status', ['pending', 'submitted', 'review'])
                ->whereBetween('updated_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
                ->count();

            return [
                'total_allocated'           => (int) ($creditStats->allocated ?? 0),
                'total_used'                => (int) ($creditStats->used ?? 0),
                'total_remaining'           => (int) ($creditStats->allocated ?? 0) - (int) ($creditStats->used ?? 0),
                'renewals_due_in_30_days'   => $renewalsDue,
                'topup_requests_pending'    => $topupCount,
            ];
        });

        return response()->json(['success' => true, 'data' => $data]);
    }
}
