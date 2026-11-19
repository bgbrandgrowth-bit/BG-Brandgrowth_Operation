<?php

namespace App\Http\Controllers\Api\Finance;

use App\Http\Controllers\Controller;
use App\Models\MonthlyFinanceReport;
use App\Models\MonthlyFinanceReportKpi;
use App\Models\MonthlyFinanceReportAction;
use App\Models\IncomeRecord;
use App\Models\ExpenseRecord;
use App\Models\PayableRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Carbon\Carbon;

class MonthlyFinanceReportController extends Controller
{
    public function index()
    {
        $reports = MonthlyFinanceReport::with(['generatedBy:id,name'])
            ->orderByDesc('year')->orderByDesc('month')
            ->get();
        return response()->json(['success' => true, 'data' => $reports]);
    }

    public function generate(Request $request)
    {
        $v = Validator::make($request->all(), [
            'month' => 'required|integer|min:1|max:12',
            'year'  => 'required|integer|min:2020',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        try {
            $month = (int) $request->month;
            $year  = (int) $request->year;
            $start = Carbon::create($year, $month, 1)->startOfMonth();
            $end   = Carbon::create($year, $month, 1)->endOfMonth();

            // ── Compute KPIs ──────────────────────────────────────────────
            $totalInvoiced  = (float) IncomeRecord::whereBetween('invoice_date', [$start, $end])
                ->whereNotIn('payment_status', ['draft', 'cancelled'])->sum('amount');
            $totalReceived  = (float) IncomeRecord::whereBetween('invoice_date', [$start, $end])
                ->whereNotIn('payment_status', ['draft', 'cancelled'])->sum('received_amount');
            $totalExpense   = (float) ExpenseRecord::whereBetween('expense_date', [$start, $end])
                ->where('approval_status', 'approved')->sum('amount');
            $netCash        = $totalReceived - $totalExpense;
            $operatingProfit= $totalInvoiced - $totalExpense;
            $unpaidRec      = (float) IncomeRecord::where('remaining_amount', '>', 0)
                ->whereNotIn('payment_status', ['paid', 'cancelled'])->sum('remaining_amount');
            $pendingPay     = (float) PayableRecord::where('remaining_amount', '>', 0)
                ->whereNotIn('status', ['paid', 'cancelled'])->sum('remaining_amount');

            // Previous month for delta
            $ps = $start->copy()->subMonthNoOverflow()->startOfMonth();
            $pe = $ps->copy()->endOfMonth();
            $prevReceived = (float) IncomeRecord::whereBetween('invoice_date', [$ps, $pe])
                ->whereNotIn('payment_status', ['draft', 'cancelled'])->sum('received_amount');
            $prevExpense  = (float) ExpenseRecord::whereBetween('expense_date', [$ps, $pe])
                ->where('approval_status', 'approved')->sum('amount');

            // Expense by category
            $expByCategory = ExpenseRecord::with('category:id,name')
                ->whereBetween('expense_date', [$start, $end])
                ->where('approval_status', 'approved')
                ->select('expense_category_id', DB::raw('SUM(amount) as total'))
                ->groupBy('expense_category_id')
                ->get();

            DB::beginTransaction();

            $title  = Carbon::create($year, $month, 1)->format('F Y') . ' Finance Report';
            $report = MonthlyFinanceReport::updateOrCreate(
                ['month' => $month, 'year' => $year],
                [
                    'title'        => $title,
                    'status'       => 'draft',
                    'generated_at' => now(),
                    'generated_by' => Auth::id(),
                ]
            );

            // Clear old KPIs and regenerate
            $report->kpis()->delete();

            $kpis = [
                ['section_key' => 'executive', 'kpi_key' => 'total_invoiced',      'kpi_name' => 'Total Invoiced',       'value' => $totalInvoiced,   'previous_value' => null,          'unit' => 'MYR'],
                ['section_key' => 'executive', 'kpi_key' => 'total_received',      'kpi_name' => 'Total Received',       'value' => $totalReceived,   'previous_value' => $prevReceived, 'unit' => 'MYR'],
                ['section_key' => 'executive', 'kpi_key' => 'total_expense',       'kpi_name' => 'Total Expense',        'value' => $totalExpense,    'previous_value' => $prevExpense,  'unit' => 'MYR'],
                ['section_key' => 'executive', 'kpi_key' => 'net_cash',            'kpi_name' => 'Net Cash',             'value' => $netCash,         'previous_value' => null,          'unit' => 'MYR'],
                ['section_key' => 'executive', 'kpi_key' => 'operating_profit',    'kpi_name' => 'Operating Profit View','value' => $operatingProfit, 'previous_value' => null,          'unit' => 'MYR'],
                ['section_key' => 'executive', 'kpi_key' => 'unpaid_receivables',  'kpi_name' => 'Unpaid Receivables',   'value' => $unpaidRec,       'previous_value' => null,          'unit' => 'MYR'],
                ['section_key' => 'executive', 'kpi_key' => 'pending_payables',    'kpi_name' => 'Pending Payables',     'value' => $pendingPay,      'previous_value' => null,          'unit' => 'MYR'],
            ];

            foreach ($expByCategory as $row) {
                $kpis[] = [
                    'section_key'    => 'expense',
                    'kpi_key'        => 'category_' . $row->expense_category_id,
                    'kpi_name'       => $row->category?->name ?? 'Unknown',
                    'value'          => (float) $row->total,
                    'previous_value' => null,
                    'unit'           => 'MYR',
                ];
            }

            foreach ($kpis as $kpi) {
                MonthlyFinanceReportKpi::create([
                    ...$kpi,
                    'monthly_finance_report_id' => $report->id,
                    'delta_value' => isset($kpi['previous_value']) && $kpi['previous_value'] !== null
                        ? $kpi['value'] - $kpi['previous_value']
                        : null,
                ]);
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'data'    => $report->load(['kpis', 'actions', 'generatedBy:id,name']),
            ], 201);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    public function show(int $id)
    {
        $report = MonthlyFinanceReport::with([
            'kpis', 
            'actions.owner:id,name', 
            'generatedBy:id,name', 
            'approvedBy:id,name',
            'reviewedBy:id,name',
            'incomes',
            'payrolls.employee:id,name',
            'expenses',
            'approvalLogs.user:id,name'
        ])->find($id);
        if (!$report) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        return response()->json(['success' => true, 'data' => $report]);
    }

    public function update(Request $request, int $id)
    {
        $report = MonthlyFinanceReport::find($id);
        if (!$report) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        if ($report->status === 'final') {
            return response()->json(['success' => false, 'message' => 'Cannot edit a finalized report.'], 422);
        }

        $v = Validator::make($request->all(), [
            'executive_summary'  => 'nullable|string',
            'income_summary'     => 'nullable|string',
            'expense_summary'    => 'nullable|string',
            'receivable_summary' => 'nullable|string',
            'payable_summary'    => 'nullable|string',
            'risk_notes'         => 'nullable|string',
            'next_month_focus'   => 'nullable|string',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        $report->update($v->validated());
        return response()->json(['success' => true, 'data' => $report->fresh()]);
    }

    public function finalize(int $id)
    {
        $report = MonthlyFinanceReport::find($id);
        if (!$report) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        if ($report->status === 'archived') {
            return response()->json(['success' => false, 'message' => 'Report is archived.'], 422);
        }
        if ($report->kpis()->count() === 0) {
            return response()->json(['success' => false, 'message' => 'Cannot finalize without a generated KPI snapshot.'], 422);
        }

        $report->update([
            'status'      => 'final',
            'approved_by' => Auth::id(),
            'approved_at' => now(),
        ]);
        return response()->json(['success' => true, 'data' => $report->fresh()]);
    }

    // ── Actions ──────────────────────────────────────────────────────────────

    public function storeAction(Request $request, int $reportId)
    {
        $report = MonthlyFinanceReport::find($reportId);
        if (!$report) return response()->json(['success' => false, 'message' => 'Not found'], 404);

        $v = Validator::make($request->all(), [
            'title'       => 'required|string|max:255',
            'description' => 'nullable|string',
            'priority'    => 'nullable|in:high,medium,low',
            'section_key' => 'nullable|string',
            'owner_id'    => 'nullable|exists:users,id',
            'due_date'    => 'nullable|date',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        $action = MonthlyFinanceReportAction::create([
            ...$v->validated(),
            'monthly_finance_report_id' => $reportId,
            'status' => 'open',
        ]);
        return response()->json(['success' => true, 'data' => $action->load('owner:id,name')], 201);
    }

    public function updateAction(Request $request, int $reportId, int $actionId)
    {
        $action = MonthlyFinanceReportAction::where('monthly_finance_report_id', $reportId)->find($actionId);
        if (!$action) return response()->json(['success' => false, 'message' => 'Not found'], 404);

        $action->update($request->only(['title', 'description', 'priority', 'status', 'owner_id', 'due_date']));
        return response()->json(['success' => true, 'data' => $action->fresh('owner:id,name')]);
    }

    public function destroyAction(int $reportId, int $actionId)
    {
        $action = MonthlyFinanceReportAction::where('monthly_finance_report_id', $reportId)->find($actionId);
        if (!$action) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        $action->delete();
        return response()->json(['success' => true, 'message' => 'Action deleted']);
    }
}
