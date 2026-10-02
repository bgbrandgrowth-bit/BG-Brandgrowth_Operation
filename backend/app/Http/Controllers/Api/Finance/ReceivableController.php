<?php

namespace App\Http\Controllers\Api\Finance;

use App\Http\Controllers\Controller;
use App\Models\IncomeRecord;
use Illuminate\Http\Request;

class ReceivableController extends Controller
{
    public function index(Request $request)
    {
        try {
            $query = IncomeRecord::with('client:id,company_name')
                ->where('remaining_amount', '>', 0)
                ->whereNotIn('payment_status', ['paid', 'cancelled']);

            if ($s = $request->query('status'))    $query->where('payment_status', $s);
            if ($c = $request->query('client_id')) $query->where('client_id', $c);
            if ($from = $request->query('date_from')) $query->where('invoice_date', '>=', $from);
            if ($to = $request->query('date_to')) $query->where('invoice_date', '<=', $to);
            if ($aging = $request->query('aging')) {
                $today = now()->toDateString();
                match ($aging) {
                    'current'  => $query->where(fn ($q) => $q->whereNull('due_date')->orWhere('due_date', '>=', $today)),
                    '1_7'      => $query->whereRaw('DATEDIFF(?, due_date) BETWEEN 1 AND 7', [$today]),
                    '8_30'     => $query->whereRaw('DATEDIFF(?, due_date) BETWEEN 8 AND 30', [$today]),
                    '31_60'    => $query->whereRaw('DATEDIFF(?, due_date) BETWEEN 31 AND 60', [$today]),
                    '60_plus'  => $query->whereRaw('DATEDIFF(?, due_date) > 60', [$today]),
                    default    => null,
                };
            }

            $records = $query->orderBy('due_date')->paginate(20);

            // Enrich with overdue_days
            $records->getCollection()->transform(function ($r) {
                $r->overdue_days = $r->due_date && $r->due_date->isPast()
                    ? (int) now()->diffInDays($r->due_date)
                    : 0;
                return $r;
            });

            $summary = [
                'total_outstanding' => (float) IncomeRecord::where('remaining_amount', '>', 0)
                    ->whereNotIn('payment_status', ['paid', 'cancelled'])->sum('remaining_amount'),
                'overdue_outstanding' => (float) IncomeRecord::where('payment_status', 'overdue')
                    ->sum('remaining_amount'),
            ];

            return response()->json(['success' => true, 'data' => $records, 'summary' => $summary]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }
}
