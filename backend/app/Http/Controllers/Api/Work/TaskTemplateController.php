<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use App\Models\Task;
use App\Models\TaskTemplate;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Carbon\Carbon;

class TaskTemplateController extends Controller
{
    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    //  ADMIN: full CRUD
    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    /** GET /admin/task-templates */
    public function adminIndex(Request $request)
    {
        $templates = TaskTemplate::with(['department:id,name', 'creator:id,name'])
            ->orderBy('is_active', 'desc')
            ->orderBy('name')
            ->get()
            ->map(fn($t) => $this->formatTemplate($t));

        return response()->json(['success' => true, 'data' => $templates]);
    }

    /** POST /admin/task-templates */
    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'name'          => 'required|string|max:255',
            'description'   => 'nullable|string',
            'department_id' => 'nullable|integer|exists:departments,id',
            'tasks'         => 'required|array|min:1',
            'tasks.*.title' => 'required|string|max:255',
            'tasks.*.priority'       => 'nullable|string|max:20',
            'tasks.*.estimated_time' => 'nullable|numeric|min:0|max:24',
            'tasks.*.description'    => 'nullable|string',
            'is_active'     => 'boolean',
        ]);

        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => $v->errors()->first()], 422);
        }

        $template = TaskTemplate::create([
            'name'          => $request->name,
            'description'   => $request->description,
            'department_id' => $request->department_id,
            'created_by'    => Auth::id(),
            'tasks'         => $request->tasks,
            'is_active'     => $request->boolean('is_active', true),
        ]);

        $template->load(['department:id,name', 'creator:id,name']);

        return response()->json(['success' => true, 'data' => $this->formatTemplate($template)], 201);
    }

    /** PUT /admin/task-templates/{id} */
    public function update(Request $request, $id)
    {
        $template = TaskTemplate::findOrFail($id);

        $v = Validator::make($request->all(), [
            'name'          => 'sometimes|required|string|max:255',
            'description'   => 'nullable|string',
            'department_id' => 'nullable|integer|exists:departments,id',
            'tasks'         => 'sometimes|required|array|min:1',
            'tasks.*.title' => 'required|string|max:255',
            'tasks.*.priority'       => 'nullable|string|max:20',
            'tasks.*.estimated_time' => 'nullable|numeric|min:0|max:24',
            'tasks.*.description'    => 'nullable|string',
            'is_active'     => 'boolean',
        ]);

        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => $v->errors()->first()], 422);
        }

        $template->update(array_filter([
            'name'          => $request->name,
            'description'   => $request->description,
            'department_id' => $request->has('department_id') ? $request->department_id : $template->department_id,
            'tasks'         => $request->tasks ?? $template->tasks,
            'is_active'     => $request->has('is_active') ? $request->boolean('is_active') : $template->is_active,
        ], fn($v) => $v !== null));

        // Handle explicit null department_id (global template)
        if ($request->has('department_id') && $request->department_id === null) {
            $template->department_id = null;
            $template->save();
        }

        $template->load(['department:id,name', 'creator:id,name']);

        return response()->json(['success' => true, 'data' => $this->formatTemplate($template)]);
    }

    /** DELETE /admin/task-templates/{id} */
    public function destroy($id)
    {
        $template = TaskTemplate::findOrFail($id);
        $template->delete();
        return response()->json(['success' => true, 'message' => 'Template deleted']);
    }

    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    //  USER: browse available templates + apply + personal CRUD
    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    /** GET /work/task-templates  â€” returns admin/dept templates + user's personal templates */
    public function userIndex(Request $request)
    {
        $user   = Auth::user();
        $userId = Auth::id();
        $deptId = $user->department_id ?? null;

        $templates = TaskTemplate::with(['department:id,name', 'creator:id,name'])
            ->where(function ($q) use ($userId, $deptId) {
                // Personal templates: only the creator sees them
                $q->where(function ($inner) use ($userId) {
                    $inner->where('is_personal', true)->where('created_by', $userId);
                });
                // Admin/dept templates: active + global or matching dept
                $q->orWhere(function ($inner) use ($deptId) {
                    $inner->where('is_personal', false)
                          ->where('is_active', true)
                          ->where(function ($scope) use ($deptId) {
                              $scope->whereNull('department_id');
                              if ($deptId) {
                                  $scope->orWhere('department_id', $deptId);
                              }
                          });
                });
            })
            ->orderByRaw('is_personal ASC')   // admin templates first
            ->orderBy('name')
            ->get()
            ->map(fn($t) => $this->formatTemplate($t));

        return response()->json(['success' => true, 'data' => $templates]);
    }

    /** POST /work/task-templates â€” user creates a personal template */
    public function userStore(Request $request)
    {
        $v = Validator::make($request->all(), [
            'name'          => 'required|string|max:255',
            'description'   => 'nullable|string',
            'tasks'         => 'required|array|min:1',
            'tasks.*.title' => 'required|string|max:255',
            'tasks.*.priority'       => 'nullable|string|max:20',
            'tasks.*.estimated_time' => 'nullable|numeric|min:0|max:24',
            'tasks.*.description'    => 'nullable|string',
        ]);

        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => $v->errors()->first()], 422);
        }

        $template = TaskTemplate::create([
            'name'        => $request->name,
            'description' => $request->description,
            'created_by'  => Auth::id(),
            'tasks'       => $request->tasks,
            'is_active'   => true,
            'is_personal' => true,
        ]);

        $template->load(['creator:id,name']);
        return response()->json(['success' => true, 'data' => $this->formatTemplate($template)], 201);
    }

    /** PUT /work/task-templates/{id} â€” user updates their own personal template */
    public function userUpdate(Request $request, $id)
    {
        $template = TaskTemplate::where('is_personal', true)
            ->where('created_by', Auth::id())
            ->findOrFail($id);

        $v = Validator::make($request->all(), [
            'name'          => 'sometimes|required|string|max:255',
            'description'   => 'nullable|string',
            'tasks'         => 'sometimes|required|array|min:1',
            'tasks.*.title' => 'required|string|max:255',
            'tasks.*.priority'       => 'nullable|string|max:20',
            'tasks.*.estimated_time' => 'nullable|numeric|min:0|max:24',
            'tasks.*.description'    => 'nullable|string',
        ]);

        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => $v->errors()->first()], 422);
        }

        $template->update([
            'name'        => $request->name        ?? $template->name,
            'description' => $request->description ?? $template->description,
            'tasks'       => $request->tasks        ?? $template->tasks,
        ]);

        $template->load(['creator:id,name']);
        return response()->json(['success' => true, 'data' => $this->formatTemplate($template)]);
    }

    /** DELETE /work/task-templates/{id} â€” user deletes their own personal template */
    public function userDestroy($id)
    {
        $template = TaskTemplate::where('is_personal', true)
            ->where('created_by', Auth::id())
            ->findOrFail($id);

        $template->delete();
        return response()->json(['success' => true, 'message' => 'Template deleted']);
    }

    /** POST /work/task-templates/{id}/apply â€” creates tasks from template for today */
    public function apply(Request $request, $id)
    {
        $user   = Auth::user();
        $userId = Auth::id();
        $deptId = $user->department_id ?? null;

        $template = TaskTemplate::findOrFail($id);

        // Access check
        $isPersonalOwner = $template->is_personal && $template->created_by == $userId;
        $isGlobal        = !$template->is_personal && is_null($template->department_id) && $template->is_active;
        $isDeptMatch     = !$template->is_personal && $template->department_id == $deptId && $template->is_active;

        if (!$isPersonalOwner && !$isGlobal && !$isDeptMatch) {
            return response()->json(['success' => false, 'message' => 'Template not available'], 403);
        }

        $today   = Carbon::today()->toDateString();
        $created = [];

        foreach ($template->tasks as $item) {
            $templateName = trim($template->name);
            $taskTitle = isset($item['title']) ? trim($item['title']) : '';

            if (strcasecmp($templateName, $taskTitle) === 0) {
                $finalTitle = '#' . $templateName;
            } else {
                $finalTitle = '#' . $templateName . ' ' . $taskTitle;
            }

            $task = Task::create([
                'user_id'        => $userId,
                'title'          => $finalTitle,
                'description'    => $item['description'] ?? null,
                'priority'       => $item['priority'] ?? 'medium',
                'estimated_time' => $item['estimated_time'] ?? null,
                'due_date'       => $today,
                'status'         => 'pending',
                'is_completed'   => false,
                'source'         => 'manual',
            ]);
            $created[] = $task;
        }

        return response()->json([
            'success' => true,
            'message' => count($created) . ' tasks added from "' . $template->name . '"',
            'data'    => $created,
        ]);
    }

    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    //  Helpers
    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    private function formatTemplate(TaskTemplate $t): array
    {
        return [
            'id'            => $t->id,
            'name'          => $t->name,
            'description'   => $t->description,
            'department_id' => $t->department_id,
            'department'    => $t->department ? ['id' => $t->department->id, 'name' => $t->department->name] : null,
            'created_by'    => $t->created_by,
            'creator'       => $t->creator ? ['id' => $t->creator->id, 'name' => $t->creator->name] : null,
            'tasks'         => $t->tasks ?? [],
            'task_count'    => count($t->tasks ?? []),
            'is_active'     => $t->is_active,
            'is_personal'   => $t->is_personal,
            'created_at'    => $t->created_at?->toDateTimeString(),
        ];
    }
}
