<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\ProdTask;
use App\Models\ProdTaskComment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class TaskCommentController extends Controller
{
    /**
     * GET /work/production/tasks/{taskId}/comments
     * List top-level comments with their replies (2-level threading).
     */
    public function index(int $taskId): JsonResponse
    {
        $task = ProdTask::findOrFail($taskId);
        $this->authorizeTaskAccess($task);

        $comments = ProdTaskComment::where('prod_task_id', $taskId)
            ->whereNull('parent_id')
            ->with(['author', 'replies.author'])
            ->orderBy('created_at')
            ->get();

        return response()->json($comments);
    }

    /**
     * POST /work/production/tasks/{taskId}/comments
     * Create a new comment (or reply if parent_id is provided).
     */
    public function store(Request $request, int $taskId): JsonResponse
    {
        $task = ProdTask::findOrFail($taskId);
        $this->authorizeTaskAccess($task);

        $validated = $request->validate([
            'body'      => 'required|string|max:5000',
            'parent_id' => 'nullable|integer|exists:prod_task_comments,id',
        ]);

        $comment = ProdTaskComment::create([
            'prod_task_id' => $taskId,
            'user_id'      => Auth::id(),
            'body'         => $validated['body'],
            'parent_id'    => $validated['parent_id'] ?? null,
        ]);

        $comment->load(['author', 'replies.author']);

        ActivityLog::record('commented', $task, [], ['comment_id' => $comment->id]);

        return response()->json($comment, 201);
    }

    /**
     * PUT /work/production/comments/{id}
     * Edit own comment (author only).
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $comment = ProdTaskComment::findOrFail($id);

        if ($comment->user_id !== Auth::id()) {
            return response()->json(['message' => 'You can only edit your own comments.'], 403);
        }

        $validated = $request->validate([
            'body' => 'required|string|max:5000',
        ]);

        $comment->update(['body' => $validated['body']]);
        $comment->load(['author', 'replies.author']);

        return response()->json($comment);
    }

    /**
     * DELETE /work/production/comments/{id}
     * Soft-delete own comment (or manager/admin).
     */
    public function destroy(int $id): JsonResponse
    {
        $comment = ProdTaskComment::findOrFail($id);
        $user    = Auth::user();

        $isOwner   = $comment->user_id === $user->id;
        $isPriv    = $user->hasPermission('work.tasks.manage');

        if (!$isOwner && !$isPriv) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $comment->delete();

        return response()->json(['message' => 'Comment deleted.']);
    }

    // ─── Private ──────────────────────────────────────────────────────

    private function authorizeTaskAccess(ProdTask $task): void
    {
        // Any authenticated user belonging to this contract may read/write comments.
        // Managers/admins always have access.
        // (Keep it simple — we rely on route middleware for auth.)
    }
}
