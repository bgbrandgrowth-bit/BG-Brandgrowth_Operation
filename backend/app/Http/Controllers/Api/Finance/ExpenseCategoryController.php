<?php

namespace App\Http\Controllers\Api\Finance;

use App\Http\Controllers\Controller;
use App\Models\ExpenseCategory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ExpenseCategoryController extends Controller
{
    public function index(Request $request)
    {
        try {
            $query = ExpenseCategory::query();
            if ($request->query('active_only')) {
                $query->where('is_active', true);
            }
            $categories = $query->orderBy('sort_order')->orderBy('name')->get();
            return response()->json(['success' => true, 'data' => $categories]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'name'            => 'required|string|max:100',
            'code'            => 'nullable|string|max:30|unique:expense_categories,code',
            'reporting_group' => 'nullable|string|max:100',
            'sort_order'      => 'nullable|integer',
            'is_active'       => 'boolean',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'errors' => $v->errors()], 422);
        }
        try {
            $cat = ExpenseCategory::create($v->validated());
            return response()->json(['success' => true, 'data' => $cat], 201);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    public function update(Request $request, int $id)
    {
        $cat = ExpenseCategory::find($id);
        if (!$cat) return response()->json(['success' => false, 'message' => 'Not found'], 404);

        $v = Validator::make($request->all(), [
            'name'            => 'sometimes|required|string|max:100',
            'code'            => "nullable|string|max:30|unique:expense_categories,code,{$id}",
            'reporting_group' => 'nullable|string|max:100',
            'sort_order'      => 'nullable|integer',
            'is_active'       => 'boolean',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'errors' => $v->errors()], 422);
        }
        try {
            $cat->update($v->validated());
            return response()->json(['success' => true, 'data' => $cat->fresh()]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    public function destroy(int $id)
    {
        $cat = ExpenseCategory::find($id);
        if (!$cat) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        if ($cat->expenseRecords()->exists()) {
            return response()->json(['success' => false, 'message' => 'Cannot delete: category has linked expense records.'], 422);
        }
        $cat->delete();
        return response()->json(['success' => true, 'message' => 'Category deleted']);
    }
}
