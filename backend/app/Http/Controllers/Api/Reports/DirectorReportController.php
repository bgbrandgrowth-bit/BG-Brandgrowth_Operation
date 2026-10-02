<?php

namespace App\Http\Controllers\Api\Reports;

use App\Http\Controllers\Controller;
use App\Models\MonthlyDirectorReport;
use App\Models\CrmClient;
use App\Models\CrmContract;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class DirectorReportController extends Controller
{
    public function index(Request $request)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.director.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $year   = $request->input('year');
        $status = $request->input('status');
        $page   = (int) $request->input('page', 1);
        $cacheKey = "reports_director_index_{$year}_{$status}_{$page}";

        if ($request->boolean('refresh')) {
            \Illuminate\Support\Facades\Cache::forget($cacheKey);
        }

        $reports = \Illuminate\Support\Facades\Cache::remember($cacheKey, 30, function () use ($year, $status) {
            $query = MonthlyDirectorReport::query();
            if ($year)   $query->where('year', $year);
            if ($status) $query->where('status', $status);
            return $query->orderBy('year', 'desc')->orderBy('month', 'desc')->paginate(20);
        });

        return response()->json(['success' => true, 'data' => $reports]);
    }

    public function generate(Request $request)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.director.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $month = (int) $request->input('month', Carbon::now()->month);
        $year  = (int) $request->input('year', Carbon::now()->year);

        $periodStart = Carbon::create($year, $month, 1)->startOfMonth();
        $periodEnd   = $periodStart->copy()->endOfMonth();

        $existing = MonthlyDirectorReport::where('month', $month)->where('year', $year)->first();
        if ($existing && $existing->status === 'locked') {
            return response()->json(['success' => false, 'message' => 'This report is locked.'], 422);
        }

        // ── KPI Snapshot ─────────────────────────────────────────────────
        $activeClients = DB::table('crm_clients')
            ->where('status', 'active')->count();

        $activeContracts = DB::table('crm_contracts')
            ->whereIn('status', ['active', 'in_progress', 'signed'])->count();

        $newContracts = DB::table('crm_contracts')
            ->whereBetween('created_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
            ->count();

        $totalDeliverablesDone = DB::table('prod_deliverables')
            ->whereBetween('completed_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
            ->count();

        $totalTasksCompleted = DB::table('prod_tasks')
            ->whereBetween('completed_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
            ->count();

        $totalRevenue = DB::table('income_records')
            ->whereYear('date', $year)->whereMonth('date', $month)
            ->sum('amount');

        $totalExpenses = DB::table('expense_records')
            ->whereYear('date', $year)->whereMonth('date', $month)
            ->sum('amount');

        $totalPayroll = DB::table('payable_records')
            ->where('category', 'payroll')
            ->whereYear('due_date', $year)->whereMonth('due_date', $month)
            ->sum('amount');

        $outstandingInvoices = DB::table('crm_invoices')
            ->whereIn('status', ['unpaid', 'overdue'])->sum('total_amount');

        $kpiSnapshot = [
            'active_clients'          => $activeClients,
            'active_contracts'        => $activeContracts,
            'new_contracts'           => $newContracts,
            'deliverables_done'       => $totalDeliverablesDone,
            'tasks_completed'         => $totalTasksCompleted,
            'total_revenue'           => (float) $totalRevenue,
            'total_expenses'          => (float) $totalExpenses,
            'total_payroll'           => (float) $totalPayroll,
            'outstanding_invoices'    => (float) $outstandingInvoices,
            'gross_margin_estimate'   => (float) $totalRevenue - (float) $totalExpenses,
            'generated_at'            => Carbon::now()->toIso8601String(),
        ];

        $report = MonthlyDirectorReport::updateOrCreate(
            ['month' => $month, 'year' => $year],
            [
                'status'           => $existing?->status ?? 'draft',
                'kpi_snapshot_json' => $kpiSnapshot,
                'generated_at'     => now(),
                'generated_by'     => $user->id,
            ]
        );

        return response()->json(['success' => true, 'data' => $report]);
    }

    public function show(string $id)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.director.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $report = MonthlyDirectorReport::with(['generator:id,name', 'approver:id,name'])->findOrFail($id);
        return response()->json(['success' => true, 'data' => $report]);
    }

    public function update(Request $request, string $id)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.director.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $report = MonthlyDirectorReport::findOrFail($id);
        if ($report->status === 'locked') {
            return response()->json(['success' => false, 'message' => 'Report is locked.'], 422);
        }

        $data = $request->validate([
            'executive_summary' => 'nullable|string',
            'sales_summary'     => 'nullable|string',
            'contract_summary'  => 'nullable|string',
            'ops_summary'       => 'nullable|string',
            'hr_summary'        => 'nullable|string',
            'finance_summary'   => 'nullable|string',
            'risk_notes'        => 'nullable|string',
            'strategic_actions' => 'nullable|string',
        ]);

        $report->update($data);
        return response()->json(['success' => true, 'data' => $report]);
    }

    public function approve(Request $request, string $id)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.director.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $report = MonthlyDirectorReport::findOrFail($id);
        $report->update([
            'status'      => 'approved',
            'approved_by' => $user->id,
            'approved_at' => now(),
            'locked_at'   => now(),
        ]);

        return response()->json(['success' => true, 'data' => $report]);
    }
}
