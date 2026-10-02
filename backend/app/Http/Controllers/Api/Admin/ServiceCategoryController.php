<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\ServiceCategory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ServiceCategoryController extends Controller
{
    // GET /admin/service-categories
    public function index(Request $request)
    {
        $query = ServiceCategory::orderBy('sort_order')->orderBy('name');

        if ($request->boolean('active_only')) {
            $query->where('is_active', true);
        }

        $categories = $query->withCount(['requestFields', 'services'])->get();

        return response()->json(['data' => $categories]);
    }

    // GET /admin/service-categories/{serviceCategory}
    public function show(ServiceCategory $serviceCategory)
    {
        return response()->json([
            'data' => $serviceCategory->loadCount(['requestFields', 'services']),
        ]);
    }

    // POST /admin/service-categories
    public function store(Request $request)
    {
        $data = $request->validate([
            'name'          => 'required|string|max:100|unique:service_categories,name',
            'description'   => 'nullable|string|max:255',
            'colour'        => 'nullable|string|max:20',
            'icon'          => 'nullable|string|max:50',
            'is_active'     => 'boolean',
            'sort_order'    => 'integer',
            'delivery_days' => 'nullable|integer|min:1|max:365',
        ]);

        $data['slug'] = Str::slug($data['name']);

        // Ensure slug is unique
        $base = $data['slug'];
        $i = 1;
        while (ServiceCategory::where('slug', $data['slug'])->exists()) {
            $data['slug'] = $base . '-' . $i++;
        }

        $cat = ServiceCategory::create($data);

        return response()->json(['data' => $cat, 'message' => 'Category created'], 201);
    }

    // PUT /admin/service-categories/{serviceCategory}
    public function update(Request $request, ServiceCategory $serviceCategory)
    {
        $data = $request->validate([
            'name'          => 'sometimes|string|max:100|unique:service_categories,name,' . $serviceCategory->id,
            'description'   => 'nullable|string|max:255',
            'colour'        => 'nullable|string|max:20',
            'icon'          => 'nullable|string|max:50',
            'is_active'     => 'boolean',
            'sort_order'    => 'integer',
            'delivery_days' => 'nullable|integer|min:1|max:365',
        ]);

        // Cascade rename/re-slug to services, request fields, and deliverable templates
        if (isset($data['name']) && $data['name'] !== $serviceCategory->name) {
            $oldName = $serviceCategory->name;
            $newName = $data['name'];
            $oldSlug = $serviceCategory->slug;
            $newSlug = Str::slug($newName);

            DB::table('services')
                ->where('category', $oldName)
                ->update(['category' => $newName]);

            DB::table('service_request_fields')
                ->where('category', $oldName)
                ->update(['category' => $newName]);

            // deliverable_templates.category stores the slug
            DB::table('deliverable_templates')
                ->where('category', $oldSlug)
                ->update(['category' => $newSlug]);

            $data['slug'] = $newSlug;
        }

        $serviceCategory->update($data);

        return response()->json(['data' => $serviceCategory, 'message' => 'Category updated']);
    }

    // DELETE /admin/service-categories/{serviceCategory}
    public function destroy(ServiceCategory $serviceCategory)
    {
        $servicesCount = $serviceCategory->services()->count();
        if ($servicesCount > 0) {
            return response()->json([
                'message' => "Cannot delete — {$servicesCount} service(s) still use this category. Reassign them first.",
            ], 422);
        }

        $serviceCategory->delete();

        return response()->json(['message' => 'Category deleted']);
    }

    // POST /admin/service-categories/reorder
    public function reorder(Request $request)
    {
        $request->validate([
            'order'   => 'required|array',
            'order.*' => 'integer',
        ]);

        foreach ($request->order as $sort => $id) {
            ServiceCategory::where('id', $id)->update(['sort_order' => $sort]);
        }

        return response()->json(['message' => 'Reordered']);
    }

    // GET /service-categories  (public — no auth)
    public function publicList()
    {
        $cats = ServiceCategory::where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name', 'slug', 'colour', 'icon', 'description']);

        return response()->json(['data' => $cats]);
    }
}
