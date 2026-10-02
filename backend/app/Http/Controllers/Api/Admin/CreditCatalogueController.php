<?php

namespace App\Http\Controllers\Api\Admin;

use App\Constants\CreditFlow;
use App\Http\Controllers\Controller;
use App\Models\CreditCatalogue;
use App\Models\Service;
use Illuminate\Http\Request;

class CreditCatalogueController extends Controller
{
    public function index(Request $request)
    {
        $query = CreditCatalogue::with('service:id,name,category')
            ->orderBy('order_index');

        if ($request->filled('deduct_type')) {
            $query->where('deduct_type', $request->deduct_type);
        }

        if ($request->boolean('active_only', false)) {
            $query->active();
        }

        $items = $query->get()->map(fn($item) => $this->format($item));

        return response()->json([
            'success' => true,
            'data'    => $items,
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'service_id'          => 'nullable|integer|exists:services,id',
            'name'                => 'nullable|string|max:255',
            'category'            => 'nullable|string|max:100',
            'credit_cost'         => 'required|integer|min:0',
            'deduct_type'         => 'required|in:' . implode(',', CreditFlow::DEDUCT_TYPES),
            'auto_deduct_day'     => 'nullable|integer|min:1|max:28',
            'creates_deliverable' => 'nullable|boolean',
            'description'         => 'nullable|string',
            'is_active'           => 'nullable|boolean',
            'allow_overdraft'     => 'nullable|boolean',
            'order_index'         => 'nullable|integer|min:0',
        ]);

        // Derive name from service if service_id provided and no explicit name
        $name = $data['name'] ?? null;
        $service = null;
        if (!empty($data['service_id'])) {
            $service = Service::find($data['service_id']);
        }
        if (empty($name) && $service) {
            $name = $service?->name ?? null;
        }

        if (empty($name)) {
            return response()->json([
                'success' => false,
                'message' => 'A name is required (or select a service to auto-populate it).',
            ], 422);
        }

        $item = CreditCatalogue::create([
            'service_id'          => $data['service_id'] ?? null,
            'name'                => $name,
            'category'            => $service?->category ?? ($data['category'] ?? null),
            'credit_cost'         => $data['credit_cost'],
            'deduct_type'         => $data['deduct_type'],
            'auto_deduct_day'     => $data['auto_deduct_day'] ?? 1,
            'creates_deliverable' => $data['creates_deliverable'] ?? true,
            'description'         => $data['description'] ?? null,
            'is_active'           => $data['is_active'] ?? true,
            'allow_overdraft'     => $data['allow_overdraft'] ?? false,
            'order_index'         => $data['order_index'] ?? 0,
        ]);

        $item->load('service:id,name,category');

        return response()->json(['success' => true, 'data' => $this->format($item)], 201);
    }

    public function update(Request $request, int $id)
    {
        $item = CreditCatalogue::findOrFail($id);

        $data = $request->validate([
            'service_id'          => 'nullable|integer|exists:services,id',
            'name'                => 'sometimes|nullable|string|max:255',
            'category'            => 'nullable|string|max:100',
            'credit_cost'         => 'sometimes|required|integer|min:0',
            'deduct_type'         => 'sometimes|required|in:' . implode(',', CreditFlow::DEDUCT_TYPES),
            'auto_deduct_day'     => 'nullable|integer|min:1|max:28',
            'creates_deliverable' => 'nullable|boolean',
            'description'         => 'nullable|string',
            'is_active'           => 'nullable|boolean',
            'allow_overdraft'     => 'nullable|boolean',
            'order_index'         => 'nullable|integer|min:0',
        ]);

        // If service_id is changing, sync the name from the new service
        if (array_key_exists('service_id', $data) && !empty($data['service_id'])) {
            $service = Service::find($data['service_id']);
            if ($service && empty($data['name'])) {
                $data['name'] = $service->name;
            }
            if ($service) {
                $data['category'] = $service->category;
            }
        }

        $item->update($data);
        $item->load('service:id,name,category');

        return response()->json(['success' => true, 'data' => $this->format($item)]);
    }

    public function destroy(int $id)
    {
        $item = CreditCatalogue::findOrFail($id);
        $item->delete();

        return response()->json(['success' => true, 'message' => 'Deleted']);
    }

    private function format(CreditCatalogue $item): array
    {
        return [
            'id'                  => $item->id,
            'service_id'          => $item->service_id,
            'service_name'        => $item->service?->name,
            'service_category'    => $item->service?->category,
            'name'                => $item->name,
            'category'            => $item->service?->category ?? $item->category,
            'credit_cost'         => $item->credit_cost,
            'deduct_type'         => $item->deduct_type,
            'auto_deduct_day'     => $item->auto_deduct_day,
            'creates_deliverable' => $item->creates_deliverable,
            'description'         => $item->description,
            'is_active'           => $item->is_active,
            'allow_overdraft'     => $item->allow_overdraft,
            'order_index'         => $item->order_index,
            'created_at'          => $item->created_at?->toISOString(),
        ];
    }
}
