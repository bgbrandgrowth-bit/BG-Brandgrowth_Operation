<?php

namespace App\Http\Controllers\Api\Crm;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\CrmContract;
use App\Models\CrmCommission;
use App\Models\CrmInvoice;
use App\Models\Service;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;

class CrmContractController extends Controller
{
    private const TYPES    = ['project', 'monthly', 'retainer', 'one-time'];
    private const STATUSES = ['draft', 'pending', 'active', 'completed', 'cancelled', 'expired'];

    // GET /api/crm/contracts
    public function index(Request $request)
    {
        $query = CrmContract::with([
                'assignedUser:id,name,avatar',
                'serviceModel:id,name,pricing_type,pricing_amount',
                'invoices:id,crm_contract_id,invoice_number,status,total_amount,due_date',
            ])
            ->whereNull('deleted_at');

        if ($request->filled('search')) {
            $s = $request->search;
            $query->where(fn($q) =>
                $q->where('title', 'like', "%$s%")
                  ->orWhere('client_name', 'like', "%$s%")
                  ->orWhere('service', 'like', "%$s%")
            );
        }
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('contract_type')) {
            $query->where('contract_type', $request->contract_type);
        }

        // ─── Stats ───────────────────────────────────────────────────────
        $stats = [
            'total'     => CrmContract::whereNull('deleted_at')->count(),
            'active'    => CrmContract::where('status', 'active')->whereNull('deleted_at')->count(),
            'pending'   => CrmContract::where('status', 'pending')->whereNull('deleted_at')->count(),
            'draft'     => CrmContract::where('status', 'draft')->whereNull('deleted_at')->count(),
            'completed' => CrmContract::where('status', 'completed')->whereNull('deleted_at')->count(),
            'total_value' => (float) CrmContract::where('status', 'active')->whereNull('deleted_at')->sum('value'),
            'expiring_soon' => CrmContract::where('status', 'active')
                ->whereNotNull('end_date')
                ->whereRaw('end_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)')
                ->where('end_date', '>=', now()->toDateString())
                ->whereNull('deleted_at')
                ->count(),
        ];

        $perPage   = min((int) $request->get('per_page', 25), 100);
        $contracts = $query->orderByRaw("FIELD(status,'active','pending','draft','completed','cancelled','expired')")
                           ->orderByDesc('start_date')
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

    // GET /api/crm/contracts/{contract}
    public function show(CrmContract $contract)
    {
        $contract->load(['assignedUser:id,name,avatar', 'serviceModel:id,name', 'invoices']);
        return response()->json($this->format($contract));
    }

    // POST /api/crm/contracts
    public function store(Request $request)
    {
        $data = $request->validate([
            'crm_client_id'     => 'nullable|exists:crm_clients,id',
            'crm_lead_id'       => 'nullable|exists:crm_leads,id',
            'service_id'        => 'nullable|exists:services,id',
            'package_id'        => 'nullable|exists:service_packages,id',
            'assigned_to'       => 'nullable|exists:users,id',
            'title'             => 'required|string|max:255',
            'service'           => 'nullable|string|max:150',
            'client_name'       => 'required|string|max:255',
            'value'             => 'nullable|numeric|min:0',
            'currency'          => 'nullable|string|max:10',
            'contract_type'     => ['nullable', Rule::in(self::TYPES)],
            'status'            => ['nullable', Rule::in(self::STATUSES)],
            'start_date'        => 'nullable|date',
            'end_date'          => 'nullable|date',
            'signed'            => 'nullable|boolean',
            'signed_by'         => 'nullable|string|max:255',
            'current_milestone' => 'nullable|string|max:150',
            'progress'          => 'nullable|integer|min:0|max:100',
            'notes'             => 'nullable|string|max:3000',
        ]);

        $data['status']        = 'draft'; // always start as draft; promote via explicit update
        $data['currency']      ??= 'USD';
        $data['contract_type'] ??= 'project';

        // Auto-fill service name from linked Service or Package
        if (! empty($data['service_id']) && empty($data['service'])) {
            $svc = Service::find($data['service_id']);
            if ($svc) $data['service'] = $svc->name;
        } elseif (! empty($data['package_id']) && empty($data['service'])) {
            $pkg = \App\Models\ServicePackage::find($data['package_id']);
            if ($pkg) $data['service'] = $pkg->name;
        }

        $contract = CrmContract::create($data);

        // ── Auto-generate invoice immediately (all statuses) ───────────────────
        $autoInvoiceError = null;
        try {
            $startDate = $contract->start_date ? Carbon::parse($contract->start_date) : now();
            $dueDate   = match($contract->contract_type) {
                'monthly'  => $startDate->copy()->addMonth(),
                'retainer' => $startDate->copy()->addMonth(),
                default    => $startDate->copy()->addDays(14),
            };

            CrmInvoice::create([
                'crm_contract_id' => $contract->id,
                'crm_client_id'   => $contract->crm_client_id,
                'service_id'      => $contract->service_id,
                'package_id'      => $contract->package_id,
                'invoice_number'  => CrmInvoice::nextNumber(),
                'client_name'     => $contract->client_name,
                'service'         => $contract->service,
                'amount'          => $contract->value ?? 0,
                'tax_amount'      => 0,
                'total_amount'    => $contract->value ?? 0,
                'currency'        => $contract->currency ?? 'USD',
                'status'          => 'draft',
                'issue_date'      => $startDate->toDateString(),
                'due_date'        => $dueDate->toDateString(),
                'notes'           => 'Auto-generated from contract: ' . $contract->title,
                'created_by'      => Auth::id(),
            ]);
        } catch (\Exception $e) {
            Log::error('Auto-invoice creation failed for contract #' . $contract->id . ': ' . $e->getMessage());
            $autoInvoiceError = $e->getMessage();
        }

        // Load relations after invoice creation so invoices_summary is populated
        $contract->load(['assignedUser:id,name,avatar', 'serviceModel:id,name', 'package:id,name,price,duration', 'invoices']);

        $response = $this->format($contract);
        if ($autoInvoiceError) {
            $response['auto_invoice_error'] = $autoInvoiceError;
        }

        ActivityLog::record('created', $contract, [], $contract->fresh()->toArray());

        return response()->json($response, 201);
    }

