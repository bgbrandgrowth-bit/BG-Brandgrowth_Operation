<?php

namespace App\Http\Controllers\Api\Finance;

use App\Http\Controllers\Controller;
use App\Models\IncomeRecord;
use App\Models\ExpenseRecord;
use App\Models\PayableRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Cache;
use Carbon\Carbon;

class FinanceDashboardController extends Controller
{
    public function index(Request $request)
    {
        try {
            $month = (int) $request->query('month', now()->month);
            $year  = (int) $request->query('year', now()->year);
            $cacheKey = "finance_dashboard_{$year}_{$month}";

            if ($request->boolean('refresh')) {
                Cache::forget($cacheKey);
            }

            $dashboardData = Cache::remember($cacheKey, 30, function () use ($year, $month) {
                $start = Carbon::create($year, $month, 1)->startOfMonth();
                $end   = Carbon::create($year, $month, 1)->endOfMonth();

            // ── Income KPIs ──────────────────────────────────────────────
            $incomeQuery = IncomeRecord::whereBetween('invoice_date', [$start, $end])
                ->whereNotIn('payment_status', ['cancelled', 'draft']);

            $totalInvoiced  = (float) $incomeQuery->sum('amount');
            $totalReceived  = (float) $incomeQuery->sum('received_amount');

            // ── Expense KPIs ─────────────────────────────────────────────
            $totalExpense = (float) ExpenseRecord::whereBetween('expense_date', [$start, $end])
                ->where('approval_status', 'approved')
                ->sum('amount');

            $netCash = $totalReceived - $totalExpense;

            // ── Receivables ──────────────────────────────────────────────
            $unpaidReceivables = (float) IncomeRecord::where('remaining_amount', '>', 0)
                ->whereNotIn('payment_status', ['paid', 'cancelled'])
                ->sum('remaining_amount');

            // ── Payables ─────────────────────────────────────────────────
            $pendingPayables = (float) PayableRecord::where('remaining_amount', '>', 0)
                ->whereNotIn('status', ['paid', 'cancelled'])
                ->sum('remaining_amount');

            // ── Largest expense category this month ──────────────────────
            $largestCategory = ExpenseRecord::with('category:id,name')
                ->whereBetween('expense_date', [$start, $end])
                ->where('approval_status', 'approved')
                ->select('expense_category_id', DB::raw('SUM(amount) as total'))
                ->groupBy('expense_category_id')
                ->orderByDesc('total')
                ->first();

            // ── Expense by category chart ─────────────────────────────────
            $expenseByCategory = ExpenseRecord::with('category:id,name')
                ->whereBetween('expense_date', [$start, $end])
                ->where('approval_status', 'approved')
                ->select('expense_category_id', DB::raw('SUM(amount) as total'))
                ->groupBy('expense_category_id')
                ->get()
                ->map(fn ($r) => [
                    'name'  => $r->category?->name ?? 'Unknown',
                    'total' => (float) $r->total,
                ]);

            // ── Income vs Expense by month (last 6 months) ───────────────
            $trend = [];
            $baseMonth = Carbon::create($year, $month, 1)->startOfMonth();
            for ($i = 5; $i >= 0; $i--) {
                $d  = $baseMonth->copy()->subMonthsNoOverflow($i);
                $ms = $d->copy()->startOfMonth();
                $me = $d->copy()->endOfMonth();
                $trend[] = [
                    'month'        => (int) $d->format('n'),
                    'year'         => (int) $d->format('Y'),
                    'total_income' => (float) IncomeRecord::whereBetween('invoice_date', [$ms, $me])
                        ->whereNotIn('payment_status', ['cancelled', 'draft'])->sum('received_amount'),
                    'total_expense'=> (float) ExpenseRecord::whereBetween('expense_date', [$ms, $me])
                        ->where('approval_status', 'approved')->sum('amount'),
                ];
            }

            // ── Recent records ────────────────────────────────────────────
            $recentIncome = IncomeRecord::with(['client:id,company_name', 'createdBy:id,name'])
                ->orderByDesc('created_at')->limit(5)->get();

            $recentExpenses = ExpenseRecord::with(['category:id,name', 'createdBy:id,name'])
                ->orderByDesc('created_at')->limit(5)->get();

            $overdueReceivables = IncomeRecord::with('client:id,company_name')
                ->where('payment_status', 'overdue')
                ->orderBy('due_date')
                ->limit(8)->get();

            $pendingPayablesList = PayableRecord::whereIn('status', ['pending', 'due', 'partial', 'overdue'])
                ->orderBy('due_date')
                ->limit(8)->get();

            return [
                'kpis' => [
                    'totalInvoiced'     => $totalInvoiced,
                    'totalReceived'     => $totalReceived,
                    'totalExpense'      => $totalExpense,
                    'netCash'           => $netCash,
                    'unpaidReceivables' => $unpaidReceivables,
                    'pendingPayables'   => $pendingPayables,
                    'largestCategory'   => $largestCategory ? [
                        'name'  => $largestCategory->category?->name,
                        'total' => (float) $largestCategory->total,
                    ] : null,
                ],
                'expense_by_category' => $expenseByCategory,
                'trend'               => $trend,
                'recent_income'       => $recentIncome,
                'recent_expenses'     => $recentExpenses,
                'overdue_receivables' => $overdueReceivables,
                'pending_payables'    => $pendingPayablesList,
            ];
        });

        return response()->json([
            'success' => true,
            'data'    => $dashboardData,
        ]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load finance dashboard', 'error' => $e->getMessage()], 500);
        }
    }
}
