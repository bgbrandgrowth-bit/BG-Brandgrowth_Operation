<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Position;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class PositionController extends Controller
{
    private function buildSlug(string $name, ?int $departmentId): string
    {
        $base = Str::slug($name);
        return $departmentId ? "dept-{$departmentId}-{$base}" : $base;
    }

    public function index(Request $request)
    {
        $query = Position::with('department');

        if ($request->filled('department_id')) {
            $query->where('department_id', $request->department_id);
        }
        if ($request->filled('search')) {
            $query->where('name', 'like', '%' . $request->search . '%');
        }
        if ($request->filled('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $positions = $query->withCount('users')->orderBy('name')->get();

        return response()->json([
            'success' => true,
            'data' => $positions,
        ]);
    }

    public function store(Request $request)
    {
        $departmentId = $request->department_id ? (int) $request->department_id : null;

        $request->validate([
            'name'          => [
                'required',
                'string',
                'max:255',
                Rule::unique('positions', 'name')->where(fn($q) =>
                    $departmentId === null
                        ? $q->whereNull('department_id')
                        : $q->where('department_id', $departmentId)
                ),
            ],
            'department_id' => 'nullable|exists:departments,id',
            'description'   => 'nullable|string',
            'level'         => 'nullable|string|max:50',
            'is_active'     => 'boolean',
        ]);

        $position = Position::create([
            'name'          => $request->name,
            'slug'          => $this->buildSlug($request->name, $departmentId),
            'department_id' => $departmentId,
            'description'   => $request->description,
            'level'         => $request->level,
            'is_active'     => $request->input('is_active', true),
        ]);

        $position->load('department');
        $position->loadCount('users');

        return response()->json([
            'success' => true,
            'message' => 'Position created successfully',
            'data'    => $position,
        ], 201);
    }

    public function show(string $id)
    {
        $position = Position::with('department')->withCount('users')->findOrFail($id);

        return response()->json([
            'success' => true,
            'data'    => $position,
        ]);
    }

    public function update(Request $request, string $id)
    {
        $position = Position::findOrFail($id);
        $targetDepartmentId = $request->has('department_id')
            ? ($request->department_id ? (int) $request->department_id : null)
            : $position->department_id;

        $request->validate([
            'name'          => [
                'sometimes',
                'string',
                'max:255',
                Rule::unique('positions', 'name')
                    ->ignore($position->id)
                    ->where(fn($q) =>
                        $targetDepartmentId === null
                            ? $q->whereNull('department_id')
                            : $q->where('department_id', $targetDepartmentId)
                    ),
            ],
            'department_id' => 'nullable|exists:departments,id',
            'description'   => 'nullable|string',
            'level'         => 'nullable|string|max:50',
            'is_active'     => 'boolean',
        ]);

        $data = $request->only(['name', 'department_id', 'description', 'level', 'is_active']);
        if (isset($data['name'])) {
            $data['slug'] = $this->buildSlug($data['name'], $targetDepartmentId);
        }

        $position->update($data);
        $position->load('department');
        $position->loadCount('users');

        return response()->json([
            'success' => true,
            'message' => 'Position updated successfully',
            'data'    => $position,
        ]);
    }

    public function destroy(string $id)
    {
        $position = Position::withCount('users')->findOrFail($id);

        if ($position->users_count > 0) {
            return response()->json([
                'success' => false,
                'message' => "Cannot delete position with {$position->users_count} assigned user(s). Reassign them first.",
            ], 422);
        }

        $position->delete();

        return response()->json([
            'success' => true,
            'message' => 'Position deleted successfully',
        ]);
    }
}