    // PUT /api/crm/contracts/{contract}
    public function update(Request $request, CrmContract $contract)
    {
        $before = $contract->toArray();

        $data = $request->validate([
            'crm_client_id'     => 'nullable|exists:crm_clients,id',
            'crm_lead_id'       => 'nullable|exists:crm_leads,id',
            'service_id'        => 'nullable|exists:services,id',
            'package_id'        => 'nullable|exists:service_packages,id',
            'assigned_to'       => 'nullable|exists:users,id',
            'title'             => 'sometimes|string|max:255',
            'service'           => 'nullable|string|max:150',
            'client_name'       => 'sometimes|string|max:255',
            'value'             => 'nullable|numeric|min:0',
            'currency'          => 'nullable|string|max:10',
            'contract_type'     => ['sometimes', Rule::in(self::TYPES)],
            'status'            => ['sometimes', Rule::in(self::STATUSES)],
            'start_date'        => 'nullable|date',
            'end_date'          => 'nullable|date',
            'signed'            => 'nullable|boolean',
            'signed_by'         => 'nullable|string|max:255',
            'signed_at'         => 'nullable|date',
            'current_milestone' => 'nullable|string|max:150',
            'progress'          => 'nullable|integer|min:0|max:100',
            'notes'             => 'nullable|string|max:3000',
        ]);

        // Auto-fill service name from linked Service or Package on update
        if (array_key_exists('service_id', $data) && ! empty($data['service_id']) && empty($data['service'])) {
            $svc = Service::find($data['service_id']);
            if ($svc) $data['service'] = $svc->name;
        } elseif (array_key_exists('package_id', $data) && ! empty($data['package_id']) && empty($data['service'])) {
            $pkg = \App\Models\ServicePackage::find($data['package_id']);
            if ($pkg) $data['service'] = $pkg->name;
        }

        // Capture original status before update (for change-detection below)
        $oldStatus = $contract->status;

        $contract->update($data);
        $contract->refresh()->load(['assignedUser:id,name,avatar', 'serviceModel:id,name', 'package:id,name,price,duration']);

        // ── If contract has no invoice yet, create one now ─────────────────────
        if ($contract->invoices()->count() === 0 && $contract->value > 0) {
            try {
                $startDate = $contract->start_date ? Carbon::parse($contract->start_date) : now();
                $dueDate   = match($contract->contract_type) {
                    'monthly'  => $startDate->copy()->addMonth(),
                    'retainer' => $startDate->copy()->addMonth(),
                    default    => $startDate->copy()->addDays(14),
                };

                CrmInvoice::create([
                    'crm_contract_id' => $contract->id,
                    'crm_client_id'   => $contract->crm_client_id,
                    'service_id'      => $contract->service_id,
                    'package_id'      => $contract->package_id,
                    'invoice_number'  => CrmInvoice::nextNumber(),
                    'client_name'     => $contract->client_name,
                    'service'         => $contract->service,
                    'amount'          => $contract->value,
                    'tax_amount'      => 0,
                    'total_amount'    => $contract->value,
                    'currency'        => $contract->currency ?? 'USD',
                    'status'          => 'draft',
                    'issue_date'      => $startDate->toDateString(),
                    'due_date'        => $dueDate->toDateString(),
                    'notes'           => 'Auto-generated from contract: ' . $contract->title,
                    'created_by'      => Auth::id(),
                ]);
            } catch (\Exception $e) {
                Log::error('Auto-invoice (update) failed for contract #' . $contract->id . ': ' . $e->getMessage());
            }
        }

        // Reload invoices relation so invoices_summary is up to date
        $contract->load('invoices');

        ActivityLog::record('updated', $contract, $before, $contract->fresh()->toArray());

        return response()->json($this->format($contract));
    }

