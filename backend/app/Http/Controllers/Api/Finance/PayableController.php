<?php

namespace App\Http\Controllers\Api\Finance;

use App\Http\Controllers\Controller;
use App\Models\PayableRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;

class PayableController extends Controller
{
    public function index(Request $request)
    {
        try {
            $query = PayableRecord::with(['department:id,name', 'client:id,company_name', 'createdBy:id,name']);

            if ($s = $request->query('status'))    $query->where('status', $s);
            if ($t = $request->query('type'))      $query->where('payable_type', $t);
            if ($d = $request->query('dept_id'))   $query->where('department_id', $d);
            if ($from = $request->query('date_from')) $query->where('due_date', '>=', $from);
            if ($to = $request->query('date_to'))  $query->where('due_date', '<=', $to);
            if ($search = $request->query('search')) {
                $query->where(fn ($q) =>
                    $q->where('payee_name', 'like', "%{$search}%")
                      ->orWhere('record_no', 'like', "%{$search}%")
                );
            }

            $records = $query->orderBy('due_date')->paginate(20);

            $summary = [
                'total_payables'  => (float) PayableRecord::where('remaining_amount', '>', 0)
                    ->whereNotIn('status', ['paid', 'cancelled'])->sum('remaining_amount'),
                'overdue_payables'=> (float) PayableRecord::where('status', 'overdue')->sum('remaining_amount'),
            ];

            return response()->json(['success' => true, 'data' => $records, 'summary' => $summary]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'payee_name'   => 'required|string|max:255',
            'payable_type' => 'required|string',
            'amount'       => 'required|numeric|min:0.01',
            'paid_amount'  => 'nullable|numeric|min:0',
            'due_date'     => 'nullable|date',
            'status'       => 'nullable|string',
            'department_id'=> 'nullable|exists:departments,id',
            'client_id'    => 'nullable|exists:crm_clients,id',
            'notes'        => 'nullable|string',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        try {
            $data = $v->validated();
            $data['paid_amount'] = $data['paid_amount'] ?? 0;
            $data['remaining_amount'] = $data['amount'] - $data['paid_amount'];
            $data['status'] = $data['status'] ?? 'pending';
            $data['created_by'] = Auth::id();

            $record = PayableRecord::create($data);
            return response()->json(['success' => true, 'data' => $record], 201);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    public function show(int $id)
    {
        $record = PayableRecord::with(['department:id,name', 'client:id,company_name', 'createdBy:id,name'])->find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        return response()->json(['success' => true, 'data' => $record]);
    }

    public function update(Request $request, int $id)
    {
        $record = PayableRecord::find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);

        $v = Validator::make($request->all(), [
            'payee_name'   => 'sometimes|required|string|max:255',
            'amount'       => 'sometimes|required|numeric|min:0.01',
            'paid_amount'  => 'nullable|numeric|min:0',
            'due_date'     => 'nullable|date',
            'status'       => 'nullable|string',
            'notes'        => 'nullable|string',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        $record->update($v->validated());
        return response()->json(['success' => true, 'data' => $record->fresh()]);
    }

    public function destroy(int $id)
    {
        $record = PayableRecord::find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        if ($record->status === 'paid') {
            return response()->json(['success' => false, 'message' => 'Cannot delete a paid payable.'], 422);
        }
        $record->delete();
        return response()->json(['success' => true, 'message' => 'Payable deleted']);
    }
}
