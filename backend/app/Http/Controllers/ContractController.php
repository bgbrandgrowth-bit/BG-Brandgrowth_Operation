<?php

namespace App\Http\Controllers;

use App\Models\Contract;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class ContractController extends Controller
{
    // ─── Overview (all contracts across all users) ───────────────────────────

    public function overview(Request $request)
    {
        $query = Contract::with('user:id,name,employee_id,avatar,department,position')
            ->whereNull('deleted_at');

        // Filters
        if ($request->filled('search')) {
            $s = $request->search;
            $query->whereHas('user', fn($q) => $q->where('name', 'like', "%$s%")
                ->orWhere('employee_id', 'like', "%$s%"));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('contract_type')) {
            $query->where('contract_type', $request->contract_type);
        }
        if ($request->boolean('expiring_soon')) {
            $query->where('status', 'active')
                ->whereNotNull('end_date')
                ->whereRaw('end_date <= DATE_ADD(CURDATE(), INTERVAL notice_days DAY)')
                ->where('end_date', '>=', now()->toDateString());
        }

        // Stats (computed before pagination)
        $statsQuery = (clone $query);
        $stats = [
            'total'         => Contract::whereNull('deleted_at')->count(),
            'active'        => Contract::where('status', 'active')->whereNull('deleted_at')->count(),
            'expiring_soon' => Contract::where('status', 'active')
                ->whereNotNull('end_date')
                ->whereRaw('end_date <= DATE_ADD(CURDATE(), INTERVAL notice_days DAY)')
                ->where('end_date', '>=', now()->toDateString())
                ->whereNull('deleted_at')
                ->count(),
            'expired'       => Contract::where('status', 'expired')->whereNull('deleted_at')->count(),
            'draft'         => Contract::where('status', 'draft')->whereNull('deleted_at')->count(),
        ];

        $perPage = min((int) $request->get('per_page', 25), 100);
        $contracts = $query->orderByRaw("FIELD(status,'active','expiring_soon','draft','expired','renewed','terminated')")
            ->orderBy('end_date')
            ->paginate($perPage);

        return response()->json([
            'stats'     => $stats,
            'contracts' => $contracts->map(fn($c) => $this->format($c)),
            'meta'      => [
                'current_page' => $contracts->currentPage(),
                'last_page'    => $contracts->lastPage(),
                'per_page'     => $contracts->perPage(),
                'total'        => $contracts->total(),
            ],
        ]);
    }

    // ─── Per-user CRUD ────────────────────────────────────────────────────────

    public function index(User $user)
    {
        $contracts = $user->contracts()->orderByDesc('start_date')->get();
        return response()->json($contracts->map(fn($c) => $this->format($c)));
    }

    public function store(Request $request, User $user)
    {
        $data = $request->validate([
            'contract_type' => ['required', Rule::in([
                'intern_weekly','intern_probation','staff_probation','staff_fulltime','staff_parttime',
            ])],
            'start_date'    => 'required|date',
            'end_date'      => 'nullable|date|after_or_equal:start_date',
            'salary'        => 'nullable|numeric|min:0',
            'allowance'     => 'nullable|numeric|min:0',
            'currency'      => 'nullable|string|max:10',
            'status'        => ['nullable', Rule::in(['draft','active','expired','renewed','terminated'])],
            'notes'         => 'nullable|string|max:2000',
            'notice_days'   => 'nullable|integer|min:1|max:365',
        ]);

        // Auto compute end_date if not provided
        if (empty($data['end_date'])) {
            $data['end_date'] = Contract::defaultEndDate(
                $data['contract_type'],
                Carbon::parse($data['start_date'])
            )->toDateString();
        }

        $data['status'] ??= 'active';
        $data['currency'] ??= 'USD';

        // If this new contract is active, mark previous active ones as renewed
        if ($data['status'] === 'active') {
            $user->contracts()->where('status', 'active')->update(['status' => 'renewed']);
        }

        $contract = $user->contracts()->create($data);

        // Keep user row in sync with the new active contract (denormalized for list views)
        if ($contract->status === 'active') {
            $user->update([
                'contract_type'       => $contract->contract_type,
                'contract_start_date' => $contract->start_date?->toDateString(),
                'contract_end_date'   => $contract->end_date?->toDateString(),
            ]);
        }

        return response()->json($this->format($contract->fresh()), 201);
    }

    public function update(Request $request, User $user, Contract $contract)
    {
        $data = $request->validate([
            'contract_type' => ['sometimes', Rule::in([
                'intern_weekly','intern_probation','staff_probation','staff_fulltime','staff_parttime',
            ])],
            'start_date'    => 'sometimes|date',
            'end_date'      => 'nullable|date',
            'salary'        => 'nullable|numeric|min:0',
            'allowance'     => 'nullable|numeric|min:0',
            'currency'      => 'nullable|string|max:10',
            'status'        => ['sometimes', Rule::in(['draft','active','expired','renewed','terminated'])],
            'notes'         => 'nullable|string|max:2000',
            'notice_days'   => 'nullable|integer|min:1|max:365',
        ]);

        $contract->update($data);
        $contract->refresh();

        // Keep user row in sync if this contract is (or became) active
        if ($contract->status === 'active') {
            $user->update([
                'contract_type'       => $contract->contract_type,
                'contract_start_date' => $contract->start_date?->toDateString(),
                'contract_end_date'   => $contract->end_date?->toDateString(),
            ]);
        }

        return response()->json($this->format($contract->fresh()));
    }

    public function destroy(User $user, Contract $contract)
    {
        $contract->delete();
        return response()->json(['message' => 'Contract deleted.']);
    }

    // ─── PDF upload ───────────────────────────────────────────────────────────

    public function upload(Request $request, User $user, Contract $contract)
    {
        $request->validate([
            'file' => 'required|file|mimes:pdf|max:10240',
        ]);

        // Remove old file
        if ($contract->file_path) {
            Storage::disk('public')->delete($contract->file_path);
        }

        $path = $request->file('file')->store("contracts/{$user->id}", 'public');
        $contract->update(['file_path' => $path]);

        return response()->json([
            'file_path' => $path,
            'file_url'  => Storage::disk('public')->url($path),
        ]);
    }

    // ─── Static helper for hire event ────────────────────────────────────────

    public static function autoCreate(User $user): Contract
    {
        $type  = Contract::detectTypeFromPosition($user->position);
        $start = $user->hire_date ?? now();

        return $user->contracts()->create([
            'contract_type' => $type,
            'start_date'    => $start,
            'end_date'      => Contract::defaultEndDate($type, Carbon::parse($start))->toDateString(),
            'status'        => 'active',
            'currency'      => 'USD',
            'notice_days'   => 30,
        ]);
    }

    // ─── Format helper ────────────────────────────────────────────────────────

    private function format(Contract $c): array
    {
        $c->loadMissing('user:id,name,employee_id,avatar,department,position');
        $arr = $c->toArray();

        // Computed attributes
        $arr['days_remaining']  = $c->days_remaining;
        $arr['is_expiring_soon'] = $c->is_expiring_soon;
        $arr['is_expired']      = $c->is_expired;
        $arr['label']           = $c->label;

        // File URL
        $arr['file_url'] = $c->file_path
            ? Storage::disk('public')->url($c->file_path)
            : null;

        return $arr;
    }
}
