<?php

namespace App\Http\Controllers\Api\Crm;

use App\Http\Controllers\Controller;
use App\Models\CrmInvoice;
use App\Models\CrmInvoiceItem;
use App\Models\Service;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class InvoiceController extends Controller
{
    private const STATUSES = ['draft', 'sent', 'pending', 'paid', 'overdue', 'cancelled'];

    // GET /api/crm/services  (proxy – returns active services for dropdowns)
    public function services()
    {
        $services = Service::where('is_active', true)
            ->with(['packages:id,name,price,duration'])
            ->orderBy('category')
            ->orderBy('name')
            ->get(['id', 'name', 'category', 'pricing_type', 'pricing_amount']);

        return response()->json(['data' => $services->map(fn($s) => [
            'id'             => $s->id,
            'name'           => $s->name,
            'category'       => $s->category,
            'pricing_type'   => $s->pricing_type,
            'pricing_amount' => (float) $s->pricing_amount,
            'packages'       => $s->packages->map(fn($p) => [
                'id'       => $p->id,
                'name'     => $p->name,
                'price'    => (float) $p->price,
                'duration' => $p->duration,
            ])->values(),
        ])]);
    }

    // GET /api/crm/packages  (returns active service packages for dropdowns)
    public function packages()
    {
        $packages = \App\Models\ServicePackage::where('is_active', true)
            ->with(['services:id,name,category,pricing_type,pricing_amount'])
            ->orderBy('name')
            ->get(['id', 'name', 'description', 'price', 'duration', 'is_popular']);

        return response()->json(['data' => $packages->map(fn($p) => [
            'id'          => $p->id,
            'name'        => $p->name,
            'description' => $p->description,
            'price'       => (float) $p->price,
            'duration'    => $p->duration,
            'is_popular'  => (bool) $p->is_popular,
            'services'    => $p->services->map(fn($s) => [
                'id'       => $s->id,
                'name'     => $s->name,
                'category' => $s->category,
            ])->values(),
        ])]);
    }

    // GET /api/crm/invoices
    public function index(Request $request)
    {
        $query = CrmInvoice::with(['items', 'serviceModel:id,name,pricing_type,pricing_amount', 'contract:id,title'])
            ->whereNull('deleted_at');

        if ($request->filled('search')) {
            $s = $request->search;
            $query->where(fn($q) =>
                $q->where('client_name', 'like', "%$s%")
                  ->orWhere('invoice_number', 'like', "%$s%")
                  ->orWhere('service', 'like', "%$s%")
            );
        }
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('client')) {
            $query->where('client_name', 'like', "%{$request->client}%");
        }

        // ─── Auto-flag overdue invoices ────────────────────────────────
        CrmInvoice::whereNotIn('status', ['paid', 'cancelled', 'overdue'])
            ->where('due_date', '<', now()->toDateString())
            ->whereNull('deleted_at')
            ->update(['status' => 'overdue']);

        // ─── Stats ───────────────────────────────────────────────────────
        $stats = [
            'total_invoices' => CrmInvoice::whereNull('deleted_at')->count(),
            'paid'           => (float) CrmInvoice::where('status', 'paid')->whereNull('deleted_at')->sum('total_amount'),
            'pending'        => (float) CrmInvoice::where('status', 'pending')->whereNull('deleted_at')->sum('total_amount'),
            'sent'           => (float) CrmInvoice::where('status', 'sent')->whereNull('deleted_at')->sum('total_amount'),
            'overdue'        => (float) CrmInvoice::where('status', 'overdue')->whereNull('deleted_at')->sum('total_amount'),
            'draft'          => (float) CrmInvoice::where('status', 'draft')->whereNull('deleted_at')->sum('total_amount'),
        ];

        // ─── Monthly revenue (last 6 months) ────────────────────────────
        $monthly = CrmInvoice::selectRaw("DATE_FORMAT(issue_date,'%Y-%m') as month,
                SUM(total_amount) as revenue,
                SUM(CASE WHEN status='paid' THEN total_amount ELSE 0 END) as collected")
            ->whereNull('deleted_at')
            ->where('issue_date', '>=', now()->startOfMonth()->subMonthsNoOverflow(6))
            ->groupByRaw("DATE_FORMAT(issue_date,'%Y-%m')")
            ->orderBy('month')
            ->get();

        $perPage  = min((int) $request->get('per_page', 25), 100);
        $invoices = $query->orderByRaw("FIELD(status,'overdue','pending','sent','draft','paid','cancelled')")
                          ->orderByDesc('due_date')
                          ->paginate($perPage);

        return response()->json([
            'stats'          => $stats,
            'monthly_revenue' => $monthly,
            'invoices'       => $invoices->map(fn($i) => $this->format($i)),
            'meta'           => [
                'current_page' => $invoices->currentPage(),
                'last_page'    => $invoices->lastPage(),
                'per_page'     => $invoices->perPage(),
                'total'        => $invoices->total(),
            ],
        ]);
    }

    // GET /api/crm/invoices/{invoice}
    public function show(CrmInvoice $invoice)
    {
        $invoice->load(['items', 'serviceModel:id,name', 'createdBy:id,name']);
        return response()->json($this->format($invoice));
    }

    // POST /api/crm/invoices
    public function store(Request $request)
    {
        $data = $request->validate([
            'crm_contract_id' => 'nullable|exists:crm_contracts,id',
            'crm_client_id'   => 'nullable|exists:crm_clients,id',
            'crm_lead_id'     => 'nullable|exists:crm_leads,id',
            'service_id'      => 'nullable|exists:services,id',
            'package_id'      => 'nullable|exists:service_packages,id',
            'client_name'     => 'required|string|max:255',
            'service'         => 'nullable|string|max:150',
            'amount'          => 'required|numeric|min:0',
            'tax_amount'      => 'nullable|numeric|min:0',
            'currency'        => 'nullable|string|max:10',
            'status'          => ['nullable', Rule::in(self::STATUSES)],
            'issue_date'      => 'required|date',
            'due_date'        => 'required|date|after_or_equal:issue_date',
            'notes'           => 'nullable|string|max:3000',
            'items'           => 'nullable|array',
            'items.*.description' => 'required|string|max:255',
            'items.*.quantity'    => 'required|numeric|min:0',
            'items.*.unit_price'  => 'required|numeric|min:0',
        ]);

        $taxAmount = $data['tax_amount'] ?? 0;
        $total     = $data['amount'] + $taxAmount;

        // Resolve service name from linked Service or Package record
        $serviceName = $data['service'] ?? null;
        if (! empty($data['service_id'])) {
            $svc = Service::find($data['service_id']);
            if ($svc) $serviceName = $serviceName ?? $svc->name;
        } elseif (! empty($data['package_id'])) {
            $pkg = \App\Models\ServicePackage::find($data['package_id']);
            if ($pkg) $serviceName = $serviceName ?? $pkg->name;
        }

        DB::beginTransaction();
        try {
            $invoice = CrmInvoice::create([
                'crm_contract_id' => $data['crm_contract_id'] ?? null,
                'crm_client_id'   => $data['crm_client_id']   ?? null,
                'crm_lead_id'     => $data['crm_lead_id']     ?? null,
                'service_id'      => $data['service_id']      ?? null,
                'package_id'      => $data['package_id']      ?? null,
                'invoice_number'  => CrmInvoice::nextNumber(),
                'client_name'     => $data['client_name'],
                'service'         => $serviceName,
                'amount'          => $data['amount'],
                'tax_amount'      => $taxAmount,
                'total_amount'    => $total,
                'currency'        => $data['currency'] ?? 'USD',
                'status'          => $data['status'] ?? 'draft',
                'issue_date'      => $data['issue_date'],
                'due_date'        => $data['due_date'],
                'notes'           => $data['notes'] ?? null,
                'created_by'      => $request->user()->id,
            ]);

            foreach (($data['items'] ?? []) as $idx => $item) {
                $itemTotal = $item['quantity'] * $item['unit_price'];
                $invoice->items()->create([
                    'description' => $item['description'],
                    'quantity'    => $item['quantity'],
                    'unit_price'  => $item['unit_price'],
                    'total'       => $itemTotal,
                    'sort_order'  => $idx,
                ]);
            }

            DB::commit();
        } catch (\Throwable $e) {
            DB::rollBack();
            throw $e;
        }

        $invoice->load('items');
        return response()->json($this->format($invoice), 201);
    }

    // PUT /api/crm/invoices/{invoice}
    public function update(Request $request, CrmInvoice $invoice)
    {
        $data = $request->validate([
            'client_name'  => 'sometimes|string|max:255',
            'service_id'   => 'nullable|exists:services,id',
            'package_id'   => 'nullable|exists:service_packages,id',
            'service'      => 'nullable|string|max:150',
            'amount'       => 'sometimes|numeric|min:0',
            'tax_amount'   => 'nullable|numeric|min:0',
            'currency'     => 'nullable|string|max:10',
            'status'       => ['sometimes', Rule::in(self::STATUSES)],
            'issue_date'   => 'sometimes|date',
            'due_date'     => 'sometimes|date',
            'paid_date'    => 'nullable|date',
            'notes'        => 'nullable|string|max:3000',
        ]);

        // Resolve service name when service_id or package_id changes
        if (array_key_exists('service_id', $data) && ! empty($data['service_id'])) {
            $svc = Service::find($data['service_id']);
            if ($svc && empty($data['service'])) {
                $data['service'] = $svc->name;
            }
        } elseif (array_key_exists('package_id', $data) && ! empty($data['package_id'])) {
            $pkg = \App\Models\ServicePackage::find($data['package_id']);
            if ($pkg && empty($data['service'])) {
                $data['service'] = $pkg->name;
            }
        }

        if (isset($data['amount']) || isset($data['tax_amount'])) {
            $amount    = $data['amount']     ?? $invoice->amount;
            $tax       = $data['tax_amount'] ?? $invoice->tax_amount;
            $data['total_amount'] = $amount + $tax;
        }

        // Auto-set paid_date when marking as paid
        if (($data['status'] ?? '') === 'paid' && ! $invoice->paid_date) {
            $data['paid_date'] = now()->toDateString();
        }

        $invoice->update($data);
        $invoice->refresh()->load(['items', 'serviceModel:id,name']);

        return response()->json($this->format($invoice));
    }

    // DELETE /api/crm/invoices/{invoice}
    public function destroy(CrmInvoice $invoice)
    {
        $invoice->delete();
        return response()->json(['message' => 'Invoice deleted.']);
    }

    // POST /api/crm/invoices/{invoice}/send
    public function send(CrmInvoice $invoice)
    {
        if (! in_array($invoice->status, ['draft'])) {
            return response()->json(['message' => 'Only draft invoices can be sent.'], 422);
        }
        $invoice->update(['status' => 'sent']);
        return response()->json($this->format($invoice->refresh()));
    }

    // POST /api/crm/invoices/{invoice}/mark-paid
    public function markPaid(Request $request, CrmInvoice $invoice)
    {
        $data = $request->validate(['paid_date' => 'nullable|date']);
        $invoice->update([
            'status'    => 'paid',
            'paid_date' => $data['paid_date'] ?? now()->toDateString(),
        ]);
        return response()->json($this->format($invoice->refresh()));
    }

    private function format(CrmInvoice $i): array
    {
        $arr = $i->toArray();
        $arr['file_url']       = $i->file_url;
        $arr['is_overdue']     = $i->is_overdue;
        $arr['contract_title'] = $i->contract ? $i->contract->title : null;
        $svc = $i->relationLoaded('serviceModel') ? $i->serviceModel : null;
        $arr['service_data']   = $svc
            ? ['id' => $svc->id, 'name' => $svc->name,
               'pricing_type' => $svc->pricing_type,
               'pricing_amount' => (float) $svc->pricing_amount]
            : null;
        $pkg = $i->relationLoaded('package') ? $i->package : null;
        $arr['package_data'] = $pkg
            ? ['id' => $pkg->id, 'name' => $pkg->name,
               'price' => (float) $pkg->price,
               'duration' => $pkg->duration]
            : null;
        return $arr;
    }
}
