<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Department;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class DepartmentController extends Controller
{
    /**
     * Display a listing of departments
     */
    public function index(Request $request)
    {
        $query = Department::withCount('users')->with('manager:id,name,avatar');

        // Search
        if ($request->has('search')) {
            $search = $request->search;
            $query->where(function($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('description', 'like', "%{$search}%");
            });
        }

        // Filter by status
        if ($request->has('status')) {
            $query->where('is_active', $request->status === 'active');
        }

        $departments = $query->latest()->get();

        return response()->json([
            'success' => true,
            'data' => $departments,
        ]);
    }

    /**
     * Store a newly created department
     */
    public function store(Request $request)
    {
        $request->validate([
            'name'        => 'required|string|max:255|unique:departments',
            'description' => 'nullable|string',
            'manager_id'  => 'nullable|exists:users,id',
            'color'       => 'nullable|string|max:7',
            'code'        => 'nullable|string|max:20|unique:departments',
        ]);

        $department = Department::create([
            'name'        => $request->name,
            'slug'        => Str::slug($request->name),
            'description' => $request->description,
            'manager_id'  => $request->manager_id,
            'color'       => $request->color,
            'code'        => $request->code,
            'is_active'   => true,
        ]);

        $department->load('manager:id,name,avatar');
        $department->loadCount('users');

        return response()->json([
            'success' => true,
            'message' => 'Department created successfully',
            'data' => $department,
        ], 201);
    }

    /**
     * Display the specified department
     */
    public function show(string $id)
    {
        $department = Department::withCount('users')->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => $department,
        ]);
    }

    /**
     * Update the specified department
     */
    public function update(Request $request, string $id)
    {
        $department = Department::findOrFail($id);

        $request->validate([
            'name'        => 'sometimes|required|string|max:255|unique:departments,name,' . $department->id,
            'description' => 'nullable|string',
            'manager_id'  => 'nullable|exists:users,id',
            'color'       => 'nullable|string|max:7',
            'code'        => 'nullable|string|max:20|unique:departments,code,' . $department->id,
            'is_active'   => 'nullable|boolean',
        ]);

        $data = $request->only(['name', 'description', 'manager_id', 'color', 'code', 'is_active']);
        if ($request->filled('name')) {
            $data['slug'] = Str::slug($request->name);
        }
        $department->update($data);
        $department->load('manager:id,name,avatar');
        $department->loadCount('users');

        return response()->json([
            'success' => true,
            'message' => 'Department updated successfully',
            'data' => $department,
        ]);
    }

    /**
     * Org-chart: return all departments with manager + staff
     */
    public function orgChart()
    {
        $departments = Department::with([
            'manager:id,name,email,avatar,position,is_active',
            'users' => function ($q) {
                $q->select('id', 'name', 'email', 'avatar', 'position', 'department_id', 'is_active', 'hire_date')
                  ->orderByRaw("FIELD(is_active, 1, 0)")
                  ->orderBy('name');
            },
        ])
        ->withCount('users')
        ->where('is_active', true)
        ->orderBy('name')
        ->get()
        ->map(function ($dept) {
            $apiBase = config('app.url');
            $formatUser = function ($u) use ($apiBase) {
                if (!$u) return null;
                return [
                    'id'        => $u->id,
                    'name'      => $u->name,
                    'email'     => $u->email,
                    'position'  => $u->position,
                    'avatar'    => $u->avatar,
                    'is_active' => (bool) $u->is_active,
                    'hire_date' => $u->hire_date,
                ];
            };

            $staff = $dept->users
                ->filter(fn($u) => $u->id !== $dept->manager_id)
                ->values()
                ->map($formatUser);

            return [
                'id'          => $dept->id,
                'name'        => $dept->name,
                'slug'        => $dept->slug,
                'description' => $dept->description,
                'color'       => $dept->color,
                'code'        => $dept->code,
                'users_count' => $dept->users_count,
                'manager'     => $dept->manager ? $formatUser($dept->manager) : null,
                'staff'       => $staff,
            ];
        });

        return response()->json([
            'success' => true,
            'data'    => $departments,
        ]);
    }

    /**
     * Remove the specified department
     */
    public function destroy(string $id)
    {
        $department = Department::findOrFail($id);
        
        // Check if department has users
        if ($department->users()->count() > 0) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot delete department with assigned users',
            ], 422);
        }

        $department->delete();

        return response()->json([
            'success' => true,
            'message' => 'Department deleted successfully',
        ]);
    }
}
