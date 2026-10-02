<?php

namespace App\Http\Controllers\Api\Finance;

use App\Http\Controllers\Controller;
use App\Models\ExpenseTemplate;
use App\Models\ExpenseRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class ExpenseTemplateController extends Controller
{
    /** GET /finance/expense-templates */
    public function index(Request $request)
    {
        try {
            $query = ExpenseTemplate::with('category:id,name')
                ->orderBy('sort_order')
                ->orderBy('label');

            if ($request->has('active_only')) {
                $query->where('is_active', true);
            }
            if ($group = $request->query('group')) {
                $query->where('template_group', $group);
            }

            return response()->json(['success' => true, 'data' => $query->get()]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    /** POST /finance/expense-templates */
    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'label'               => 'required|string|max:100',
            'title'               => 'required|string|max:255',
            'description'         => 'nullable|string',
            'amount'              => 'nullable|numeric|min:0',
            'expense_category_id' => 'nullable|exists:expense_categories,id',
            'payment_method'      => 'nullable|string|max:50',
            'template_group'      => 'nullable|string|max:100',
            'sort_order'          => 'nullable|integer|min:0',
            'is_active'           => 'nullable|boolean',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        try {
            $data = $v->validated();
            $data['created_by'] = Auth::id();
            $tpl = ExpenseTemplate::create($data);
            return response()->json(['success' => true, 'data' => $tpl->load('category:id,name')], 201);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    /** PUT /finance/expense-templates/{id} */
    public function update(Request $request, int $id)
    {
        $tpl = ExpenseTemplate::find($id);
        if (!$tpl) return response()->json(['success' => false, 'message' => 'Not found'], 404);

        $v = Validator::make($request->all(), [
            'label'               => 'sometimes|required|string|max:100',
            'title'               => 'sometimes|required|string|max:255',
            'description'         => 'nullable|string',
            'amount'              => 'nullable|numeric|min:0',
            'expense_category_id' => 'nullable|exists:expense_categories,id',
            'payment_method'      => 'nullable|string|max:50',
            'template_group'      => 'nullable|string|max:100',
            'sort_order'          => 'nullable|integer|min:0',
            'is_active'           => 'nullable|boolean',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        try {
            $tpl->update($v->validated());
            return response()->json(['success' => true, 'data' => $tpl->fresh('category:id,name')]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    /** DELETE /finance/expense-templates/{id} */
    public function destroy(int $id)
    {
        $tpl = ExpenseTemplate::find($id);
        if (!$tpl) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        $tpl->delete();
        return response()->json(['success' => true, 'message' => 'Template deleted']);
    }

    /**
     * POST /finance/expense-templates/run-month
     *
     * Body: { month: 3, year: 2026, templates: [ {id, amount}, ... ] }
     * Creates one expense record per template for the given month (day 1 of the month).
     */
    public function runMonth(Request $request)
    {
        $v = Validator::make($request->all(), [
            'month'               => 'required|integer|min:1|max:12',
            'year'                => 'required|integer|min:2020|max:2099',
            'templates'           => 'required|array|min:1',
            'templates.*.id'      => 'required|exists:expense_templates,id',
            'templates.*.amount'  => 'required|numeric|min:0.01',
        ]);
        if ($v->fails()) return response()->json(['success' => false, 'errors' => $v->errors()], 422);

        $data = $v->validated();
        $expenseDate = sprintf('%04d-%02d-01', $data['year'], $data['month']);
        $monthLabel  = \Carbon\Carbon::createFromDate($data['year'], $data['month'], 1)->format('M Y');

        $tplMap = ExpenseTemplate::with('category:id,name')
            ->whereIn('id', collect($data['templates'])->pluck('id'))
            ->get()->keyBy('id');

        $count = 0;
        DB::transaction(function () use ($data, $tplMap, $expenseDate, $monthLabel, &$count) {
            foreach ($data['templates'] as $entry) {
                $tpl = $tplMap[$entry['id']] ?? null;
                if (!$tpl) continue;

                ExpenseRecord::create([
                    'expense_category_id' => $tpl->expense_category_id,
                    'title'               => $tpl->title . ' — ' . $monthLabel,
                    'description'         => $tpl->description,
                    'amount'              => $entry['amount'],
                    'expense_date'        => $expenseDate,
                    'payment_method'      => $tpl->payment_method,
                    'approval_status'     => 'approved',
                    'paid_status'         => 'unpaid',
                    'created_by'          => Auth::id(),
                ]);
                $count++;
            }
        });

        return response()->json([
            'success' => true,
            'message' => "Created {$count} expense record(s) for {$monthLabel}.",
            'created' => $count,
        ]);
    }
}
