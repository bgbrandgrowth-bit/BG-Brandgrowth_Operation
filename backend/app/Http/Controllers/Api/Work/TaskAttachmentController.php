<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\ProdDeliverable;
use App\Models\ProdTask;
use App\Models\ProdTaskAttachment;
use App\Models\StudioAsset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class TaskAttachmentController extends Controller
{
    private const ALLOWED_MIMES = [
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'text/plain',
        'application/zip',
        'application/x-zip-compressed',
    ];

    private const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

    /**
     * GET /work/production/deliverables/{deliverableId}/attachments
     */
    public function forDeliverable(int $deliverableId): JsonResponse
    {
        ProdDeliverable::findOrFail($deliverableId);

        $attachments = ProdTaskAttachment::where('prod_deliverable_id', $deliverableId)
            ->with('uploader')
            ->latest()
            ->get()
            ->map(fn($a) => $this->formatAttachment($a));

        return response()->json($attachments);
    }

    /**
     * GET /work/production/tasks/{taskId}/attachments
     */
    public function forTask(int $taskId): JsonResponse
    {
        ProdTask::findOrFail($taskId);

        $attachments = ProdTaskAttachment::where('prod_task_id', $taskId)
            ->with('uploader')
            ->latest()
            ->get()
            ->map(fn($a) => $this->formatAttachment($a));

        return response()->json($attachments);
    }

    /**
     * POST /work/production/deliverables/{deliverableId}/attachments
     */
    public function uploadForDeliverable(Request $request, int $deliverableId): JsonResponse
    {
        ProdDeliverable::findOrFail($deliverableId);
        return $this->handleUpload($request, deliverableId: $deliverableId);
    }

    /**
     * POST /work/production/tasks/{taskId}/attachments
     */
    public function uploadForTask(Request $request, int $taskId): JsonResponse
    {
        ProdTask::findOrFail($taskId);
        return $this->handleUpload($request, taskId: $taskId);
    }

    /**
     * DELETE /work/production/attachments/{id}
     */
    public function destroy(int $id): JsonResponse
    {
        $attachment = ProdTaskAttachment::findOrFail($id);
        $user       = Auth::user();

        if ($attachment->user_id !== $user->id && !$user->hasPermission('work.tasks.manage')) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        Storage::disk('public')->delete($attachment->path);
        $attachment->delete();

        return response()->json(['message' => 'Attachment deleted.']);
    }

    /**
     * GET /work/production/attachments/{id}/download
     */
    public function download(int $id): \Symfony\Component\HttpFoundation\StreamedResponse|JsonResponse
    {
        $attachment = ProdTaskAttachment::findOrFail($id);

        if (!Storage::disk('public')->exists($attachment->path)) {
            return response()->json(['message' => 'File not found.'], 404);
        }

        return Storage::disk('public')->download($attachment->path, $attachment->filename);
    }

    // ─── Helpers ──────────────────────────────────────────────────────

    private function handleUpload(
        Request $request,
        ?int    $deliverableId = null,
        ?int    $taskId        = null
    ): JsonResponse {
        $request->validate([
            'file' => [
                'required',
                'file',
                'max:20480', // 20 MB in kilobytes for Laravel validator
                function ($attribute, $value, $fail) {
                    if (!in_array($value->getMimeType(), self::ALLOWED_MIMES)) {
                        $fail('File type not allowed.');
                    }
                    if ($value->getSize() > self::MAX_FILE_SIZE) {
                        $fail('File exceeds maximum size of 20 MB.');
                    }
                },
            ],
        ]);

        $file     = $request->file('file');
        $original = $file->getClientOriginalName();
        // Sanitize filename: strip path traversal, use safe characters only
        $safe     = Str::slug(pathinfo($original, PATHINFO_FILENAME)) . '.' . $file->getClientOriginalExtension();
        $folder   = $deliverableId
            ? "prod_attachments/deliverables/{$deliverableId}"
            : "prod_attachments/tasks/{$taskId}";

        $path = $file->storeAs($folder, $safe, 'public');

        // For text/plain files (scripts, notes), store the full content in the DB
        // so the frontend can read it without a separate file fetch.
        $textContent = null;
        if ($file->getMimeType() === 'text/plain') {
            $textContent = $file->get();
        }

        $attachment = ProdTaskAttachment::create([
            'user_id'             => Auth::id(),
            'prod_deliverable_id' => $deliverableId,
            'prod_task_id'        => $taskId,
            'filename'            => $original,
            'path'                => $path,
            'mime_type'           => $file->getMimeType(),
            'size'                => $file->getSize(),
            'content'             => $textContent,
        ]);

        $attachment->load('uploader');

        // For text/plain deliverable attachments: auto-mirror into Studio Assets (script library).
        // Done server-side so it's guaranteed — no second frontend call needed.
        if ($deliverableId && $file->getMimeType() === 'text/plain') {
            try {
                $studioFilename = Str::slug(pathinfo($original, PATHINFO_FILENAME))
                    . '-' . Str::lower(Str::random(6)) . '.txt';
                $studioPath = $file->storeAs('studio_assets', $studioFilename, 'public');

                $deliverable = ProdDeliverable::with(['contract.client'])->find($deliverableId);
                $clientId = $deliverable?->contract?->crm_client_id ?? null;
                $tags = array_filter([
                    'script',
                    $deliverable?->name ? Str::slug($deliverable->name) : null,
                    $deliverable?->contract?->client?->company_name
                        ? Str::slug($deliverable->contract->client->company_name)
                        : null,
                ]);

                StudioAsset::create([
                    'name'               => $original,
                    'asset_type'         => 'document',
                    'category'           => 'Script',
                    'path'               => $studioPath,
                    'mime_type'          => 'text/plain',
                    'size'               => $file->getSize(),
                    'tags'               => array_values($tags),
                    'crm_client_id'      => $clientId,
                    'uploaded_by'        => Auth::id(),
                    'is_source_script'   => true,
                    'prod_attachment_id' => $attachment->id,
                ]);
            } catch (\Throwable) {
                // Non-critical — attachment was already saved; studio mirror is best-effort
            }
        }

        // Log it
        if ($deliverableId) {
            $model = ProdDeliverable::find($deliverableId);
        } else {
            $model = ProdTask::find($taskId);
        }
        if ($model) {
            ActivityLog::record('attachment_uploaded', $model, [], ['filename' => $original]);
        }

        return response()->json($this->formatAttachment($attachment), 201);
    }

    private function formatAttachment(ProdTaskAttachment $a): array
    {
        return [
            'id'         => $a->id,
            'filename'   => $a->filename,
            'mime_type'  => $a->mime_type,
            'size'       => $a->size,
            'url'        => Storage::disk('public')->url($a->path),
            'content'    => $a->content,          // null for non-text files
            'is_client_note' => (bool) $a->is_client_note,
            'uploader'   => $a->uploader,
            'created_at' => $a->created_at?->toISOString(),
        ];
    }
}
