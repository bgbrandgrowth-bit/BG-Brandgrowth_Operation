<?php

namespace App\Http\Controllers\Api\Studio;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\CrmClient;
use App\Models\ProdDeliverable;
use App\Models\ProdRequestInbox;
use App\Models\VideoProduction;
use App\Models\VideoProductionCast;
use App\Models\VideoProductionChecklist;
use App\Models\VideoProductionLocation;
use App\Models\VideoProductionProp;
use App\Models\VideoProductionScene;
use App\Models\VideoProductionShot;
use App\Models\VideoScriptKnowledge;
use App\Services\Ai\VideoScriptAiService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class StudioProductionController extends Controller
{
    // ─── AI Settings / Generation ───────────────────────────────────────────

    public function aiSettings(VideoScriptAiService $aiService): JsonResponse
    {
        $this->authorizeStudioAccess();

        $user = Auth::user();
        $setting = $user ? $aiService->getUserSetting($user) : null;

        return response()->json([
            'provider'          => $setting?->provider,
            'model'             => $setting?->model,
            'fallback_provider' => $setting?->fallback_provider,
            'fallback_model'    => $setting?->fallback_model,
            'is_active'         => $setting?->is_active ?? true,
            'has_saved_key'     => !empty($setting?->api_key),
            'masked_api_key'    => $aiService->maskApiKey($setting?->api_key),
        ]);
    }

    public function saveAiSettings(Request $request, VideoScriptAiService $aiService): JsonResponse
    {
        $this->authorizeStudioAccess('create');

        $validated = $request->validate([
            'provider'          => ['required', Rule::in(['openai', 'gemini'])],
            'model'             => 'nullable|string|max:120',
            'api_key'           => 'nullable|string|max:500',
            'fallback_provider' => ['nullable', Rule::in(['openai', 'gemini'])],
            'fallback_model'    => 'nullable|string|max:120',
            'is_active'         => 'boolean',
        ]);

        $setting = $aiService->upsertUserSetting(Auth::user(), $validated);

        return response()->json([
            'message' => 'AI settings saved.',
            'data'    => [
                'provider'          => $setting->provider,
                'model'             => $setting->model,
                'fallback_provider' => $setting->fallback_provider,
                'fallback_model'    => $setting->fallback_model,
                'is_active'         => $setting->is_active,
                'has_saved_key'     => !empty($setting->api_key),
                'masked_api_key'    => $aiService->maskApiKey($setting->api_key),
            ],
        ]);
    }

    public function generateScript(Request $request, VideoScriptAiService $aiService): JsonResponse
    {
        $this->authorizeStudioAccess('create');

        $validated = $request->validate([
            'production_id'       => 'nullable|exists:video_productions,id',
            'title'               => 'nullable|string|max:255',
            'brief'               => 'required|string|max:12000',
            'audience'            => 'nullable|string|max:1000',
            'tone'                => 'nullable|string|max:500',
            'language'            => 'nullable|string|max:20',
            'duration_sec'        => 'nullable|integer|min:15|max:1800',
            'cta'                 => 'nullable|string|max:1000',
            'video_type'          => ['nullable', Rule::in(['promo', 'testimonial', 'explainer', 'event', 'documentary', 'music_video', 'other'])],
            'director'            => 'nullable|string|max:200',
            'format'              => 'nullable|string|max:100',
            'prod_deliverable_id' => 'nullable|exists:prod_deliverables,id',
            'prod_request_id'     => 'nullable|exists:prod_request_inbox,id',
            'provider'            => ['nullable', Rule::in(['openai', 'gemini'])],
            'model'               => 'nullable|string|max:120',
            'api_key'             => 'nullable|string|max:500',
            'use_personal_key'    => 'nullable|boolean',
            'save_personal_key'   => 'nullable|boolean',
            'persist'             => 'nullable|boolean',
        ]);

        if (!empty($validated['save_personal_key']) && !empty($validated['provider']) && !empty($validated['api_key'])) {
            $aiService->upsertUserSetting(Auth::user(), [
                'provider'  => $validated['provider'],
                'model'     => $validated['model'] ?? null,
                'api_key'   => $validated['api_key'],
                'is_active' => true,
            ]);
        }

        try {
            $generated = $aiService->generate($validated, Auth::user());
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        if (isset($validated['persist']) && !$validated['persist']) {
            return response()->json([
                'message' => 'AI script generated.',
                'data'    => $generated,
            ]);
        }

        $result = $this->persistGeneratedPayload($validated, $generated);

        return response()->json([
            'message' => 'AI script generated and saved.',
            'data'    => $this->formatDetail($result),
            'meta'    => $generated['_meta'] ?? null,
        ]);
    }

    public function scriptKnowledgeIndex(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess();

        $search = $request->string('search')->toString();
        $language = $request->string('language')->toString();

        $rows = VideoScriptKnowledge::query()
            ->where('user_id', Auth::id())
            ->when($search !== '', fn ($q) => $q->where('title', 'like', "%{$search}%"))
            ->when($language !== '', fn ($q) => $q->where('language', $language))
            ->latest('id')
            ->limit(200)
            ->get();

        return response()->json($rows->map(fn ($row) => [
            'id'          => $row->id,
            'title'       => $row->title,
            'language'    => $row->language,
            'description' => $row->description,
            'tags'        => $row->tags ?? [],
            'payload'     => $row->payload,
            'created_at'  => $row->created_at?->toISOString(),
            'updated_at'  => $row->updated_at?->toISOString(),
        ])->values());
    }

    public function scriptKnowledgeStore(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess('create');

        $validated = $request->validate([
            'title'       => 'required|string|max:255',
            'language'    => 'nullable|string|max:20',
            'description' => 'nullable|string|max:500',
            'tags'        => 'nullable|array',
            'tags.*'      => 'string|max:60',
            'payload'     => 'required|array',
        ]);

        $row = VideoScriptKnowledge::create([
            'user_id'     => Auth::id(),
            'title'       => $validated['title'],
            'language'    => $validated['language'] ?? 'km',
            'description' => $validated['description'] ?? null,
            'tags'        => $validated['tags'] ?? [],
            'payload'     => $validated['payload'],
        ]);

        return response()->json([
            'message' => 'Knowledge saved.',
            'data'    => $row,
        ], 201);
    }

    public function scriptKnowledgeDestroy(VideoScriptKnowledge $knowledge): JsonResponse
    {
        $this->authorizeStudioAccess('manage');

        abort_unless($knowledge->user_id === Auth::id(), 403, 'Unauthorized knowledge access.');
        $knowledge->delete();

        return response()->json(['message' => 'Knowledge deleted.']);
    }

    public function importFromKnowledge(Request $request, VideoScriptKnowledge $knowledge): JsonResponse
    {
        $this->authorizeStudioAccess('create');
        abort_unless($knowledge->user_id === Auth::id(), 403, 'Unauthorized knowledge access.');

        $validated = $request->validate([
            'production_id'       => 'nullable|exists:video_productions,id',
            'title'               => 'nullable|string|max:255',
            'video_type'          => ['nullable', Rule::in(['promo', 'testimonial', 'explainer', 'event', 'documentary', 'music_video', 'other'])],
            'director'            => 'nullable|string|max:200',
            'format'              => 'nullable|string|max:100',
            'prod_deliverable_id' => 'nullable|exists:prod_deliverables,id',
            'prod_request_id'     => 'nullable|exists:prod_request_inbox,id',
        ]);

        $payload = $knowledge->payload ?? [];
        $payload['_meta'] = [
            'provider' => 'knowledge',
            'model'    => 'library',
        ];

        $result = $this->persistGeneratedPayload($validated, $payload);

        return response()->json([
            'message' => 'Knowledge imported into production.',
            'data'    => $this->formatDetail($result),
            'meta'    => $payload['_meta'],
        ]);
    }

    // ─── Lookups ──────────────────────────────────────────────────────────────

    public function lookupDeliverables(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess();

        $search = $request->string('search')->toString();

        $rows = ProdDeliverable::query()
            ->with(['contract.client:id,company_name'])
            ->when($search !== '', fn ($q) => $q->where('name', 'like', "%{$search}%"))
            ->latest('id')
            ->limit(200)
            ->get(['id', 'crm_contract_id', 'name', 'type', 'status'])
            ->map(fn ($row) => [
                'id'          => $row->id,
                'name'        => $row->name,
                'type'        => $row->type,
                'status'      => $row->status,
                'client_name' => $row->contract?->client?->company_name,
            ])->values();

        return response()->json($rows);
    }

    public function lookupRequests(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess();

        $search = $request->string('search')->toString();

        $rows = ProdRequestInbox::query()
            ->with(['contract.client:id,company_name'])
            ->whereIn('status', ['approved', 'converted', 'new'])
            ->when($search !== '', fn ($q) => $q->where('title', 'like', "%{$search}%"))
            ->latest('id')
            ->limit(200)
            ->get(['id', 'crm_contract_id', 'title', 'status'])
            ->map(fn ($row) => [
                'id'          => $row->id,
                'title'       => $row->title,
                'status'      => $row->status,
                'client_name' => $row->contract?->client?->company_name,
            ])->values();

        return response()->json($rows);
    }

    // ─── Productions List ────────────────────────────────────────────────────

    public function index(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess();

        $query = VideoProduction::query()
            ->with(['client:id,company_name', 'deliverable:id,name,type,status', 'creator:id,name,avatar'])
            ->withCount(['scenes', 'cast', 'checklist', 'checklist as checklist_done_count' => fn ($q) => $q->where('is_done', true)]);

        if ($search = $request->string('search')->toString()) {
            $query->where(fn ($q) => $q->where('title', 'like', "%{$search}%")
                ->orWhereHas('client', fn ($c) => $c->where('company_name', 'like', "%{$search}%"))
                ->orWhere('director', 'like', "%{$search}%"));
        }

        if ($status = $request->string('status')->toString()) {
            if ($status !== 'all') {
                $query->where('status', $status);
            }
        }

        if ($clientId = $request->integer('crm_client_id')) {
            $query->where('crm_client_id', $clientId);
        }

        if ($videoType = $request->string('video_type')->toString()) {
            if ($videoType !== 'all') {
                $query->where('video_type', $videoType);
            }
        }

        $statsRows = (clone $query)->get();
        $stats = [
            'total'           => $statsRows->count(),
            'pre_production'  => $statsRows->where('status', 'pre_production')->count(),
            'production'      => $statsRows->where('status', 'production')->count(),
            'post_production' => $statsRows->where('status', 'post_production')->count(),
            'review'          => $statsRows->where('status', 'review')->count(),
            'delivered'       => $statsRows->where('status', 'delivered')->count(),
        ];

        $items = $query
            ->orderByRaw("FIELD(status,'production','post_production','review','pre_production','delivered','cancelled')")
            ->orderBy('shoot_date')
            ->paginate($request->integer('per_page', 20));

        $items->setCollection($items->getCollection()->map(fn ($p) => $this->formatSummary($p)));

        return response()->json([
            'stats' => $stats,
            'items' => $items->items(),
            'meta'  => [
                'current_page' => $items->currentPage(),
                'last_page'    => $items->lastPage(),
                'per_page'     => $items->perPage(),
                'total'        => $items->total(),
            ],
        ]);
    }

    // ─── Single Production (full detail) ─────────────────────────────────────

    public function show(VideoProduction $videoProduction): JsonResponse
    {
        $this->authorizeStudioAccess();

        $videoProduction->load([
            'client:id,company_name,contact_name,email',
            'contract:id,crm_client_id,title',
            'deliverable:id,name,type,status,due_date',
            'request:id,title,status,description',
            'creator:id,name,avatar',
            'scenes.shots',
            'scenes.props',
            'cast.user:id,name,avatar',
            'props.scene:id,scene_number,name',
            'locations',
            'checklist.assignee:id,name,avatar',
        ]);

        return response()->json($this->formatDetail($videoProduction));
    }

    // ─── Store ───────────────────────────────────────────────────────────────

    public function store(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess('create');

        $validated = $request->validate($this->mainRules());
        $validated['created_by'] = Auth::id();

        // Auto-resolve client from deliverable or contract
        if (!empty($validated['prod_deliverable_id'])) {
            $deliverable = ProdDeliverable::with('contract:id,crm_client_id')->find($validated['prod_deliverable_id']);
            if ($deliverable) {
                $validated['crm_contract_id'] = $validated['crm_contract_id'] ?? $deliverable->crm_contract_id;
                $validated['crm_client_id']   = $validated['crm_client_id']   ?? $deliverable->contract?->crm_client_id;
            }
        }

        $production = VideoProduction::create($validated);
        $production->load(['client:id,company_name', 'deliverable:id,name,type', 'creator:id,name,avatar']);
        $production->loadCount(['scenes', 'cast', 'checklist']);

        ActivityLog::record('created', $production, [], $production->toArray());

        return response()->json([
            'message' => 'Video production created successfully.',
            'data'    => $this->formatSummary($production),
        ], 201);
    }

    // ─── Update ──────────────────────────────────────────────────────────────

    public function update(Request $request, VideoProduction $videoProduction): JsonResponse
    {
        $this->authorizeStudioAccess('manage');

        $before    = $videoProduction->toArray();
        $validated = $request->validate($this->mainRules(true));
        $videoProduction->update($validated);
        $videoProduction->load(['client:id,company_name', 'deliverable:id,name,type', 'creator:id,name,avatar']);
        $videoProduction->loadCount(['scenes', 'cast', 'checklist', 'checklist as checklist_done_count' => fn ($q) => $q->where('is_done', true)]);

        ActivityLog::record('updated', $videoProduction, $before, $videoProduction->toArray());

        return response()->json([
            'message' => 'Production updated successfully.',
            'data'    => $this->formatSummary($videoProduction),
        ]);
    }

    public function destroy(VideoProduction $videoProduction): JsonResponse
    {
        $this->authorizeStudioAccess('delete');

        $before = $videoProduction->toArray();
        $videoProduction->delete();
        ActivityLog::record('deleted', $videoProduction, $before);

        return response()->json(['message' => 'Production archived successfully.']);
    }

    // ─── Scenes ──────────────────────────────────────────────────────────────

    public function storeScene(Request $request, VideoProduction $videoProduction): JsonResponse
    {
        $this->authorizeStudioAccess('manage');

        $validated = $request->validate([
            'scene_number'      => 'nullable|integer|min:1',
            'name'              => 'nullable|string|max:200',
            'description'       => 'nullable|string|max:5000',
            'script_text'       => 'nullable|string',
            'location_name'     => 'nullable|string|max:200',
            'time_of_day'       => ['nullable', Rule::in(['dawn', 'morning', 'afternoon', 'evening', 'night'])],
            'interior_exterior' => ['nullable', Rule::in(['INT', 'EXT', 'INT/EXT'])],
            'duration_min'      => 'nullable|integer|min:1',
            'sort_order'        => 'nullable|integer|min:0',
        ]);

        $validated['video_production_id'] = $videoProduction->id;

        // Auto-assign scene number if not provided
        if (empty($validated['scene_number'])) {
            $validated['scene_number'] = $videoProduction->scenes()->max('scene_number') + 1;
        }

        $scene = VideoProductionScene::create($validated);

        return response()->json([
            'message' => 'Scene added.',
            'data'    => $this->formatScene($scene),
        ], 201);
    }

    public function updateScene(Request $request, VideoProduction $videoProduction, VideoProductionScene $scene): JsonResponse
    {
        $this->authorizeStudioAccess('manage');
        abort_unless($scene->video_production_id === $videoProduction->id, 404);

        $validated = $request->validate([
            'scene_number'      => 'sometimes|integer|min:1',
            'name'              => 'nullable|string|max:200',
            'description'       => 'nullable|string|max:5000',
            'script_text'       => 'nullable|string',
            'location_name'     => 'nullable|string|max:200',
            'time_of_day'       => ['nullable', Rule::in(['dawn', 'morning', 'afternoon', 'evening', 'night'])],
            'interior_exterior' => ['nullable', Rule::in(['INT', 'EXT', 'INT/EXT'])],
            'duration_min'      => 'nullable|integer|min:1',
            'sort_order'        => 'nullable|integer|min:0',
        ]);

        $scene->update($validated);

        return response()->json(['message' => 'Scene updated.', 'data' => $this->formatScene($scene->fresh())]);
    }

    public function destroyScene(VideoProduction $videoProduction, VideoProductionScene $scene): JsonResponse
    {
        $this->authorizeStudioAccess('manage');
        abort_unless($scene->video_production_id === $videoProduction->id, 404);

        $scene->delete();

        return response()->json(['message' => 'Scene deleted.']);
    }

    // ─── Shots ───────────────────────────────────────────────────────────────

    public function storeShot(Request $request, VideoProduction $videoProduction, VideoProductionScene $scene): JsonResponse
    {
        $this->authorizeStudioAccess('manage');
        abort_unless($scene->video_production_id === $videoProduction->id, 404);

        $validated = $request->validate([
            'shot_number'     => 'nullable|integer|min:1',
            'shot_type'       => ['nullable', Rule::in(['wide', 'medium', 'close_up', 'extreme_close_up', 'aerial', 'POV', 'over_shoulder', 'cutaway', 'other'])],
            'camera_angle'    => ['nullable', Rule::in(['eye_level', 'high_angle', 'low_angle', 'dutch_angle', 'birds_eye', 'worms_eye'])],
            'camera_movement' => ['nullable', Rule::in(['static', 'pan', 'tilt', 'zoom', 'dolly', 'tracking', 'handheld', 'crane', 'steadicam'])],
            'duration_sec'    => 'nullable|integer|min:1',
            'description'     => 'nullable|string|max:2000',
            'notes'           => 'nullable|string|max:2000',
            'sort_order'      => 'nullable|integer|min:0',
        ]);

        $validated['scene_id']             = $scene->id;
        $validated['video_production_id']  = $videoProduction->id;

        if (empty($validated['shot_number'])) {
            $validated['shot_number'] = $scene->shots()->max('shot_number') + 1;
        }

        $shot = VideoProductionShot::create($validated);

        return response()->json(['message' => 'Shot added.', 'data' => $shot->toArray()], 201);
    }

    public function updateShot(Request $request, VideoProduction $videoProduction, VideoProductionScene $scene, VideoProductionShot $shot): JsonResponse
    {
        $this->authorizeStudioAccess('manage');
        abort_unless($scene->video_production_id === $videoProduction->id && $shot->scene_id === $scene->id, 404);

        $validated = $request->validate([
            'shot_number'     => 'sometimes|integer|min:1',
            'shot_type'       => ['nullable', Rule::in(['wide', 'medium', 'close_up', 'extreme_close_up', 'aerial', 'POV', 'over_shoulder', 'cutaway', 'other'])],
            'camera_angle'    => ['nullable', Rule::in(['eye_level', 'high_angle', 'low_angle', 'dutch_angle', 'birds_eye', 'worms_eye'])],
            'camera_movement' => ['nullable', Rule::in(['static', 'pan', 'tilt', 'zoom', 'dolly', 'tracking', 'handheld', 'crane', 'steadicam'])],
            'duration_sec'    => 'nullable|integer|min:1',
            'description'     => 'nullable|string|max:2000',
            'notes'           => 'nullable|string|max:2000',
            'sort_order'      => 'nullable|integer|min:0',
        ]);

        $shot->update($validated);

        return response()->json(['message' => 'Shot updated.', 'data' => $shot->toArray()]);
    }

    public function destroyShot(VideoProduction $videoProduction, VideoProductionScene $scene, VideoProductionShot $shot): JsonResponse
    {
        $this->authorizeStudioAccess('manage');
        abort_unless($scene->video_production_id === $videoProduction->id && $shot->scene_id === $scene->id, 404);

        $shot->delete();

        return response()->json(['message' => 'Shot deleted.']);
    }

    // ─── Cast ─────────────────────────────────────────────────────────────────

    public function storeCast(Request $request, VideoProduction $videoProduction): JsonResponse
    {
        $this->authorizeStudioAccess('manage');

        $validated = $request->validate([
            'name'           => 'required|string|max:200',
            'character_name' => 'nullable|string|max:200',
            'role'           => 'nullable|string|max:200',
            'is_external'    => 'boolean',
            'user_id'        => 'nullable|exists:users,id',
            'email'          => 'nullable|email|max:200',
            'phone'          => 'nullable|string|max:50',
            'call_time'      => 'nullable|string|max:30',
            'scene_ids'      => 'nullable|array',
            'scene_ids.*'    => 'integer',
            'costume_notes'  => 'nullable|string|max:2000',
            'notes'          => 'nullable|string|max:2000',
        ]);

        $validated['video_production_id'] = $videoProduction->id;
        $cast = VideoProductionCast::create($validated);

        return response()->json(['message' => 'Cast member added.', 'data' => $this->formatCast($cast)], 201);
    }

    public function updateCast(Request $request, VideoProduction $videoProduction, VideoProductionCast $cast): JsonResponse
    {
        $this->authorizeStudioAccess('manage');
        abort_unless($cast->video_production_id === $videoProduction->id, 404);

        $validated = $request->validate([
            'name'           => 'sometimes|string|max:200',
            'character_name' => 'nullable|string|max:200',
            'role'           => 'nullable|string|max:200',
            'is_external'    => 'boolean',
            'user_id'        => 'nullable|exists:users,id',
            'email'          => 'nullable|email|max:200',
            'phone'          => 'nullable|string|max:50',
            'call_time'      => 'nullable|string|max:30',
            'scene_ids'      => 'nullable|array',
            'scene_ids.*'    => 'integer',
            'costume_notes'  => 'nullable|string|max:2000',
            'notes'          => 'nullable|string|max:2000',
        ]);

        $cast->update($validated);

        return response()->json(['message' => 'Cast member updated.', 'data' => $this->formatCast($cast->fresh())]);
    }

    public function destroyCast(VideoProduction $videoProduction, VideoProductionCast $cast): JsonResponse
    {
        $this->authorizeStudioAccess('manage');
        abort_unless($cast->video_production_id === $videoProduction->id, 404);

        $cast->delete();

        return response()->json(['message' => 'Cast member removed.']);
    }

    // ─── Props ───────────────────────────────────────────────────────────────

    public function storeProp(Request $request, VideoProduction $videoProduction): JsonResponse
    {
        $this->authorizeStudioAccess('manage');

        $validated = $request->validate([
            'name'               => 'required|string|max:200',
            'scene_id'           => 'nullable|exists:video_production_scenes,id',
            'quantity'           => 'nullable|integer|min:1',
            'responsible_person' => 'nullable|string|max:200',
            'is_acquired'        => 'boolean',
            'notes'              => 'nullable|string|max:2000',
        ]);

        $validated['video_production_id'] = $videoProduction->id;
        $prop = VideoProductionProp::create($validated);

        return response()->json(['message' => 'Prop added.', 'data' => $prop->toArray()], 201);
    }

    public function updateProp(Request $request, VideoProduction $videoProduction, VideoProductionProp $prop): JsonResponse
    {
        $this->authorizeStudioAccess('manage');
        abort_unless($prop->video_production_id === $videoProduction->id, 404);

        $validated = $request->validate([
            'name'               => 'sometimes|string|max:200',
            'scene_id'           => 'nullable|exists:video_production_scenes,id',
            'quantity'           => 'nullable|integer|min:1',
            'responsible_person' => 'nullable|string|max:200',
            'is_acquired'        => 'boolean',
            'notes'              => 'nullable|string|max:2000',
        ]);

        $prop->update($validated);

        return response()->json(['message' => 'Prop updated.', 'data' => $prop->toArray()]);
    }

    public function destroyProp(VideoProduction $videoProduction, VideoProductionProp $prop): JsonResponse
    {
        $this->authorizeStudioAccess('manage');
        abort_unless($prop->video_production_id === $videoProduction->id, 404);

        $prop->delete();

        return response()->json(['message' => 'Prop removed.']);
    }

    // ─── Locations ───────────────────────────────────────────────────────────

    public function storeLocation(Request $request, VideoProduction $videoProduction): JsonResponse
    {
        $this->authorizeStudioAccess('manage');

        $validated = $request->validate([
            'name'       => 'required|string|max:200',
            'address'    => 'nullable|string|max:1000',
            'map_url'    => 'nullable|url|max:500',
            'shoot_date' => 'nullable|date',
            'call_time'  => 'nullable|string|max:30',
            'notes'      => 'nullable|string|max:2000',
        ]);

        $validated['video_production_id'] = $videoProduction->id;
        $location = VideoProductionLocation::create($validated);

        return response()->json(['message' => 'Location added.', 'data' => $location->toArray()], 201);
    }

    public function updateLocation(Request $request, VideoProduction $videoProduction, VideoProductionLocation $location): JsonResponse
    {
        $this->authorizeStudioAccess('manage');
        abort_unless($location->video_production_id === $videoProduction->id, 404);

        $validated = $request->validate([
            'name'       => 'sometimes|string|max:200',
            'address'    => 'nullable|string|max:1000',
            'map_url'    => 'nullable|url|max:500',
            'shoot_date' => 'nullable|date',
            'call_time'  => 'nullable|string|max:30',
            'notes'      => 'nullable|string|max:2000',
        ]);

        $location->update($validated);

        return response()->json(['message' => 'Location updated.', 'data' => $location->toArray()]);
    }

    public function destroyLocation(VideoProduction $videoProduction, VideoProductionLocation $location): JsonResponse
    {
        $this->authorizeStudioAccess('manage');
        abort_unless($location->video_production_id === $videoProduction->id, 404);

        $location->delete();

        return response()->json(['message' => 'Location removed.']);
    }

    // ─── Checklist ───────────────────────────────────────────────────────────

    public function storeChecklist(Request $request, VideoProduction $videoProduction): JsonResponse
    {
        $this->authorizeStudioAccess('manage');

        $validated = $request->validate([
            'title'       => 'required|string|max:300',
            'phase'       => ['required', Rule::in(['pre_production', 'production', 'post_production'])],
            'assigned_to' => 'nullable|exists:users,id',
            'due_date'    => 'nullable|date',
            'notes'       => 'nullable|string|max:2000',
            'sort_order'  => 'nullable|integer|min:0',
        ]);

        $validated['video_production_id'] = $videoProduction->id;
        $item = VideoProductionChecklist::create($validated);
        $item->load('assignee:id,name,avatar');

        return response()->json(['message' => 'Checklist item added.', 'data' => $this->formatChecklist($item)], 201);
    }

    public function toggleChecklist(VideoProduction $videoProduction, VideoProductionChecklist $checklistItem): JsonResponse
    {
        $this->authorizeStudioAccess('manage');
        abort_unless($checklistItem->video_production_id === $videoProduction->id, 404);

        $checklistItem->update(['is_done' => !$checklistItem->is_done]);

        return response()->json(['message' => 'Checklist item toggled.', 'data' => $this->formatChecklist($checklistItem->fresh(['assignee:id,name,avatar']))]);
    }

    public function updateChecklist(Request $request, VideoProduction $videoProduction, VideoProductionChecklist $checklistItem): JsonResponse
    {
        $this->authorizeStudioAccess('manage');
        abort_unless($checklistItem->video_production_id === $videoProduction->id, 404);

        $validated = $request->validate([
            'title'       => 'sometimes|string|max:300',
            'phase'       => ['sometimes', Rule::in(['pre_production', 'production', 'post_production'])],
            'is_done'     => 'boolean',
            'assigned_to' => 'nullable|exists:users,id',
            'due_date'    => 'nullable|date',
            'notes'       => 'nullable|string|max:2000',
            'sort_order'  => 'nullable|integer|min:0',
        ]);

        $checklistItem->update($validated);
        $checklistItem->load('assignee:id,name,avatar');

        return response()->json(['message' => 'Checklist item updated.', 'data' => $this->formatChecklist($checklistItem)]);
    }

    public function destroyChecklist(VideoProduction $videoProduction, VideoProductionChecklist $checklistItem): JsonResponse
    {
        $this->authorizeStudioAccess('manage');
        abort_unless($checklistItem->video_production_id === $videoProduction->id, 404);

        $checklistItem->delete();

        return response()->json(['message' => 'Checklist item deleted.']);
    }

    // ─── Actor Call Sheet (public via token) ─────────────────────────────────

    public function callsheet(string $token): JsonResponse
    {
        $production = VideoProduction::where('callsheet_token', $token)
            ->whereNull('deleted_at')
            ->with(['scenes.shots', 'cast', 'locations', 'checklist'])
            ->first();

        if (!$production) {
            return response()->json(['message' => 'Call sheet not found.'], 404);
        }

        return response()->json($this->formatCallsheet($production));
    }

    // ─── Private helpers ─────────────────────────────────────────────────────

    private function authorizeStudioAccess(string $action = 'view'): void
    {
        $user = Auth::user();

        if (!$user) {
            abort(401, 'Unauthenticated.');
        }

        $allowed = match ($action) {
            'create'  => ['studio.create', 'studio.manage'],
            'manage'  => ['studio.manage'],
            'publish' => ['studio.publish', 'studio.manage'],
            'delete'  => ['studio.delete', 'studio.manage'],
            default   => ['studio.view', 'studio.manage', 'studio.create', 'studio.publish'],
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

    private function mainRules(bool $isUpdate = false): array
    {
        $req = $isUpdate ? 'sometimes' : 'required';

        return [
            'title'               => [$req, 'string', 'max:255'],
            'status'              => ['sometimes', Rule::in(['pre_production', 'production', 'post_production', 'review', 'delivered', 'cancelled'])],
            'video_type'          => ['sometimes', Rule::in(['promo', 'testimonial', 'explainer', 'event', 'documentary', 'music_video', 'other'])],
            'prod_deliverable_id' => 'nullable|exists:prod_deliverables,id',
            'prod_request_id'     => 'nullable|exists:prod_request_inbox,id',
            'crm_client_id'       => 'nullable|exists:crm_clients,id',
            'crm_contract_id'     => 'nullable|exists:crm_contracts,id',
            'director'            => 'nullable|string|max:200',
            'format'              => 'nullable|string|max:100',
            'duration_min'        => 'nullable|integer|min:1',
            'shoot_date'          => 'nullable|date',
            'wrap_date'           => 'nullable|date',
            'brief'               => 'nullable|string',
            'internal_notes'      => 'nullable|string',
            'materials'           => 'nullable|array',
            'materials.*.name'    => 'required|string|max:200',
            'materials.*.qty'     => 'nullable|integer|min:1',
            'materials.*.category'=> 'nullable|string|max:100',
            'materials.*.notes'   => 'nullable|string|max:500',
        ];
    }

    private function persistGeneratedPayload(array $validated, array $generated): VideoProduction
    {
        return DB::transaction(function () use ($validated, $generated) {
            $target = null;
            if (!empty($validated['production_id'])) {
                $target = VideoProduction::findOrFail($validated['production_id']);
                $this->authorizeStudioAccess('manage');

                $target->checklist()->delete();
                $target->props()->delete();
                $target->cast()->delete();
                $target->locations()->delete();
                foreach ($target->scenes as $scene) {
                    $scene->shots()->delete();
                }
                $target->scenes()->delete();
            }

            $productionData = [
                'title'               => $validated['title'] ?? $generated['title'] ?? 'AI Video Script Draft',
                'status'              => 'pre_production',
                'video_type'          => $validated['video_type'] ?? ($generated['video_type'] ?? 'other'),
                'prod_deliverable_id' => $validated['prod_deliverable_id'] ?? null,
                'prod_request_id'     => $validated['prod_request_id'] ?? null,
                'director'            => $validated['director'] ?? ($generated['director'] ?? null),
                'format'              => $validated['format'] ?? ($generated['format'] ?? null),
                'duration_min'        => $generated['duration_min'] ?? null,
                'brief'               => $generated['brief'] ?? ($validated['brief'] ?? null),
                'internal_notes'      => trim(($target?->internal_notes ?? '') . "\n\n[Generated] Source: " . ($generated['_meta']['provider'] ?? 'unknown') . " | " . ($generated['_meta']['model'] ?? 'unknown')),
                'created_by'          => Auth::id(),
            ];

            if ($target) {
                $target->update($productionData);
                $production = $target->fresh();
            } else {
                $production = VideoProduction::create($productionData);
            }

            $sceneNumberToId = [];
            foreach (($generated['scenes'] ?? []) as $index => $sceneData) {
                $scene = VideoProductionScene::create([
                    'video_production_id' => $production->id,
                    'scene_number'        => $sceneData['scene_number'] ?? ($index + 1),
                    'name'                => $sceneData['name'] ?? null,
                    'description'         => $sceneData['description'] ?? null,
                    'script_text'         => $sceneData['script_text'] ?? null,
                    'location_name'       => $sceneData['location_name'] ?? null,
                    'time_of_day'         => $sceneData['time_of_day'] ?? null,
                    'interior_exterior'   => $sceneData['interior_exterior'] ?? null,
                    'duration_min'        => $sceneData['duration_min'] ?? null,
                    'sort_order'          => $index,
                ]);

                $sceneNumberToId[(int)$scene->scene_number] = $scene->id;

                foreach (($sceneData['shots'] ?? []) as $shotIndex => $shotData) {
                    VideoProductionShot::create([
                        'video_production_id' => $production->id,
                        'scene_id'            => $scene->id,
                        'shot_number'         => $shotData['shot_number'] ?? ($shotIndex + 1),
                        'shot_type'           => $shotData['shot_type'] ?? null,
                        'camera_angle'        => $shotData['camera_angle'] ?? null,
                        'camera_movement'     => $shotData['camera_movement'] ?? null,
                        'duration_sec'        => $shotData['duration_sec'] ?? null,
                        'description'         => $shotData['description'] ?? null,
                        'notes'               => $shotData['notes'] ?? null,
                        'sort_order'          => $shotIndex,
                    ]);
                }
            }

            foreach (($generated['cast'] ?? []) as $castData) {
                $sceneIds = [];
                foreach (($castData['scene_numbers'] ?? []) as $sceneNum) {
                    $id = $sceneNumberToId[(int)$sceneNum] ?? null;
                    if ($id) {
                        $sceneIds[] = $id;
                    }
                }

                VideoProductionCast::create([
                    'video_production_id' => $production->id,
                    'name'                => $castData['name'] ?? 'Unknown',
                    'character_name'      => $castData['character_name'] ?? null,
                    'role'                => $castData['role'] ?? null,
                    'is_external'         => true,
                    'scene_ids'           => array_values(array_unique($sceneIds)),
                ]);
            }

            foreach (($generated['props'] ?? []) as $propData) {
                $sceneId = null;
                if (!empty($propData['scene_number'])) {
                    $sceneId = $sceneNumberToId[(int)$propData['scene_number']] ?? null;
                }

                VideoProductionProp::create([
                    'video_production_id' => $production->id,
                    'scene_id'            => $sceneId,
                    'name'                => $propData['name'] ?? 'Prop',
                    'quantity'            => $propData['quantity'] ?? 1,
                    'responsible_person'  => $propData['responsible_person'] ?? null,
                    'notes'               => $propData['notes'] ?? null,
                    'is_acquired'         => false,
                ]);
            }

            $locations = $generated['locations'] ?? [];
            if (empty($locations)) {
                $seen = [];
                foreach (($generated['scenes'] ?? []) as $sceneData) {
                    $name = trim((string)($sceneData['location_name'] ?? ''));
                    if ($name !== '' && !isset($seen[$name])) {
                        $seen[$name] = true;
                        $locations[] = ['name' => $name, 'address' => null, 'notes' => null];
                    }
                }
            }

            foreach ($locations as $locData) {
                if (empty($locData['name'])) {
                    continue;
                }
                VideoProductionLocation::create([
                    'video_production_id' => $production->id,
                    'name'                => $locData['name'],
                    'address'             => $locData['address'] ?? null,
                    'notes'               => $locData['notes'] ?? null,
                ]);
            }

            foreach (($generated['checklist'] ?? []) as $idx => $item) {
                VideoProductionChecklist::create([
                    'video_production_id' => $production->id,
                    'title'               => $item['title'] ?? ('Task ' . ($idx + 1)),
                    'phase'               => $item['phase'] ?? 'pre_production',
                    'notes'               => $item['notes'] ?? null,
                    'sort_order'          => $idx,
                    'is_done'             => false,
                ]);
            }

            $production->load([
                'client:id,company_name,contact_name,email',
                'contract:id,crm_client_id,title',
                'deliverable:id,name,type,status,due_date',
                'request:id,title,status,description',
                'creator:id,name,avatar',
                'scenes.shots',
                'scenes.props',
                'cast.user:id,name,avatar',
                'props.scene:id,scene_number,name',
                'locations',
                'checklist.assignee:id,name,avatar',
            ]);
            $production->loadCount(['scenes', 'cast', 'checklist', 'checklist as checklist_done_count' => fn ($q) => $q->where('is_done', true)]);

            return $production;
        });
    }

    private function formatSummary(VideoProduction $p): array
    {
        return [
            'id'                    => $p->id,
            'title'                 => $p->title,
            'status'                => $p->status,
            'video_type'            => $p->video_type,
            'crm_client_id'         => $p->crm_client_id,
            'client_name'           => $p->client?->company_name,
            'prod_deliverable_id'   => $p->prod_deliverable_id,
            'deliverable_name'      => $p->deliverable?->name,
            'director'              => $p->director,
            'format'                => $p->format,
            'duration_min'          => $p->duration_min,
            'shoot_date'            => $p->shoot_date?->toDateString(),
            'wrap_date'             => $p->wrap_date?->toDateString(),
            'scenes_count'          => $p->scenes_count ?? 0,
            'cast_count'            => $p->cast_count ?? 0,
            'checklist_count'       => $p->checklist_count ?? 0,
            'checklist_done_count'  => $p->checklist_done_count ?? 0,
            'creator'               => $p->creator ? ['id' => $p->creator->id, 'name' => $p->creator->name, 'avatar' => $p->creator->avatar] : null,
            'created_at'            => $p->created_at?->toISOString(),
            'updated_at'            => $p->updated_at?->toISOString(),
        ];
    }

    private function formatDetail(VideoProduction $p): array
    {
        $base = $this->formatSummary($p);

        return array_merge($base, [
            'brief'           => $p->brief,
            'internal_notes'  => $p->internal_notes,
            'materials'       => $p->materials ?? [],
            'callsheet_token' => $p->callsheet_token,
            'prod_request_id' => $p->prod_request_id,
            'client'          => $p->client ? [
                'id'           => $p->client->id,
                'company_name' => $p->client->company_name,
                'contact_name' => $p->client->contact_name,
                'email'        => $p->client->email,
            ] : null,
            'deliverable'    => $p->deliverable ? [
                'id'       => $p->deliverable->id,
                'name'     => $p->deliverable->name,
                'type'     => $p->deliverable->type,
                'status'   => $p->deliverable->status,
                'due_date' => $p->deliverable->due_date?->toDateString(),
            ] : null,
            'request'        => $p->request ? [
                'id'          => $p->request->id,
                'title'       => $p->request->title,
                'status'      => $p->request->status,
                'description' => $p->request->description,
            ] : null,
            'scenes'         => $p->scenes->map(fn ($s) => $this->formatScene($s))->values(),
            'cast'           => $p->cast->map(fn ($c) => $this->formatCast($c))->values(),
            'props'          => $p->props->map(fn ($pr) => $this->formatProp($pr))->values(),
            'locations'      => $p->locations->map(fn ($l) => $this->formatLocation($l))->values(),
            'checklist'      => $p->checklist->map(fn ($ch) => $this->formatChecklist($ch))->values(),
        ]);
    }

    private function formatScene(VideoProductionScene $scene): array
    {
        $scene->loadMissing('shots', 'props');

        return [
            'id'                => $scene->id,
            'video_production_id' => $scene->video_production_id,
            'scene_number'      => $scene->scene_number,
            'name'              => $scene->name,
            'description'       => $scene->description,
            'script_text'       => $scene->script_text,
            'location_name'     => $scene->location_name,
            'time_of_day'       => $scene->time_of_day,
            'interior_exterior' => $scene->interior_exterior,
            'duration_min'      => $scene->duration_min,
            'sort_order'        => $scene->sort_order,
            'shots'             => $scene->shots->toArray(),
            'props'             => $scene->props->map(fn ($p) => $this->formatProp($p))->values(),
            'created_at'        => $scene->created_at?->toISOString(),
        ];
    }

    private function formatCast(VideoProductionCast $cast): array
    {
        return [
            'id'             => $cast->id,
            'video_production_id' => $cast->video_production_id,
            'name'           => $cast->name,
            'character_name' => $cast->character_name,
            'role'           => $cast->role,
            'is_external'    => $cast->is_external,
            'user_id'        => $cast->user_id,
            'user_name'      => $cast->user?->name,
            'user_avatar'    => $cast->user?->avatar,
            'email'          => $cast->email,
            'phone'          => $cast->phone,
            'call_time'      => $cast->call_time,
            'scene_ids'      => $cast->scene_ids ?? [],
            'costume_notes'  => $cast->costume_notes,
            'notes'          => $cast->notes,
            'created_at'     => $cast->created_at?->toISOString(),
        ];
    }

    private function formatProp(VideoProductionProp $prop): array
    {
        return [
            'id'                 => $prop->id,
            'video_production_id'=> $prop->video_production_id,
            'scene_id'           => $prop->scene_id,
            'scene_number'       => $prop->scene?->scene_number,
            'name'               => $prop->name,
            'quantity'           => $prop->quantity,
            'responsible_person' => $prop->responsible_person,
            'is_acquired'        => $prop->is_acquired,
            'notes'              => $prop->notes,
            'created_at'         => $prop->created_at?->toISOString(),
        ];
    }

    private function formatLocation(VideoProductionLocation $location): array
    {
        return [
            'id'                 => $location->id,
            'video_production_id'=> $location->video_production_id,
            'name'               => $location->name,
            'address'            => $location->address,
            'map_url'            => $location->map_url,
            'shoot_date'         => $location->shoot_date?->toDateString(),
            'call_time'          => $location->call_time,
            'notes'              => $location->notes,
            'created_at'         => $location->created_at?->toISOString(),
        ];
    }

    private function formatChecklist(VideoProductionChecklist $item): array
    {
        return [
            'id'                 => $item->id,
            'video_production_id'=> $item->video_production_id,
            'title'              => $item->title,
            'phase'              => $item->phase,
            'is_done'            => $item->is_done,
            'assigned_to'        => $item->assigned_to,
            'assignee_name'      => $item->assignee?->name,
            'assignee_avatar'    => $item->assignee?->avatar,
            'due_date'           => $item->due_date?->toDateString(),
            'notes'              => $item->notes,
            'sort_order'         => $item->sort_order,
            'created_at'         => $item->created_at?->toISOString(),
        ];
    }

    private function formatCallsheet(VideoProduction $p): array
    {
        return [
            'id'          => $p->id,
            'title'       => $p->title,
            'status'      => $p->status,
            'video_type'  => $p->video_type,
            'shoot_date'  => $p->shoot_date?->toDateString(),
            'wrap_date'   => $p->wrap_date?->toDateString(),
            'format'      => $p->format,
            'duration_min'=> $p->duration_min,
            'director'    => $p->director,
            'brief'       => $p->brief,
            'locations'   => $p->locations->map(fn ($l) => $this->formatLocation($l))->values(),
            'scenes'      => $p->scenes->map(fn ($s) => [
                'id'                => $s->id,
                'scene_number'      => $s->scene_number,
                'name'              => $s->name,
                'description'       => $s->description,
                'location_name'     => $s->location_name,
                'time_of_day'       => $s->time_of_day,
                'interior_exterior' => $s->interior_exterior,
                'duration_min'      => $s->duration_min,
                'script_text'       => $s->script_text,
                'shots'             => $s->shots->toArray(),
            ])->values(),
            'cast'        => $p->cast->map(fn ($c) => $this->formatCast($c))->values(),
            'props'       => $p->props->map(fn ($pr) => $this->formatProp($pr))->values(),
            'checklist'   => $p->checklist->map(fn ($ch) => $this->formatChecklist($ch))->values(),
        ];
    }
}