    // DELETE /api/crm/contracts/{contract}
    public function destroy(CrmContract $contract)
    {
        $before = $contract->toArray();

        if ($contract->file_path) {
            Storage::disk('public')->delete($contract->file_path);
        }
        $contract->delete();

        ActivityLog::record('deleted', $contract, $before);

        return response()->json(['message' => 'Contract deleted.']);
    }

    // POST /api/crm/contracts/{contract}/generate-invoice
    // Manually (re-)generate a draft invoice for any contract that has none yet.
    public function generateInvoice(CrmContract $contract)
    {
        if ($contract->invoices()->count() > 0) {
            return response()->json([
                'message' => 'This contract already has an invoice.',
                'invoice' => $contract->invoices()->latest()->first(),
            ], 409);
        }

        if (($contract->value ?? 0) <= 0) {
            return response()->json([
                'message' => 'Contract value must be greater than 0 to generate an invoice.',
            ], 422);
        }

        try {
            $startDate = $contract->start_date ? Carbon::parse($contract->start_date) : now();
            $dueDate   = match($contract->contract_type) {
                'monthly'  => $startDate->copy()->addMonth(),
                'retainer' => $startDate->copy()->addMonth(),
                default    => $startDate->copy()->addDays(14),
            };

            $invoice = CrmInvoice::create([
                'crm_contract_id' => $contract->id,
                'crm_client_id'   => $contract->crm_client_id,
                'service_id'      => $contract->service_id,
                'package_id'      => $contract->package_id,
                'invoice_number'  => CrmInvoice::nextNumber(),
                'client_name'     => $contract->client_name,
                'service'         => $contract->service,
                'amount'          => $contract->value,
                'tax_amount'      => 0,
                'total_amount'    => $contract->value,
                'currency'        => $contract->currency ?? 'USD',
                'status'          => 'draft',
                'issue_date'      => $startDate->toDateString(),
                'due_date'        => $dueDate->toDateString(),
                'notes'           => 'Generated from contract: ' . $contract->title,
                'created_by'      => Auth::id(),
            ]);

            return response()->json([
                'message' => 'Invoice generated successfully.',
                'invoice' => $invoice,
            ], 201);
        } catch (\Exception $e) {
            Log::error('Manual generate-invoice failed for contract #' . $contract->id . ': ' . $e->getMessage());
            return response()->json(['message' => 'Failed to generate invoice: ' . $e->getMessage()], 500);
        }
    }

    // POST /api/crm/contracts/{contract}/upload
    public function upload(Request $request, CrmContract $contract)
    {
        $request->validate([
            'file' => 'required|file|mimes:pdf,doc,docx|max:10240',
        ]);

        if ($contract->file_path) {
            Storage::disk('public')->delete($contract->file_path);
        }

        $path = $request->file('file')->store("crm/contracts/{$contract->id}", 'public');
        $contract->update(['file_path' => $path]);

        return response()->json([
            'file_path' => $path,
            'file_url'  => Storage::disk('public')->url($path),
        ]);
    }

    private function format(CrmContract $c): array
    {
        $arr = $c->toArray();
        $arr['file_url']       = $c->file_url;
        $arr['days_remaining'] = $c->days_remaining;
        $arr['assigned_user']  = $c->assignedUser
            ? ['id' => $c->assignedUser->id, 'name' => $c->assignedUser->name, 'avatar' => $c->assignedUser->avatar]
            : null;
        $arr['service_data'] = $c->serviceModel
            ? ['id' => $c->serviceModel->id, 'name' => $c->serviceModel->name,
               'pricing_type' => $c->serviceModel->pricing_type,
               'pricing_amount' => (float) $c->serviceModel->pricing_amount]
            : null;
        $arr['package_data'] = $c->package
            ? ['id' => $c->package->id, 'name' => $c->package->name,
               'price' => (float) $c->package->price,
               'duration' => $c->package->duration]
            : null;
        // Invoice summary – expose linked invoices so the UI can show status
        $invoices = $c->relationLoaded('invoices') ? $c->invoices : $c->invoices()->get();
        $arr['invoices_summary'] = $invoices->map(fn($i) => [
            'id'             => $i->id,
            'invoice_number' => $i->invoice_number,
            'status'         => $i->status,
            'total_amount'   => (float) $i->total_amount,
            'due_date'       => $i->due_date ? (string) $i->due_date : null,
        ])->values()->toArray();
        return $arr;
    }
}
