<?php

namespace App\Http\Controllers\Api\Studio;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\CrmClient;
use App\Models\ProdDeliverable;
use App\Models\StudioContentItem;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StudioCalendarController extends Controller
{
    public function clients(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess();

        $search = $request->string('search')->toString();

        $rows = CrmClient::query()
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('company_name', 'like', "%{$search}%")
                        ->orWhere('contact_name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->orderBy('company_name')
            ->limit(200)
            ->get(['id', 'company_name', 'contact_name', 'email'])
            ->values();

        return response()->json($rows);
    }

    public function assignees(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess();

        $search = $request->string('search')->toString();

        $rows = User::query()
            ->where('is_active', true)
            ->whereDoesntHave('roles', fn ($q) => $q->where('slug', 'client'))
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('position', 'like', "%{$search}%")
                        ->orWhere('department', 'like', "%{$search}%");
                });
            })
            ->orderBy('name')
            ->limit(200)
            ->get(['id', 'name', 'avatar', 'position', 'department'])
            ->values();

        return response()->json($rows);
    }

    public function deliverables(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess();

        $search = $request->string('search')->toString();

        $rows = ProdDeliverable::query()
            ->with(['contract.client:id,company_name'])
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('type', 'like', "%{$search}%");
                });
            })
            ->latest('id')
            ->limit(200)
            ->get(['id', 'crm_contract_id', 'name', 'type', 'status'])
            ->map(function ($row) {
                return [
                    'id' => $row->id,
                    'name' => $row->name,
                    'type' => $row->type,
                    'status' => $row->status,
                    'client_name' => $row->contract?->client?->company_name,
                ];
            })
            ->values();

        return response()->json($rows);
    }

    public function index(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess();

        $query = $this->filteredQuery($request);

        $statsRows = (clone $query)->get();
        $stats = [
            'total' => $statsRows->count(),
            'draft' => $statsRows->where('status', 'draft')->count(),
            'in_review' => $statsRows->where('status', 'in_review')->count(),
            'approved' => $statsRows->where('status', 'approved')->count(),
            'scheduled' => $statsRows->where('status', 'scheduled')->count(),
            'published' => $statsRows->where('status', 'published')->count(),
            'failed' => $statsRows->where('status', 'failed')->count(),
        ];

        $items = $query
            ->orderByRaw("FIELD(status,'scheduled','approved','in_review','draft','published','failed','cancelled')")
            ->orderBy('scheduled_at')
            ->paginate($request->integer('per_page', 20));

        $items->setCollection($items->getCollection()->map(fn ($item) => $this->formatItem($item)));

        return response()->json([
            'stats' => $stats,
            'items' => $items->items(),
            'meta' => [
                'current_page' => $items->currentPage(),
                'last_page' => $items->lastPage(),
                'per_page' => $items->perPage(),
                'total' => $items->total(),
            ],
        ]);
    }

    public function bulk(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess('manage');

        $validated = $request->validate([
            'action' => ['required', Rule::in(['update_status', 'delete'])],
            'ids' => 'required|array|min:1',
            'ids.*' => 'integer|exists:studio_content_items,id',
            'status' => ['nullable', Rule::in(['draft', 'in_review', 'approved', 'scheduled', 'published', 'failed', 'cancelled'])],
        ]);

        $items = StudioContentItem::query()->whereIn('id', $validated['ids'])->get();
        $affected = 0;

        if ($validated['action'] === 'delete') {
            foreach ($items as $item) {
                $before = $item->toArray();
                $item->delete();
                ActivityLog::record('deleted', $item, $before);
                $affected++;
            }

            return response()->json([
                'message' => 'Selected content archived successfully.',
                'affected' => $affected,
            ]);
        }

        abort_unless(!empty($validated['status']), 422, 'Status is required for update_status action.');

        foreach ($items as $item) {
            $before = $item->toArray();
            $patch = ['status' => $validated['status']];

            if ($validated['status'] === 'published') {
                $patch['published_at'] = now();
                $patch['error_message'] = null;
            }

            $item->update($patch);
            ActivityLog::record('updated', $item, $before, $item->toArray());
            $affected++;
        }

        return response()->json([
            'message' => 'Selected content updated successfully.',
            'affected' => $affected,
        ]);
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $this->authorizeStudioAccess();

        $filename = 'studio-calendar-' . now()->format('Ymd-His') . '.csv';
        $rows = $this->filteredQuery($request)->orderBy('scheduled_at')->limit(5000)->get();

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ID', 'Title', 'Platform', 'Content Type', 'Status', 'Client', 'Assignee', 'Scheduled At', 'Published At', 'External URL']);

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
                ]);
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv']);
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess('create');

        $validated = $request->validate($this->rules());
        $validated['created_by'] = Auth::id();

        $item = StudioContentItem::create($validated);
        $item->load(['client:id,company_name,contact_name', 'assignee:id,name,avatar,position', 'creator:id,name', 'deliverable:id,name,type,status']);

        ActivityLog::record('created', $item, [], $item->toArray());

        return response()->json([
            'message' => 'Studio content scheduled successfully.',
            'data' => $this->formatItem($item),
        ], 201);
    }

    public function update(Request $request, StudioContentItem $studioContentItem): JsonResponse
    {
        $this->authorizeStudioAccess('manage');

        $before = $studioContentItem->toArray();
        $validated = $request->validate($this->rules(true));
        $studioContentItem->update($validated);
        $studioContentItem->load(['client:id,company_name,contact_name', 'assignee:id,name,avatar,position', 'creator:id,name', 'deliverable:id,name,type,status']);

        ActivityLog::record('updated', $studioContentItem, $before, $studioContentItem->toArray());

        return response()->json([
            'message' => 'Studio content updated successfully.',
            'data' => $this->formatItem($studioContentItem),
        ]);
    }

    public function destroy(StudioContentItem $studioContentItem): JsonResponse
    {
        $this->authorizeStudioAccess('delete');

        $before = $studioContentItem->toArray();
        $studioContentItem->delete();

        ActivityLog::record('deleted', $studioContentItem, $before);

        return response()->json(['message' => 'Studio content archived successfully.']);
    }

    private function rules(bool $isUpdate = false): array
    {
        $required = $isUpdate ? 'sometimes' : 'required';

        return [
            'title' => [$required, 'string', 'max:255'],
            'caption' => 'nullable|string|max:5000',
            'content_type' => [$isUpdate ? 'sometimes' : 'nullable', Rule::in(['post', 'image', 'video', 'story', 'carousel'])],
            'platform' => [$isUpdate ? 'sometimes' : 'nullable', Rule::in(['Instagram', 'Facebook', 'Twitter', 'LinkedIn', 'YouTube', 'Website', 'TikTok'])],
            'status' => [$isUpdate ? 'sometimes' : 'nullable', Rule::in(['draft', 'in_review', 'approved', 'scheduled', 'published', 'failed', 'cancelled'])],
            'crm_client_id' => 'nullable|exists:crm_clients,id',
            'prod_deliverable_id' => 'nullable|exists:prod_deliverables,id',
            'assigned_to' => 'nullable|exists:users,id',
            'scheduled_at' => 'nullable|date',
            'published_at' => 'nullable|date',
            'external_post_id' => 'nullable|string|max:255',
            'external_url' => 'nullable|url|max:500',
            'error_message' => 'nullable|string|max:5000',
            'payload' => 'nullable|array',
        ];
    }

    private function formatItem(StudioContentItem $item): array
    {
        return [
            'id' => $item->id,
            'title' => $item->title,
            'caption' => $item->caption,
            'content_type' => $item->content_type,
            'platform' => $item->platform,
            'status' => $item->status,
            'crm_client_id' => $item->crm_client_id,
            'client_name' => $item->client?->company_name,
            'prod_deliverable_id' => $item->prod_deliverable_id,
            'deliverable_name' => $item->deliverable?->name,
            'assigned_to' => $item->assigned_to,
            'assignee' => $item->assignee ? [
                'id' => $item->assignee->id,
                'name' => $item->assignee->name,
                'avatar' => $item->assignee->avatar,
                'position' => $item->assignee->position,
            ] : null,
            'scheduled_at' => $item->scheduled_at?->toISOString(),
            'published_at' => $item->published_at?->toISOString(),
            'external_post_id' => $item->external_post_id,
            'external_url' => $item->external_url,
            'error_message' => $item->error_message,
            'payload' => $item->payload ?? [],
            'created_at' => $item->created_at?->toISOString(),
            'updated_at' => $item->updated_at?->toISOString(),
        ];
    }

    private function filteredQuery(Request $request)
    {
        return StudioContentItem::query()
            ->with([
                'client:id,company_name,contact_name',
                'assignee:id,name,avatar,position',
                'creator:id,name',
                'deliverable:id,name,type,status',
            ])
            ->when($request->filled('search'), function ($builder) use ($request) {
                $search = $request->string('search')->toString();
                $builder->where(function ($sub) use ($search) {
                    $sub->where('title', 'like', "%{$search}%")
                        ->orWhere('caption', 'like', "%{$search}%");
                });
            })
            ->when($request->filled('status') && $request->status !== 'all', fn ($builder) => $builder->where('status', $request->status))
            ->when($request->filled('platform') && $request->platform !== 'all', fn ($builder) => $builder->where('platform', $request->platform))
            ->when($request->filled('content_type') && $request->content_type !== 'all', fn ($builder) => $builder->where('content_type', $request->content_type))
            ->when($request->filled('crm_client_id'), fn ($builder) => $builder->where('crm_client_id', $request->integer('crm_client_id')))
            ->when($request->filled('from_date'), fn ($builder) => $builder->whereDate('scheduled_at', '>=', $request->string('from_date')->toString()))
            ->when($request->filled('to_date'), fn ($builder) => $builder->whereDate('scheduled_at', '<=', $request->string('to_date')->toString()));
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
