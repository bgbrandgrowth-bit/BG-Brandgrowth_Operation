<?php

namespace App\Http\Controllers\Api\Studio;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\ProdTaskAttachment;
use App\Models\StudioAsset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StudioAssetController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        // All authenticated users may browse the asset library.
        abort_unless(Auth::check(), 401, 'Unauthenticated.');

        $query = $this->filteredQuery($request);

        $statsRows = (clone $query)->get();

        $stats = [
            'total_assets' => $statsRows->count(),
            'total_size' => (int) $statsRows->sum('size'),
            'images' => $statsRows->where('asset_type', 'image')->count(),
            'videos' => $statsRows->where('asset_type', 'video')->count(),
            'documents' => $statsRows->where('asset_type', 'document')->count(),
            'templates' => $statsRows->where('asset_type', 'template')->count(),
        ];

        $assets = $query
            ->latest()
            ->paginate($request->integer('per_page', 24));

        $assets->setCollection($assets->getCollection()->map(fn ($asset) => $this->formatAsset($asset)));

        return response()->json([
            'stats' => $stats,
            'assets' => $assets->items(),
            'meta' => [
                'current_page' => $assets->currentPage(),
                'last_page' => $assets->lastPage(),
                'per_page' => $assets->perPage(),
                'total' => $assets->total(),
            ],
        ]);
    }

    public function bulk(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess('manage');

        $validated = $request->validate([
            'action' => ['required', 'in:delete,update_category'],
            'ids' => 'required|array|min:1',
            'ids.*' => 'integer|exists:studio_assets,id',
            'category' => 'nullable|string|max:120',
        ]);

        $assets = StudioAsset::query()->whereIn('id', $validated['ids'])->get();
        $affected = 0;

        if ($validated['action'] === 'delete') {
            foreach ($assets as $asset) {
                $before = $asset->toArray();
                $asset->delete();
                ActivityLog::record('deleted', $asset, $before);
                $affected++;
            }

            return response()->json([
                'message' => 'Selected assets archived successfully.',
                'affected' => $affected,
            ]);
        }

        foreach ($assets as $asset) {
            $before = $asset->toArray();
            $asset->update(['category' => $validated['category'] ?? null]);
            ActivityLog::record('updated', $asset, $before, $asset->toArray());
            $affected++;
        }

        return response()->json([
            'message' => 'Selected assets updated successfully.',
            'affected' => $affected,
        ]);
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $this->authorizeStudioAccess();

        $filename = 'studio-assets-' . now()->format('Ymd-His') . '.csv';
        $rows = $this->filteredQuery($request)->latest()->limit(5000)->get();

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ID', 'Name', 'Type', 'Category', 'Size', 'Client', 'Uploader', 'Downloads', 'Created At']);

            foreach ($rows as $asset) {
                fputcsv($out, [
                    $asset->id,
                    $asset->name,
                    $asset->asset_type,
                    $asset->category,
                    (int) $asset->size,
                    $asset->client?->company_name,
                    $asset->uploader?->name,
                    (int) $asset->used_count,
                    $asset->created_at?->toDateTimeString(),
                ]);
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv']);
    }

    public function upload(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess('create');

        $validated = $request->validate([
            'file' => 'required|file|max:51200',
            'asset_type' => 'nullable|in:image,video,document,template,other',
            'category' => 'nullable|string|max:120',
            'tags' => 'nullable|array',
            'tags.*' => 'string|max:50',
            'crm_client_id' => 'nullable|exists:crm_clients,id',
            'is_source_script' => 'nullable|boolean',
            'prod_attachment_id' => 'nullable|exists:prod_task_attachments,id',
        ]);

        $file = $request->file('file');
        $original = $file->getClientOriginalName();
        $safe = Str::slug(pathinfo($original, PATHINFO_FILENAME));
        $ext = $file->getClientOriginalExtension();
        $filename = $safe . '-' . Str::lower(Str::random(8)) . ($ext ? ".{$ext}" : '');
        $path = $file->storeAs('studio_assets', $filename, 'public');

        $assetType = $validated['asset_type'] ?? $this->detectAssetType($file->getMimeType() ?? '');

        $asset = StudioAsset::create([
            'name' => $original,
            'asset_type' => $assetType,
            'category' => $validated['category'] ?? null,
            'path' => $path,
            'mime_type' => $file->getMimeType(),
            'size' => $file->getSize(),
            'tags' => $validated['tags'] ?? [],
            'crm_client_id' => $validated['crm_client_id'] ?? null,
            'uploaded_by' => Auth::id(),
            'is_source_script' => (bool) ($validated['is_source_script'] ?? false),
            'prod_attachment_id' => $validated['prod_attachment_id'] ?? null,
        ]);

        $asset->load(['client:id,company_name,contact_name', 'uploader:id,name,avatar']);

        ActivityLog::record('created', $asset, [], $asset->toArray());

        return response()->json([
            'message' => 'Asset uploaded successfully.',
            'data' => $this->formatAsset($asset),
        ], 201);
    }

    public function update(Request $request, StudioAsset $studioAsset): JsonResponse
    {
        $this->authorizeStudioAccess('manage');

        if ($studioAsset->is_source_script) {
            return response()->json(['message' => 'This asset is auto-generated from a script and cannot be edited.'], 403);
        }

        $before = $studioAsset->toArray();

        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'asset_type' => 'sometimes|in:image,video,document,template,other',
            'category' => 'nullable|string|max:120',
            'tags' => 'nullable|array',
            'tags.*' => 'string|max:50',
            'crm_client_id' => 'nullable|exists:crm_clients,id',
        ]);

        $studioAsset->update($validated);
        $studioAsset->load(['client:id,company_name,contact_name', 'uploader:id,name,avatar']);

        ActivityLog::record('updated', $studioAsset, $before, $studioAsset->toArray());

        return response()->json([
            'message' => 'Asset updated successfully.',
            'data' => $this->formatAsset($studioAsset),
        ]);
    }

    public function destroy(StudioAsset $studioAsset): JsonResponse
    {
        $this->authorizeStudioAccess('delete');

        $before = $studioAsset->toArray();
        $studioAsset->delete();

        ActivityLog::record('deleted', $studioAsset, $before);

        return response()->json(['message' => 'Asset archived successfully.']);
    }

    public function download(StudioAsset $studioAsset): StreamedResponse|JsonResponse
    {
        // All authenticated users may download assets.
        abort_unless(Auth::check(), 401, 'Unauthenticated.');

        if (! Storage::disk('public')->exists($studioAsset->path)) {
            return response()->json(['message' => 'File not found.'], 404);
        }

        $studioAsset->increment('used_count');
        $studioAsset->update(['last_used_at' => now()]);

        return Storage::disk('public')->download($studioAsset->path, $studioAsset->name);
    }

    private function detectAssetType(string $mime): string
    {
        if (str_starts_with($mime, 'image/')) {
            return 'image';
        }
        if (str_starts_with($mime, 'video/')) {
            return 'video';
        }
        if (str_contains($mime, 'pdf') || str_contains($mime, 'word') || str_contains($mime, 'text')) {
            return 'document';
        }

        return 'other';
    }

    private function formatAsset(StudioAsset $asset): array
    {
        return [
            'id' => $asset->id,
            'name' => $asset->name,
            'asset_type' => $asset->asset_type,
            'category' => $asset->category,
            'mime_type' => $asset->mime_type,
            'size' => (int) $asset->size,
            'tags' => $asset->tags ?? [],
            'crm_client_id' => $asset->crm_client_id,
            'client_name' => $asset->client?->company_name,
            'uploaded_by' => $asset->uploaded_by,
            'uploader' => $asset->uploader ? [
                'id' => $asset->uploader->id,
                'name' => $asset->uploader->name,
                'avatar' => $asset->uploader->avatar,
            ] : null,
            'used_count' => $asset->used_count,
            'last_used_at' => $asset->last_used_at?->toISOString(),
            'url' => Storage::disk('public')->url($asset->path),
            'is_source_script' => (bool) $asset->is_source_script,
            'prod_attachment_id' => $asset->prod_attachment_id,
            'content' => $asset->mime_type === 'text/plain'
                ? ($asset->relationLoaded('prodAttachment')
                    ? $asset->prodAttachment?->content
                    : ProdTaskAttachment::find($asset->prod_attachment_id)?->content)
                : null,
            'created_at' => $asset->created_at?->toISOString(),
            'updated_at' => $asset->updated_at?->toISOString(),
        ];
    }

    private function filteredQuery(Request $request)
    {
        return StudioAsset::query()
            ->with(['client:id,company_name,contact_name', 'uploader:id,name,avatar', 'prodAttachment:id,content'])
            ->when($request->filled('search'), function ($builder) use ($request) {
                $search = $request->string('search')->toString();
                $builder->where(function ($sub) use ($search) {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('category', 'like', "%{$search}%");
                });
            })
            ->when($request->filled('asset_type') && $request->asset_type !== 'all', fn ($builder) => $builder->where('asset_type', $request->asset_type))
            ->when($request->filled('category') && $request->category !== 'all', fn ($builder) => $builder->where('category', $request->category))
            ->when($request->filled('crm_client_id'), fn ($builder) => $builder->where('crm_client_id', $request->integer('crm_client_id')))
            ->when($request->filled('from_date'), fn ($builder) => $builder->whereDate('created_at', '>=', $request->string('from_date')->toString()))
            ->when($request->filled('to_date'), fn ($builder) => $builder->whereDate('created_at', '<=', $request->string('to_date')->toString()));
    }

    private function authorizeStudioAccess(string $action = 'view'): void
    {
        $user = Auth::user();

        if (! $user) {
            abort(401, 'Unauthenticated.');
        }

        $allowed = match ($action) {
            'create' => ['studio.create', 'studio.manage'],
            'manage' => ['studio.manage'],
            'publish' => ['studio.publish', 'studio.manage'],
            'delete' => ['studio.delete', 'studio.manage'],
            default => ['studio.view', 'studio.manage', 'studio.create', 'studio.publish'],
        };

        $authorized = false;
        foreach ($allowed as $permission) {
            if ($user->hasPermission($permission)) {
                $authorized = true;
                break;
            }
        }

        abort_unless($authorized, 403, 'Unauthorized.');
    }
}
