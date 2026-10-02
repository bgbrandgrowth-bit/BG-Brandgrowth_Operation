<?php

namespace App\Http\Controllers\Api\Crm;

use App\Http\Controllers\Controller;
use App\Models\CrmCommission;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CommissionController extends Controller
{
    private const STATUSES = ['pending', 'approved', 'paid', 'cancelled'];

    // GET /api/crm/commissions
    public function index(Request $request)
    {
        $query = CrmCommission::with('user:id,name,avatar', 'lead:id,company')
            ->whereNull('deleted_at');

        if ($request->filled('period')) {
            $query->where('period', $request->period);
        }

        if ($request->filled('user_id')) {
            $query->where('user_id', $request->user_id);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        // ─── Stats per team member for the requested period ──────────────
        $period    = $request->get('period', now()->format('Y-m'));
        $teamStats = User::whereHas('commissions', fn($q) => $q->where('period', $period))
            ->with(['commissions' => fn($q) => $q->where('period', $period)])
            ->get()
            ->map(fn($user) => [
                'user_id'    => $user->id,
                'name'       => $user->name,
                'avatar'     => $user->avatar,
                'deals'      => $user->commissions->count(),
                'revenue'    => (float) $user->commissions->sum('revenue'),
                'commission' => (float) $user->commissions->sum('amount'),
                'rate'       => (float) ($user->commissions->avg('rate') ?? 0),
            ]);

        // ─── Monthly summary (last 6 months) ─────────────────────────────
        $monthly = CrmCommission::selectRaw("period, SUM(revenue) as revenue, SUM(amount) as commission")
            ->whereNull('deleted_at')
            ->orderByDesc('period')
            ->limit(6)
            ->groupBy('period')
            ->get()
            ->sortBy('period')
            ->values();

        $perPage     = min((int) $request->get('per_page', 25), 100);
        $commissions = $query->orderByDesc('created_at')->paginate($perPage);

        return response()->json([
            'team_stats'     => $teamStats,
            'monthly'        => $monthly,
            'commissions'    => $commissions->map(fn($c) => $this->format($c)),
            'meta'           => [
                'current_page' => $commissions->currentPage(),
                'last_page'    => $commissions->lastPage(),
                'per_page'     => $commissions->perPage(),
                'total'        => $commissions->total(),
            ],
        ]);
    }

    // POST /api/crm/commissions
    public function store(Request $request)
    {
        $data = $request->validate([
            'user_id'        => 'required|exists:users,id',
            'crm_lead_id'    => 'nullable|exists:crm_leads,id',
            'crm_invoice_id' => 'nullable|exists:crm_invoices,id',
            'revenue'        => 'required|numeric|min:0',
            'rate'           => 'required|numeric|min:0|max:100',
            'currency'       => 'nullable|string|max:10',
            'period'         => 'nullable|string|max:20',
            'notes'          => 'nullable|string|max:3000',
        ]);

        $data['amount']   = round($data['revenue'] * $data['rate'] / 100, 2);
        $data['currency'] ??= 'USD';
        $data['period']   ??= now()->format('Y-m');
        $data['status']   = 'pending';

        $commission = CrmCommission::create($data);
        $commission->load('user:id,name,avatar', 'lead:id,company');

        return response()->json($this->format($commission), 201);
    }

    // PUT /api/crm/commissions/{commission}
    public function update(Request $request, CrmCommission $commission)
    {
        $data = $request->validate([
            'rate'     => 'sometimes|numeric|min:0|max:100',
            'revenue'  => 'sometimes|numeric|min:0',
            'status'   => ['sometimes', Rule::in(self::STATUSES)],
            'period'   => 'sometimes|string|max:20',
            'notes'    => 'nullable|string|max:3000',
            'paid_date' => 'nullable|date',
        ]);

        if (isset($data['revenue']) || isset($data['rate'])) {
            $revenue = $data['revenue'] ?? $commission->revenue;
            $rate    = $data['rate']    ?? $commission->rate;
            $data['amount'] = round($revenue * $rate / 100, 2);
        }

        if (($data['status'] ?? '') === 'approved') {
            $data['approved_by'] = $request->user()->id;
        }

        $commission->update($data);
        $commission->refresh()->load('user:id,name,avatar');

        return response()->json($this->format($commission));
    }

    // DELETE /api/crm/commissions/{commission}
    public function destroy(CrmCommission $commission)
    {
        $commission->delete();
        return response()->json(['message' => 'Commission deleted.']);
    }

    private function format(CrmCommission $c): array
    {
        $arr = $c->toArray();
        $arr['user'] = $c->user
            ? ['id' => $c->user->id, 'name' => $c->user->name, 'avatar' => $c->user->avatar]
            : null;
        $arr['lead_company'] = $c->lead?->company;
        return $arr;
    }
}
