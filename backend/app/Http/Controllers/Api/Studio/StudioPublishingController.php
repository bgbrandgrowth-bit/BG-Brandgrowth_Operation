<?php

namespace App\Http\Controllers\Api\Studio;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\StudioContentItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StudioPublishingController extends Controller
{
    public function logs(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess();

        $query = $this->filteredQuery($request);

        $rows = $query->latest('published_at')->paginate($request->integer('per_page', 20));
        $rows->setCollection($rows->getCollection()->map(fn ($item) => $this->formatItem($item)));

        return response()->json([
            'logs' => $rows->items(),
            'meta' => [
                'current_page' => $rows->currentPage(),
                'last_page' => $rows->lastPage(),
                'per_page' => $rows->perPage(),
                'total' => $rows->total(),
            ],
        ]);
    }

    public function bulk(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess('publish');

        $validated = $request->validate([
            'action' => 'required|in:publish,retry',
            'ids' => 'required|array|min:1',
            'ids.*' => 'integer|exists:studio_content_items,id',
        ]);

        $rows = StudioContentItem::query()->whereIn('id', $validated['ids'])->get();
        $affected = 0;

        foreach ($rows as $row) {
            $before = $row->toArray();

            if ($validated['action'] === 'publish') {
                $row->update([
                    'status' => 'published',
                    'published_at' => now(),
                    'error_message' => null,
                ]);
            } else {
                $row->update([
                    'status' => 'scheduled',
                    'published_at' => null,
                    'error_message' => null,
                ]);
            }

            ActivityLog::record('updated', $row, $before, $row->toArray());
            $affected++;
        }

        return response()->json([
            'message' => 'Bulk publishing action completed.',
            'affected' => $affected,
        ]);
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $this->authorizeStudioAccess();

        $filename = 'studio-publishing-' . now()->format('Ymd-His') . '.csv';
        $rows = $this->filteredQuery($request)->latest('published_at')->limit(5000)->get();

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ID', 'Title', 'Platform', 'Type', 'Status', 'Client', 'Assignee', 'Scheduled At', 'Published At', 'External URL', 'Error']);
            foreach ($rows as $item) {
                fputcsv($out, [
                    $item->id,
                    $item->title,
                    $item->platform,
                    $item->content_type,
                    $item->status,
                    $item->client?->company_name,
                    $item->assignee?->name,
                    $item->scheduled_at?->toDateTimeString(),
                    $item->published_at?->toDateTimeString(),
                    $item->external_url,
                    $item->error_message,
                ]);
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv']);
    }

    public function publish(StudioContentItem $studioContentItem): JsonResponse
    {
        $this->authorizeStudioAccess('publish');

        $before = $studioContentItem->toArray();

        $studioContentItem->update([
            'status' => 'published',
            'published_at' => now(),
            'error_message' => null,
        ]);

        ActivityLog::record('approved', $studioContentItem, $before, $studioContentItem->toArray());

        return response()->json([
            'message' => 'Content marked as published.',
            'data' => $this->formatItem($studioContentItem->fresh(['client:id,company_name,contact_name', 'assignee:id,name,avatar,position'])),
        ]);
    }

    public function retry(StudioContentItem $studioContentItem): JsonResponse
    {
        $this->authorizeStudioAccess('publish');

        $before = $studioContentItem->toArray();

        $studioContentItem->update([
            'status' => 'scheduled',
            'error_message' => null,
            'published_at' => null,
        ]);

        ActivityLog::record('updated', $studioContentItem, $before, $studioContentItem->toArray());

        return response()->json([
            'message' => 'Content moved back to scheduled queue.',
            'data' => $this->formatItem($studioContentItem->fresh(['client:id,company_name,contact_name', 'assignee:id,name,avatar,position'])),
        ]);
    }

    private function formatItem(StudioContentItem $item): array
    {
        return [
            'id' => $item->id,
            'title' => $item->title,
            'platform' => $item->platform,
            'content_type' => $item->content_type,
            'status' => $item->status,
            'client_name' => $item->client?->company_name,
            'assignee_name' => $item->assignee?->name,
            'scheduled_at' => $item->scheduled_at?->toISOString(),
            'published_at' => $item->published_at?->toISOString(),
            'external_post_id' => $item->external_post_id,
            'external_url' => $item->external_url,
            'error_message' => $item->error_message,
            'created_at' => $item->created_at?->toISOString(),
            'updated_at' => $item->updated_at?->toISOString(),
        ];
    }

    private function filteredQuery(Request $request)
    {
        return StudioContentItem::query()
            ->with(['client:id,company_name,contact_name', 'assignee:id,name,avatar,position'])
            ->when($request->filled('status') && $request->status !== 'all', fn ($builder) => $builder->where('status', $request->status))
            ->when($request->filled('platform') && $request->platform !== 'all', fn ($builder) => $builder->where('platform', $request->platform))
            ->when($request->filled('search'), function ($builder) use ($request) {
                $search = $request->string('search')->toString();
                $builder->where(function ($sub) use ($search) {
                    $sub->where('title', 'like', "%{$search}%")
                        ->orWhere('caption', 'like', "%{$search}%");
                });
            })
            ->when($request->filled('from_date'), function ($builder) use ($request) {
                $from = $request->string('from_date')->toString();
                $builder->whereDate('scheduled_at', '>=', $from);
            })
            ->when($request->filled('to_date'), function ($builder) use ($request) {
                $to = $request->string('to_date')->toString();
                $builder->whereDate('scheduled_at', '<=', $to);
            });
    }

    private function authorizeStudioAccess(string $action = 'view'): void
    {
        $user = Auth::user();

        if (! $user) {
            abort(401, 'Unauthenticated.');
        }

        $allowed = match ($action) {
            'publish' => ['studio.publish', 'studio.manage'],
            default => ['studio.view', 'studio.manage', 'studio.publish'],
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
