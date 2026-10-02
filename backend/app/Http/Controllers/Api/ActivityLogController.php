<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ActivityLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = ActivityLog::query()->latest();

        if ($request->filled('created_from')) {
            $query->whereDate('created_at', '>=', $request->string('created_from')->toString());
        }
        if ($request->filled('created_to')) {
            $query->whereDate('created_at', '<=', $request->string('created_to')->toString());
        }

        if ($request->filled('model_type')) {
            $query->where('model_type', $request->model_type);
        }
        if ($request->filled('model_id')) {
            $query->where('model_id', $request->model_id);
        }
        if ($request->filled('action')) {
            $query->where('action', $request->action);
        }
        if ($request->filled('source')) {
            $query->where('source', $request->source);
        }
        if ($request->filled('user_id')) {
            $query->where('user_id', $request->user_id);
        }

        return response()->json(
            $query->paginate($request->integer('per_page', 50))
        );
    }

    /**
     * Full history for a specific record (e.g. all changes to Project #5)
     */
    public function forModel(string $type, int $id): JsonResponse
    {
        $logs = ActivityLog::where('model_type', ucfirst($type))
            ->where('model_id', $id)
            ->latest()
            ->get();

        return response()->json($logs);
    }
}
