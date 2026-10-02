<?php

namespace App\Http\Controllers\Api\Finance;

use App\Http\Controllers\Controller;
use App\Models\IncomeRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;

class IncomeRecordController extends Controller
{
    public function index(Request $request)
    {
        try {
            $query = IncomeRecord::with(['client:id,company_name', 'department:id,name', 'createdBy:id,name']);

            if ($s    = $request->query('status'))      $query->where('payment_status', $s);
            if ($c    = $request->query('client_id'))   $query->where('client_id', $c);
            if ($it   = $request->query('income_type')) $query->where('income_type', $it);
            if ($d    = $request->query('dept_id'))     $query->where('department_id', $d);
            if ($from = $request->query('date_from'))   $query->where('invoice_date', '>=', $from);
            if ($to   = $request->query('date_to'))     $query->where('invoice_date', '<=', $to);
            if ($search = $request->query('search')) {
                $query->where(fn ($q) =>
                    $q->where('record_no', 'like', "%{$search}%")
                      ->orWhere('invoice_number', 'like', "%{$search}%")
                      ->orWhere('service_name', 'like', "%{$search}%")
                );
            }

            // Compute stats from the same filtered query (before paginating).
            $statsBase     = (clone $query)->whereNotIn('payment_status', ['cancelled']);
            $stats = [
                'total_invoiced'  => (float) (clone $statsBase)->sum('amount'),
                'total_received'  => (float) (clone $statsBase)->sum('received_amount'),
                'total_remaining' => (float) (clone $statsBase)->sum('remaining_amount'),
                'overdue_count'   => (clone $query)->where('payment_status', 'overdue')->count(),
            ];

            $records = $query->orderByDesc('invoice_date')->paginate(20);

            // Embed stats into the paginator array so the frontend can access via res.data.stats.
            return response()->json(['success' => true, 'data' => array_merge($records->toArray(), ['stats' => $stats])]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'client_id'      => 'nullable|exists:crm_clients,id',
            'department_id'  => 'nullable|exists:departments,id',
            'income_type'    => 'required|string',
            'service_name'   => 'nullable|string|max:255',
            'invoice_number' => 'nullable|string|max:100',
            'description'    => 'nullable|string',
            'amount'         => 'required|numeric|min:0.01',
            'received_amount'=> 'nullable|numeric|min:0',
            'invoice_date'   => 'required|date',
            'due_date'       => 'nullable|date',
            'payment_date'   => 'nullable|date',
            'payment_status' => 'required|string',
            'payment_method' => 'nullable|string',
            'notes'          => 'nullable|string',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        try {
            $data = $v->validated();
            $data['received_amount'] = $data['received_amount'] ?? 0;
            $data['remaining_amount'] = $data['amount'] - $data['received_amount'];
            $data['created_by'] = Auth::id();

            $record = IncomeRecord::create($data);
            return response()->json(['success' => true, 'data' => $record->load(['client:id,company_name', 'createdBy:id,name'])], 201);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    public function show(int $id)
    {
        $record = IncomeRecord::with(['client:id,company_name', 'department:id,name', 'createdBy:id,name', 'approvedBy:id,name'])->find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        return response()->json(['success' => true, 'data' => $record]);
    }

    public function update(Request $request, int $id)
    {
        $record = IncomeRecord::find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);

        $v = Validator::make($request->all(), [
            'income_type'    => 'sometimes|required|string',
            'amount'         => 'sometimes|required|numeric|min:0.01',
            'received_amount'=> 'nullable|numeric|min:0',
            'invoice_date'   => 'sometimes|required|date',
            'due_date'       => 'nullable|date',
            'payment_date'   => 'nullable|date',
            'payment_status' => 'sometimes|required|string',
            'payment_method' => 'nullable|string',
            'notes'          => 'nullable|string',
            'service_name'   => 'nullable|string|max:255',
            'client_id'      => 'nullable|exists:crm_clients,id',
            'department_id'  => 'nullable|exists:departments,id',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        try {
            $record->update($v->validated());
            return response()->json(['success' => true, 'data' => $record->fresh(['client:id,company_name'])]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    public function destroy(int $id)
    {
        $record = IncomeRecord::find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        $record->delete();
        return response()->json(['success' => true, 'message' => 'Record deleted']);
    }

    public function markPaid(Request $request, int $id)
    {
        $record = IncomeRecord::find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);

        $record->update([
            'received_amount' => $record->amount,
            'remaining_amount' => 0,
            'payment_status'  => 'paid',
            'payment_date'    => now()->toDateString(),
        ]);
        return response()->json(['success' => true, 'data' => $record->fresh()]);
    }
}
