<?php

namespace App\Http\Controllers\Api\Crm;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\CrmClient;
use App\Models\CrmLead;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class LeadController extends Controller
{
    private const STAGES    = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
    private const PRIORITIES = ['low', 'medium', 'high'];
    // Reference list – not enforced as enum; source is a free string validated only for length
    private const SOURCES   = ['Website', 'Referral', 'LinkedIn', 'Cold Email', 'Event', 'Social Media', 'Direct', 'Other'];

    // GET /api/crm/leads
    public function index(Request $request)
    {
        $query = CrmLead::with('assignedUser:id,name,avatar')
            ->whereNull('deleted_at');

        if ($request->filled('search')) {
            $s = $request->search;
            $query->where(fn($q) =>
                $q->where('company', 'like', "%$s%")
                  ->orWhere('contact_name', 'like', "%$s%")
                  ->orWhere('email', 'like', "%$s%")
            );
        }

        if ($request->filled('stage')) {
            $query->where('stage', $request->stage);
        }

        if ($request->filled('priority')) {
            $query->where('priority', $request->priority);
        }

        if ($request->filled('assigned_to')) {
            $query->where('assigned_to', $request->assigned_to);
        }

        // ─── Pipeline stats (always full, unfiltered) ───────────────────
        $stats = [];
        foreach (self::STAGES as $stage) {
            $stats[$stage] = [
                'count' => CrmLead::where('stage', $stage)->whereNull('deleted_at')->count(),
                'value' => (float) CrmLead::where('stage', $stage)->whereNull('deleted_at')->sum('value'),
            ];
        }
        $stats['total'] = [
            'count' => CrmLead::whereNull('deleted_at')->count(),
            'value' => (float) CrmLead::whereNull('deleted_at')->sum('value'),
        ];

        // ─── Grouped by stage for Kanban ────────────────────────────────
        if ($request->boolean('kanban')) {
            $leads = $query->orderByDesc('created_at')->get()->groupBy('stage');
            $grouped = [];
            foreach (self::STAGES as $stage) {
                $grouped[$stage] = ($leads[$stage] ?? collect())->map(fn($l) => $this->format($l));
            }
            return response()->json(['stats' => $stats, 'pipeline' => $grouped]);
        }

        $perPage = min((int) $request->get('per_page', 25), 100);
        $leads   = $query->orderByRaw("FIELD(stage,'new','qualified','proposal','negotiation','won','lost')")
                         ->orderByDesc('value')
                         ->paginate($perPage);

        return response()->json([
            'stats'  => $stats,
            'leads'  => $leads->map(fn($l) => $this->format($l)),
            'meta'   => [
                'current_page' => $leads->currentPage(),
                'last_page'    => $leads->lastPage(),
                'per_page'     => $leads->perPage(),
                'total'        => $leads->total(),
            ],
        ]);
    }

    // GET /api/crm/leads/{lead}
    public function show(CrmLead $lead)
    {
        $lead->load('assignedUser:id,name,avatar', 'contracts', 'invoices');
        return response()->json($this->format($lead));
    }

    // POST /api/crm/leads
    public function store(Request $request)
    {
        $data = $request->validate([
            'company'             => 'required|string|max:255',
            'contact_name'        => 'required|string|max:255',
            'email'               => 'nullable|email|max:255',
            'phone'               => 'nullable|string|max:30',
            'stage'               => ['nullable', Rule::in(self::STAGES)],
            'value'               => 'nullable|numeric|min:0',
            'currency'            => 'nullable|string|max:10',
            'source'              => 'nullable|string|max:80',
            'service_type'        => 'nullable|string|max:100',
            'service_id'          => 'nullable|exists:services,id',
            'package_id'          => 'nullable|exists:service_packages,id',
            'priority'            => ['nullable', Rule::in(self::PRIORITIES)],
            'tags'                => 'nullable|array',
            'tags.*'              => 'string|max:50',
            'assigned_to'         => 'nullable|exists:users,id',
            'expected_close_date' => 'nullable|date',
            'notes'               => 'nullable|string|max:3000',
        ]);

        $data['stage']    ??= 'new';
        $data['currency'] ??= 'USD';
        $data['priority'] ??= 'medium';

        $lead = CrmLead::create($data);
        $this->syncToClient($lead);
        $lead->load('assignedUser:id,name,avatar');

        ActivityLog::record('created', $lead, [], $lead->fresh()->toArray());

        return response()->json($this->format($lead), 201);
    }

    // PUT /api/crm/leads/{lead}
    public function update(Request $request, CrmLead $lead)
    {
        $before = $lead->toArray();

        $data = $request->validate([
            'company'             => 'sometimes|string|max:255',
            'contact_name'        => 'sometimes|string|max:255',
            'email'               => 'nullable|email|max:255',
            'phone'               => 'nullable|string|max:30',
            'stage'               => ['sometimes', Rule::in(self::STAGES)],
            'value'               => 'nullable|numeric|min:0',
            'currency'            => 'nullable|string|max:10',
            'source'              => 'nullable|string|max:80',
            'service_type'        => 'nullable|string|max:100',
            'service_id'          => 'nullable|exists:services,id',
            'package_id'          => 'nullable|exists:service_packages,id',
            'priority'            => ['sometimes', Rule::in(self::PRIORITIES)],
            'tags'                => 'nullable|array',
            'tags.*'              => 'string|max:50',
            'assigned_to'         => 'nullable|exists:users,id',
            'expected_close_date' => 'nullable|date',
            'notes'               => 'nullable|string|max:3000',
        ]);

        $lead->update($data);
        $this->syncToClient($lead);
        $lead->refresh()->load('assignedUser:id,name,avatar');

        ActivityLog::record('updated', $lead, $before, $lead->fresh()->toArray());

        return response()->json($this->format($lead));
    }

    // DELETE /api/crm/leads/{lead}
    public function destroy(CrmLead $lead)
    {
        $before = $lead->toArray();
        $lead->delete();

        ActivityLog::record('deleted', $lead, $before);

        return response()->json(['message' => 'Lead deleted.']);
    }

    /**
     * Create or update a CrmClient record that mirrors this lead.
     * type = 'client' when stage is 'won', otherwise 'lead'.
     */
    private function syncToClient(CrmLead $lead): void
    {
        $type = $lead->stage === 'won' ? 'client' : 'lead';

        CrmClient::updateOrCreate(
            ['lead_id' => $lead->id],
            [
                'company_name' => $lead->company,
                'contact_name' => $lead->contact_name,
                'email'        => $lead->email,
                'phone'        => $lead->phone,
                'source'       => $lead->source,
                'service_type' => $lead->service_type,
                'service_id'   => $lead->service_id,
                'package_id'   => $lead->package_id,
                'type'         => $type,
                'notes'        => $lead->notes,
            ]
        );
    }

    private function format(CrmLead $lead): array
    {
        $arr = $lead->toArray();
        $arr['assigned_user'] = $lead->assignedUser
            ? ['id' => $lead->assignedUser->id, 'name' => $lead->assignedUser->name, 'avatar' => $lead->assignedUser->avatar]
            : null;
        // Expose linked client id if present
        $arr['crm_client_id'] = $lead->crm_client_id ?? CrmClient::where('lead_id', $lead->id)->value('id');
        return $arr;
    }
}
