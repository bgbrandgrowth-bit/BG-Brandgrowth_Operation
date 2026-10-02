<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\Permission;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class RoleController extends Controller
{
    /**
     * Slugs that must remain stable for authorization and routing logic.
     */
    private function protectedRoleSlugs(): array
    {
        return [
            'admin',
            'super_admin',
            'manager',
            'employee',
            'client',
            'crm_staff',
            'crm_manager',
            'production_staff',
            'production_manager',
            'operation-director',
            'operation_director',
            'it-assistant',
            'it_assistant',
        ];
    }

    /**
     * Display a listing of roles with their permissions and user counts
     */
    public function index()
    {
        $roles = Role::withCount('users')
            ->with(['permissions', 'department'])
            ->where('is_active', true)
            ->get();

        $formattedRoles = $roles->map(function($role) {
            return [
                'id' => $role->id,
                'name' => $role->name,
                'slug' => $role->slug,
                'description' => $role->description,
                'users_count' => $role->users_count,
                'permissions_count' => $role->permissions->count(),
                'permissions' => $role->permissions->map(function($permission) {
                    return [
                        'id' => $permission->id,
                        'name' => $permission->name,
                        'slug' => $permission->slug,
                        'module' => $permission->module,
                    ];
                }),
                'color' => $this->getRoleColor($role->slug),
                'is_active' => $role->is_active,
                'department_id' => $role->department_id,
                'department' => $role->department ? [
                    'id' => $role->department->id,
                    'name' => $role->department->name,
                    'slug' => $role->department->slug,
                ] : null,
                'created_at' => $role->created_at,
            ];
        });

        return response()->json([
            'success' => true,
            'data' => [
                'data' => $formattedRoles,
                'current_page' => 1,
                'last_page' => 1,
                'per_page' => $formattedRoles->count(),
                'total' => $formattedRoles->count(),
            ],
        ]);
    }

    /**
     * Store a newly created role
     */
    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255|unique:roles',
            'description' => 'nullable|string',
            'permissions' => 'nullable|array',
            'permissions.*' => 'exists:permissions,id',
            'department_id' => 'nullable|exists:departments,id',
        ]);

        $slug = Str::slug($request->name);
        $protectedSlugs = $this->protectedRoleSlugs();

        // Prevent custom roles from colliding with system role identifiers.
        if (in_array($slug, $protectedSlugs, true)) {
            return response()->json([
                'success' => false,
                'message' => 'This role name maps to a reserved system slug.',
            ], 422);
        }

        // Guard against slug collisions when two names normalize to the same slug.
        if (Role::where('slug', $slug)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Role slug already exists. Please choose a different role name.',
            ], 422);
        }

        $role = Role::create([
            'name' => $request->name,
            'slug' => $slug,
            'description' => $request->description,
            'is_active' => true,
            'department_id' => $request->department_id,
        ]);

        // Assign permissions
        if ($request->has('permissions')) {
            $role->permissions()->attach($request->permissions ?? []);
        }

        $role->load(['permissions', 'department']);
        $role->loadCount('users');

        return response()->json([
            'success' => true,
            'message' => 'Role created successfully',
            'data' => $this->formatRole($role),
        ], 201);
    }

    /**
     * Display the specified role
     */
    public function show(string $id)
    {
        $role = Role::withCount('users')
            ->with(['permissions', 'users', 'department'])
            ->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => $this->formatRole($role),
        ]);
    }

    /**
     * Update the specified role
     */
    public function update(Request $request, string $id)
    {
        $role = Role::findOrFail($id);
        $protectedSlugs = $this->protectedRoleSlugs();

        $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255', Rule::unique('roles')->ignore($role->id)],
            'description' => 'nullable|string',
            'permissions' => 'nullable|array',
            'permissions.*' => 'exists:permissions,id',
            'is_active' => 'nullable|boolean',
            'department_id' => 'nullable|exists:departments,id',
        ]);

        $data = $request->except(['permissions']);
        
        // Prevent renaming protected system roles entirely
        if (in_array($role->slug, $protectedSlugs, true)) {
            unset($data['name']); // Ignore name sent from frontend
        } else if ($request->filled('name')) {
            $newSlug = Str::slug($request->name);

            // Non-protected roles cannot claim a reserved slug.
            if (in_array($newSlug, $protectedSlugs, true)) {
                return response()->json([
                    'success' => false,
                    'message' => 'This role name maps to a reserved system slug.',
                ], 422);
            }

            // Guard against slug collisions when new name normalizes to an existing slug.
            $slugTaken = Role::where('slug', $newSlug)
                ->where('id', '!=', $role->id)
                ->exists();
            if ($slugTaken) {
                return response()->json([
                    'success' => false,
                    'message' => 'Role slug already exists. Please choose a different role name.',
                ], 422);
            }

            $data['slug'] = $newSlug;
        }

        $role->update($data);

        // Sync permissions
        if ($request->has('permissions')) {
            $role->permissions()->sync($request->permissions);
        }

        $role->load(['permissions', 'department']);
        $role->loadCount('users');

        return response()->json([
            'success' => true,
            'message' => 'Role updated successfully',
            'data' => $this->formatRole($role),
        ]);
    }

    /**
     * Remove the specified role
     */
    public function destroy(string $id)
    {
        $role = Role::findOrFail($id);

        // Prevent deleting any system role
        if (in_array($role->slug, $this->protectedRoleSlugs(), true)) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot delete system role',
            ], 403);
        }

        // Check if role has users
        if ($role->users()->count() > 0) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot delete role with assigned users',
            ], 422);
        }

        $role->delete();

        return response()->json([
            'success' => true,
            'message' => 'Role deleted successfully',
        ]);
    }

    /**
     * Assign permissions to role
     */
    public function assignPermissions(Request $request, string $id)
    {
        $role = Role::findOrFail($id);

        $request->validate([
            'permissions' => 'nullable|array',
            'permissions.*' => 'exists:permissions,id',
        ]);

        $role->permissions()->sync($request->permissions ?? []);
        $role->load('permissions');

        return response()->json([
            'success' => true,
            'message' => 'Permissions assigned successfully',
            'data' => $this->formatRole($role),
        ]);
    }

    /**
     * Duplicate a role
     */
    public function duplicate(string $id)
    {
        $originalRole = Role::with('permissions')->findOrFail($id);

        $newRole = Role::create([
            'name' => $originalRole->name . ' (Copy)',
            'slug' => $originalRole->slug . '-copy-' . time(),
            'description' => $originalRole->description,
            'is_active' => true,
            'department_id' => $originalRole->department_id,
        ]);

        // Copy permissions
        $newRole->permissions()->attach($originalRole->permissions->pluck('id'));

        $newRole->load(['permissions', 'department']);
        $newRole->loadCount('users');

        return response()->json([
            'success' => true,
            'message' => 'Role duplicated successfully',
            'data' => $this->formatRole($newRole),
        ], 201);
    }

    /**
     * Format role data for response
     */
    private function formatRole($role)
    {
        return [
            'id' => $role->id,
            'name' => $role->name,
            'slug' => $role->slug,
            'description' => $role->description,
            'is_active' => $role->is_active,
            'department_id' => $role->department_id,
            'department' => $role->department ? [
                'id' => $role->department->id,
                'name' => $role->department->name,
                'slug' => $role->department->slug,
            ] : null,
            'users_count' => $role->users_count ?? 0,
            'permissions_count' => $role->permissions->count(),
            'permissions' => $role->permissions->map(fn($p) => [
                'id' => $p->id,
                'name' => $p->name,
                'slug' => $p->slug,
                'module' => $p->module,
            ])->toArray(),
            'color' => $this->getRoleColor($role->slug),
            'created_at' => $role->created_at,
        ];
    }

    /**
     * Get role color based on slug
     */
    private function getRoleColor($slug)
    {
        $colors = [
            'admin' => 'bg-red-500',
            'manager' => 'bg-orange-500',
            'employee' => 'bg-blue-500',
            'client' => 'bg-purple-500',
        ];

        return $colors[$slug] ?? 'bg-gray-500';
    }
}
