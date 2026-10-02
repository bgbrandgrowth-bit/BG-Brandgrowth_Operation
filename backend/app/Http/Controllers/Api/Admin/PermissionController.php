<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Permission;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class PermissionController extends Controller
{
    private function clearCache(): void
    {
        Cache::forget('admin_permissions_index');
        Cache::forget('admin_permissions_all');
    }

    /**
     * Display a listing of permissions grouped by module
     */
    public function index()
    {
        $grouped = Cache::remember('admin_permissions_index', 3600, function () {
            $permissions = Permission::orderBy('module')->orderBy('name')->get();

            return $permissions->groupBy('module')->map(function ($modulePermissions, $module) {
                return [
                    'name' => ucfirst($module),
                    'module' => $module,
                    'permissions' => $modulePermissions->map(function ($permission) {
                        return [
                            'id' => $permission->id,
                            'name' => $permission->name,
                            'slug' => $permission->slug,
                            'description' => $permission->description,
                        ];
                    })->values()
                ];
            })->values();
        });

        return response()->json([
            'success' => true,
            'data' => $grouped,
        ]);
    }

    /**
     * Get all permissions (flat list)
     */
    public function all()
    {
        $data = Cache::remember('admin_permissions_all', 3600, function () {
            $permissions = Permission::orderBy('module')->orderBy('name')->get();

            return $permissions->map(function ($permission) {
                return [
                    'id' => $permission->id,
                    'name' => $permission->name,
                    'slug' => $permission->slug,
                    'module' => $permission->module,
                    'description' => $permission->description,
                ];
            });
        });

        return response()->json([
            'success' => true,
            'data' => $data,
        ]);
    }

    /**
     * Store a newly created permission
     */
    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255|unique:permissions',
            'module' => 'required|string|max:255',
            'description' => 'nullable|string',
        ]);

        $slug = Str::slug($request->name);
        if (Permission::where('slug', $slug)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Permission slug already exists. Please choose a different permission name.',
            ], 422);
        }

        $permission = Permission::create([
            'name' => $request->name,
            'slug' => $slug,
            'module' => $request->module,
            'description' => $request->description,
        ]);

        $this->clearCache();

        return response()->json([
            'success' => true,
            'message' => 'Permission created successfully',
            'data' => [
                'id' => $permission->id,
                'name' => $permission->name,
                'slug' => $permission->slug,
                'module' => $permission->module,
                'description' => $permission->description,
            ],
        ], 201);
    }

    /**
     * Display the specified permission
     */
    public function show(string $id)
    {
        $permission = Permission::with('roles')->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $permission->id,
                'name' => $permission->name,
                'slug' => $permission->slug,
                'module' => $permission->module,
                'description' => $permission->description,
                'roles' => $permission->roles->map(function($role) {
                    return [
                        'id' => $role->id,
                        'name' => $role->name,
                        'slug' => $role->slug,
                    ];
                }),
            ],
        ]);
    }

    /**
     * Update the specified permission
     */
    public function update(Request $request, string $id)
    {
        $permission = Permission::findOrFail($id);

        $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255', Rule::unique('permissions')->ignore($permission->id)],
            'module' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string',
        ]);

        $data = [];
        
        if ($request->has('name')) {
            $nextSlug = Str::slug($request->name);
            $slugTaken = Permission::where('slug', $nextSlug)
                ->where('id', '!=', $permission->id)
                ->exists();

            if ($slugTaken) {
                return response()->json([
                    'success' => false,
                    'message' => 'Permission slug already exists. Please choose a different permission name.',
                ], 422);
            }

            $data['name'] = $request->name;
            $data['slug'] = $nextSlug;
        }
        
        if ($request->has('module')) {
            $data['module'] = $request->module;
        }
        
        if ($request->has('description')) {
            $data['description'] = $request->description;
        }

        $permission->update($data);
        $this->clearCache();

        return response()->json([
            'success' => true,
            'message' => 'Permission updated successfully',
            'data' => [
                'id' => $permission->id,
                'name' => $permission->name,
                'slug' => $permission->slug,
                'module' => $permission->module,
                'description' => $permission->description,
            ],
        ]);
    }

    /**
     * Remove the specified permission
     */
    public function destroy(string $id)
    {
        $permission = Permission::findOrFail($id);

        // Check if permission is assigned to any roles
        if ($permission->roles()->count() > 0) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot delete permission assigned to roles',
            ], 422);
        }

        $permission->delete();
        $this->clearCache();

        return response()->json([
            'success' => true,
            'message' => 'Permission deleted successfully',
        ]);
    }

    /**
     * Get modules list
     */
    public function modules()
    {
        $modules = Permission::select('module')
            ->distinct()
            ->orderBy('module')
            ->pluck('module');

        return response()->json([
            'success' => true,
            'data' => $modules,
        ]);
    }

    /**
     * Sync permissions from predefined list
     */
    public function sync(Request $request)
    {
        $request->validate([
            'permissions' => 'required|array',
            'permissions.*.name' => 'required|string',
            'permissions.*.slug' => 'required|string',
            'permissions.*.module' => 'required|string',
            'permissions.*.description' => 'nullable|string',
        ]);

        foreach ($request->permissions as $permData) {
            Permission::updateOrCreate(
                ['slug' => $permData['slug']],
                [
                    'name' => $permData['name'],
                    'module' => $permData['module'],
                    'description' => $permData['description'] ?? null,
                ]
            );
        }

        $this->clearCache();

        return response()->json([
            'success' => true,
            'message' => 'Permissions synced successfully',
        ]);
    }
}
