<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\ProdTask;
use App\Models\ProdTimeLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class TimeLogController extends Controller
{
    /**
     * GET /work/production/tasks/{taskId}/time-logs
     * All time entries for a task.
     */
    public function index(int $taskId): JsonResponse
    {
        ProdTask::findOrFail($taskId);

        $logs = ProdTimeLog::where('prod_task_id', $taskId)
            ->with('user')
            ->orderByDesc('logged_at')
            ->get();

        $totalMinutes = $logs->sum('minutes');

        return response()->json([
            'logs'          => $logs,
            'total_minutes' => $totalMinutes,
            'total_hours'   => round($totalMinutes / 60, 1),
        ]);
    }

    /**
     * POST /work/production/tasks/{taskId}/time-logs
     * Log time against a task.
     */
    public function store(Request $request, int $taskId): JsonResponse
    {
        $task = ProdTask::findOrFail($taskId);

        $validated = $request->validate([
            'minutes'   => 'required|integer|min:1|max:1440',
            'note'      => 'nullable|string|max:500',
            'logged_at' => 'nullable|date_format:Y-m-d',
        ]);

        $log = ProdTimeLog::create([
            'prod_task_id' => $taskId,
            'user_id'      => Auth::id(),
            'minutes'      => $validated['minutes'],
            'note'         => $validated['note'] ?? null,
            'logged_at'    => $validated['logged_at'] ?? now()->toDateString(),
        ]);

        $log->load('user');

        ActivityLog::record('time_logged', $task, [], [
            'minutes'   => $log->minutes,
            'logged_at' => $log->logged_at->toDateString(),
        ]);

        return response()->json($log, 201);
    }

    /**
     * PUT /work/production/time-logs/{id}
     * Update own time entry.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $log  = ProdTimeLog::findOrFail($id);
        $user = Auth::user();

        if ($log->user_id !== $user->id && !$user->hasPermission('work.tasks.manage')) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $validated = $request->validate([
            'minutes'   => 'required|integer|min:1|max:1440',
            'note'      => 'nullable|string|max:500',
            'logged_at' => 'nullable|date_format:Y-m-d',
        ]);

        $log->update($validated);
        $log->load('user');

        return response()->json($log);
    }

    /**
     * DELETE /work/production/time-logs/{id}
     * Delete own time entry (or admin/manager).
     */
    public function destroy(int $id): JsonResponse
    {
        $log  = ProdTimeLog::findOrFail($id);
        $user = Auth::user();

        if ($log->user_id !== $user->id && !$user->hasPermission('work.tasks.manage')) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $log->delete();

        return response()->json(['message' => 'Time entry deleted.']);
    }
}
