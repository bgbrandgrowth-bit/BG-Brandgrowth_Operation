<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Service;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ServiceController extends Controller
{
    public function index(Request $request)
    {
        $query = Service::with(['deliverables', 'clients', 'packages'])->withCount(['crmContracts', 'crmInvoices']);

        if ($request->has('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('category', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        if ($request->has('status')) {
            $query->where('is_active', $request->status === 'active');
        }

        if ($request->has('category')) {
            $query->where('category', $request->category);
        }

        $services = $query->latest()->get();

        return response()->json([
            'success' => true,
            'data' => $services->map(function ($service) {
                return $this->formatService($service);
            }),
        ]);
    }

    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255|unique:services,name',
            'category' => [
                'required',
                'string',
                'max:255',
                Rule::exists('service_categories', 'name'),
            ],
            'description' => 'nullable|string',
            'pricing_type' => ['required', Rule::in(['monthly', 'project'])],
            'pricing_amount' => 'required|numeric|min:0',
            'deliverables' => 'nullable|array',
            'deliverables.*' => 'required|string|max:255',
            'is_active' => 'nullable|boolean',
        ]);

        $service = Service::create([
            'name' => $request->name,
            'slug' => Str::slug($request->name),
            'category' => $request->category,
            'description' => $request->description,
            'pricing_type' => $request->pricing_type,
            'pricing_amount' => $request->pricing_amount,
            'is_active' => $request->is_active ?? true,
        ]);

        if ($request->has('deliverables')) {
            $service->deliverables()->delete();
            foreach ($request->deliverables as $index => $label) {
                $service->deliverables()->create([
                    'label' => $label,
                    'sort_order' => $index,
                ]);
            }
        }

        $service->load(['deliverables', 'clients', 'packages']);
        $service->loadCount(['crmContracts', 'crmInvoices']);

        return response()->json([
            'success' => true,
            'message' => 'Service created successfully',
            'data' => $this->formatService($service),
        ], 201);
    }

    public function show(string $id)
    {
        $service = Service::with(['deliverables', 'clients', 'packages'])->withCount(['crmContracts', 'crmInvoices'])->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => $this->formatService($service),
        ]);
    }

    public function update(Request $request, string $id)
    {
        $service = Service::findOrFail($id);

        $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255', Rule::unique('services', 'name')->ignore($service->id)],
            'category' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                Rule::exists('service_categories', 'name'),
            ],
            'description' => 'nullable|string',
            'pricing_type' => ['sometimes', 'required', Rule::in(['monthly', 'project'])],
            'pricing_amount' => 'sometimes|required|numeric|min:0',
            'deliverables' => 'nullable|array',
            'deliverables.*' => 'required|string|max:255',
            'is_active' => 'nullable|boolean',
        ]);

        $data = $request->only([
            'name',
            'category',
            'description',
            'pricing_type',
            'pricing_amount',
            'is_active',
        ]);

        if ($request->has('name')) {
            $data['slug'] = Str::slug($request->name);
        }

        $service->update($data);

        if ($request->has('deliverables')) {
            $service->deliverables()->delete();
            foreach ($request->deliverables as $index => $label) {
                $service->deliverables()->create([
                    'label' => $label,
                    'sort_order' => $index,
                ]);
            }
        }

        $service->load(['deliverables', 'clients', 'packages']);
        $service->loadCount(['crmContracts', 'crmInvoices']);

        return response()->json([
            'success' => true,
            'message' => 'Service updated successfully',
            'data' => $this->formatService($service),
        ]);
    }

    public function destroy(string $id)
    {
        $service = Service::findOrFail($id);

        $crmContracts = $service->crmContracts()->count();
        $crmInvoices  = $service->crmInvoices()->count();

        if ($crmContracts > 0 || $crmInvoices > 0) {
            $parts = [];
            if ($crmContracts > 0) $parts[] = "{$crmContracts} CRM contract" . ($crmContracts > 1 ? 's' : '');
            if ($crmInvoices > 0)  $parts[] = "{$crmInvoices} invoice" . ($crmInvoices > 1 ? 's' : '');
            return response()->json([
                'success' => false,
                'message' => 'Cannot delete: this service is linked to ' . implode(' and ', $parts) . '. Remove those links first.',
            ], 422);
        }

        // Cascade-delete child records before removing the service
        $service->clients()->delete();
        $service->deliverables()->delete();

        $service->delete();

        return response()->json([
            'success' => true,
            'message' => 'Service deleted successfully',
        ]);
    }

    private function formatService(Service $service)
    {
        return [
            'id' => $service->id,
            'name' => $service->name,
            'slug' => $service->slug,
            'category' => $service->category,
            'description' => $service->description,
            'pricing' => [
                'type' => $service->pricing_type,
                'amount' => (float) $service->pricing_amount,
            ],
            'deliverables' => $service->deliverables->pluck('label')->values(),
            'active' => $service->is_active,
            'clients' => $service->clients->count(),
            'packages' => $service->relationLoaded('packages')
                ? $service->packages->map(fn($p) => ['id' => $p->id, 'name' => $p->name])->values()
                : [],
            'crm_contracts_count' => (int) ($service->crm_contracts_count ?? $service->crmContracts()->count()),
            'crm_invoices_count'  => (int) ($service->crm_invoices_count  ?? $service->crmInvoices()->count()),
            'created_at' => $service->created_at,
        ];
    }
}
