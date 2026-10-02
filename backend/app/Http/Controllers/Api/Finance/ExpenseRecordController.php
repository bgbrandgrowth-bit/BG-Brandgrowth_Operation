<?php

namespace App\Http\Controllers\Api\Finance;

use App\Http\Controllers\Controller;
use App\Models\ExpenseRecord;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class ExpenseRecordController extends Controller
{
    public function payrollStaff(Request $request)
    {
        $query = User::query()
            ->where('is_active', true)
            ->whereDoesntHave('roles', fn ($q) => $q->whereIn('slug', ['client', 'admin', 'super_admin']));

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%")
                  ->orWhere('employee_id', 'like', "%{$search}%");
            });
        }

        $staff = $query
            ->orderBy('name')
            ->get([
                'id',
                'name',
                'department',
                'position',
                'hire_date',
                'contract_start_date',
                'contract_end_date',
                'salary',
                'salary_period',
                'salary_currency',
            ])
            ->map(fn ($user) => [
                'id' => $user->id,
                'name' => $user->name,
                'department' => $user->department,
                'position' => $user->position,
                'hire_date' => $user->hire_date?->toDateString(),
                'contract_start_date' => $user->contract_start_date?->toDateString(),
                'contract_end_date' => $user->contract_end_date?->toDateString(),
                'salary' => $user->salary,
                'salary_period' => $user->salary_period,
                'salary_currency' => $user->salary_currency,
            ])
            ->values();

        return response()->json([
            'success' => true,
            'data' => $staff,
        ]);
    }

    public function updatePayrollStaffSalary(Request $request, int $id)
    {
        $v = Validator::make($request->all(), [
            'salary' => 'nullable|numeric|min:0',
            'salary_currency' => 'nullable|string|max:10',
            'salary_period' => 'nullable|in:hourly,daily,monthly,annual',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        $user = User::query()
            ->where('id', $id)
            ->where('is_active', true)
            ->whereDoesntHave('roles', fn ($q) => $q->whereIn('slug', ['client', 'admin', 'super_admin']))
            ->first();

        if (!$user) return response()->json(['success' => false, 'message' => 'Staff not found'], 404);

        $data = $v->validated();
        $user->update([
            'salary' => $data['salary'] ?? null,
            'salary_currency' => $data['salary_currency'] ?? 'KHR',
            'salary_period' => $data['salary_period'] ?? 'monthly',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Salary updated successfully',
            'data' => [
                'id' => $user->id,
                'hire_date' => $user->hire_date?->toDateString(),
                'contract_start_date' => $user->contract_start_date?->toDateString(),
                'contract_end_date' => $user->contract_end_date?->toDateString(),
                'salary' => $user->salary,
                'salary_currency' => $user->salary_currency,
                'salary_period' => $user->salary_period,
            ],
        ]);
    }

    public function index(Request $request)
    {
        try {
            $query = ExpenseRecord::with(['category:id,name', 'department:id,name', 'createdBy:id,name', 'approvedBy:id,name']);

            if ($s = $request->query('approval_status')) $query->where('approval_status', $s);
            if ($p = $request->query('paid_status'))     $query->where('paid_status', $p);
            if ($c = $request->query('category_id'))    $query->where('expense_category_id', $c);
            if ($d = $request->query('dept_id'))        $query->where('department_id', $d);
            if ($from = $request->query('date_from'))   $query->where('expense_date', '>=', $from);
            if ($to = $request->query('date_to'))       $query->where('expense_date', '<=', $to);
            if ($search = $request->query('search')) {
                $query->where(fn ($q) =>
                    $q->where('title', 'like', "%{$search}%")
                      ->orWhere('record_no', 'like', "%{$search}%")
                      ->orWhere('vendor_name', 'like', "%{$search}%")
                );
            }

            $records = $query->orderByDesc('expense_date')->orderByDesc('id')->paginate(20);
            $stats = [
                'total_approved'  => (float) ExpenseRecord::where('approval_status', 'approved')->sum('amount'),
                'pending_approval'=> ExpenseRecord::where('approval_status', 'pending_approval')->count(),
            ];

            return response()->json(['success' => true, 'data' => $records, 'stats' => $stats]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'expense_category_id' => 'required|exists:expense_categories,id',
            'title'               => 'required|string|max:255',
            'description'         => 'nullable|string',
            'amount'              => 'required|numeric|min:0.01',
            'expense_date'        => 'required|date',
            'payment_method'      => 'nullable|string',
            'vendor_name'         => 'nullable|string|max:255',
            'department_id'       => 'nullable|exists:departments,id',
            'client_id'           => 'nullable|exists:crm_clients,id',
            'notes'               => 'nullable|string',
            'approval_status'     => 'nullable|string',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        try {
            $data = $v->validated();
            $data['created_by'] = Auth::id();
            $data['approval_status'] = $data['approval_status'] ?? 'draft';
            $data['paid_status'] = 'unpaid';

            $record = ExpenseRecord::create($data);
            return response()->json(['success' => true, 'data' => $record->load(['category:id,name', 'createdBy:id,name'])], 201);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    public function show(int $id)
    {
        $record = ExpenseRecord::with(['category:id,name', 'department:id,name', 'client:id,company_name', 'createdBy:id,name', 'approvedBy:id,name'])->find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        return response()->json(['success' => true, 'data' => $record]);
    }

    public function markPaid(int $id)
    {
        $record = ExpenseRecord::find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        if ($record->is_locked) return response()->json(['success' => false, 'message' => 'This expense is locked and cannot be modified.'], 403);
        $record->update(['paid_status' => 'paid']);
        return response()->json(['success' => true, 'data' => $record->fresh(['category:id,name'])]);
    }

    public function bulkMarkPaid(Request $request)
    {
        $v = Validator::make($request->all(), [
            'ids' => 'required|array|min:1',
            'ids.*' => 'required|integer',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        $updated = ExpenseRecord::whereIn('id', $v->validated()['ids'])
            ->where('is_locked', false)
            ->where('paid_status', '!=', 'paid')
            ->update(['paid_status' => 'paid']);

        return response()->json(['success' => true, 'message' => "Marked {$updated} expense(s) as paid.", 'updated' => $updated]);
    }

    public function lock(int $id)
    {
        $record = ExpenseRecord::find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        if ($record->is_locked) return response()->json(['success' => false, 'message' => 'Already locked.'], 422);
        $record->update([
            'is_locked' => true,
            'locked_by' => Auth::id(),
            'locked_at' => now(),
        ]);
        return response()->json(['success' => true, 'message' => 'Expense locked.', 'data' => $record->fresh()]);
    }

    public function unlock(int $id)
    {
        $record = ExpenseRecord::find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        $record->update(['is_locked' => false, 'locked_by' => null, 'locked_at' => null]);
        return response()->json(['success' => true, 'message' => 'Expense unlocked.', 'data' => $record->fresh()]);
    }

    public function update(Request $request, int $id)
    {
        $record = ExpenseRecord::find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        if ($record->is_locked) return response()->json(['success' => false, 'message' => 'This expense is locked and cannot be modified.'], 403);

        $v = Validator::make($request->all(), [
            'expense_category_id' => 'nullable|exists:expense_categories,id',
            'title'               => 'sometimes|required|string|max:255',
            'description'         => 'nullable|string',
            'amount'              => 'sometimes|required|numeric|min:0.01',
            'expense_date'        => 'sometimes|required|date',
            'payment_method'      => 'nullable|string',
            'vendor_name'         => 'nullable|string|max:255',
            'reference_number'    => 'nullable|string|max:255',
            'department_id'       => 'nullable|exists:departments,id',
            'client_id'           => 'nullable|exists:crm_clients,id',
            'paid_status'         => 'nullable|string',
            'approval_status'     => 'nullable|string',
            'notes'               => 'nullable|string',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        $record->update($v->validated());
        return response()->json(['success' => true, 'data' => $record->fresh(['category:id,name'])]);
    }

    public function destroy(int $id)
    {
        $record = ExpenseRecord::find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        if ($record->is_locked) return response()->json(['success' => false, 'message' => 'This expense is locked and cannot be deleted.'], 403);
        $record->delete();
        return response()->json(['success' => true, 'message' => 'Expense deleted']);
    }

    public function approve(int $id)
    {
        $record = ExpenseRecord::find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        $record->update([
            'approval_status' => 'approved',
            'approved_by'     => Auth::id(),
            'approved_at'     => now(),
        ]);
        return response()->json(['success' => true, 'data' => $record->fresh()]);
    }

    public function reject(Request $request, int $id)
    {
        $record = ExpenseRecord::find($id);
        if (!$record) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        $record->update([
            'approval_status' => 'rejected',
            'approved_by'     => Auth::id(),
            'notes'           => $request->input('notes', $record->notes),
        ]);
        return response()->json(['success' => true, 'data' => $record->fresh()]);
    }

    public function bulkSalary(Request $request)
    {
        $v = Validator::make($request->all(), [
            'expense_date'           => 'required|date',
            'expense_category_id'    => 'required|exists:expense_categories,id',
            'staff'                  => 'required|array|min:1',
            'staff.*.user_id'        => 'required|integer',
            'staff.*.name'           => 'required|string',
            'staff.*.amount'         => 'required|numeric|min:0.01',
            'staff.*.department'     => 'nullable|string',
            'staff.*.position'        => 'nullable|string',
            'staff.*.remark'          => 'nullable|string',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        $data = $v->validated();
        $count = 0;

        DB::transaction(function () use ($data, &$count) {
            foreach ($data['staff'] as $member) {
                ExpenseRecord::create([
                    'expense_category_id' => $data['expense_category_id'],
                    'title'               => $member['name'],
                    'description'         => $member['remark'] ?? null,
                    'amount'              => $member['amount'],
                    'expense_date'        => $data['expense_date'],
                    'vendor_name'         => $member['department'] ?? null,
                    'notes'               => $member['position'] ?? null,
                    'approval_status'     => 'approved',
                    'paid_status'         => 'unpaid',
                    'created_by'          => Auth::id(),
                ]);
                $count++;
            }
        });

        return response()->json(['success' => true, 'message' => "Created {$count} salary expense(s).", 'created' => $count]);
    }
}
