<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Admin\NotificationController;
use App\Http\Controllers\Controller;
use App\Models\CrmClient;
use App\Models\CrmContract;
use App\Models\CrmInvoice;
use App\Models\CrmInvoiceItem;
use App\Models\ContractPeriod;
use App\Models\CreditCatalogue;
use App\Models\CreditTopupRequest;
use App\Models\ProdDeliverable;
use App\Models\ProdRequestInbox;
use App\Models\Project;
use App\Models\Service;
use App\Constants\CreditFlow;
use App\Models\ServiceRequestField;
use App\Models\ServiceCategory;
use App\Models\ProdTaskAttachment;
use App\Models\Role;
use App\Models\User;
use App\Models\VideoProduction;
use App\Support\WorkStatus;
use Illuminate\Http\Request;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class ClientPortalController extends Controller
{
    /**
     * Resolve the CRM client for the authenticated user.
     * Checks primary user_id link first, then the multi-user pivot.
     */
    private function resolveClient($user): ?\App\Models\CrmClient
    {
        // Primary link: the client row where user_id = this user
        $client = \App\Models\CrmClient::where('user_id', $user->id)->first();

        // Fallback: multi-user pivot (additional portal users for a company)
        if (!$client) {
            $access = \App\Models\ClientPortalUser::where('user_id', $user->id)->with('client')->first();
            $client = $access?->client;
        }

        return $client;
    }

    /**
     * Monthly contracts must NOT be auto-generated in advance.
     * Contracts are created dynamically ONLY when a client or staff submits a request
     * with an actual due date for that month (handled in submitRequest()).
     */
    private function ensureMonthlyContracts($client): void
    {
        // No-op: Do not auto-generate empty months. Months come in only when requests have due dates.
        return;
    }

    // ──────────────────────────────────────────────────────────────────────
    // STAFF-SIDE: Generate / refresh a portal invite for a CRM client
    //   POST /work/projects/crm-clients/{clientId}/generate-invite
    // Returns the magic-link token and portal URL.
    // Also ensures the client has an associated login user account.
    // ──────────────────────────────────────────────────────────────────────
    public function generateInvite(int $clientId)
    {
        $client = CrmClient::findOrFail($clientId);

        // ── 1. Generate a fresh portal token (valid for 90 days) ──────────
        $token     = Str::random(48);
        $expiresAt = now()->addDays(90);

        $client->update([
            'portal_token'            => hash('sha256', $token),
            'portal_token_expires_at' => $expiresAt,
        ]);

        // ── 2. Ensure a user account exists for this client ───────────────
        $user = $client->user;
        if (!$user && $client->email) {
            $password = Str::random(12);
            $user = User::create([
                'name'     => $client->contact_name ?? $client->company_name,
                'email'    => $client->email,
                'password' => Hash::make($password),
            ]);
            // Auto-assign client role
            $clientRole = Role::where('slug', 'client')->first();
            if ($clientRole) $user->roles()->attach($clientRole);
            $client->update(['user_id' => $user->id]);
        }

        $portalUrl = config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:5000'))
            . '/client-portal?token=' . $token;

        return response()->json([
            'success'    => true,
            'token'      => $token,
            'portal_url' => $portalUrl,
            'expires_at' => $expiresAt->toDateTimeString(),
            'client'     => [
                'id'           => $client->id,
                'company_name' => $client->company_name,
                'contact_name' => $client->contact_name,
                'email'        => $client->email,
                'has_account'  => (bool) $client->user_id,
                'telegram_chat_id' => $client->telegram_chat_id,
            ],
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // PUBLIC: Client authenticates via the magic-link token
    //   POST /client-portal/auth
    //   body: { token: string }
    // Returns a Sanctum token scoped to the client's user account.
    // ──────────────────────────────────────────────────────────────────────
    public function auth(Request $request)
    {
        // ── Path A: email + password login ────────────────────────────────
        if ($request->filled('email') && $request->filled('password')) {
            $request->validate([
                'email'    => 'required|email',
                'password' => 'required|string',
            ]);

            $user = User::where('email', $request->email)->first();

            if (!$user || !\Illuminate\Support\Facades\Hash::check($request->password, $user->password)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid email or password.',
                ], 401);
            }

            $client = $this->resolveClient($user);

            if (!$client) {
                return response()->json([
                    'success' => false,
                    'message' => 'No client profile linked to this account.',
                ], 403);
            }

            $sanctumToken = $user->createToken('client-portal', ['client-portal'])->plainTextToken;

            return response()->json([
                'success'      => true,
                'access_token' => $sanctumToken,
                'token_type'   => 'Bearer',
                'client'       => [
                    'id'               => $client->id,
                    'company_name'     => $client->company_name,
                    'contact_name'     => $client->contact_name,
                    'email'            => $client->email,
                    'telegram_chat_id' => $client->telegram_chat_id,
                ],
            ]);
        }

        // ── Path B: magic-link token login ────────────────────────────────
        $request->validate(['token' => 'required|string']);

        $hashed = hash('sha256', $request->token);
        $client = CrmClient::where('portal_token', $hashed)
            ->where('portal_token_expires_at', '>', now())
            ->first();

        if (!$client) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid or expired access link.',
            ], 401);
        }

        // Ensure the client has a linked user
        if (!$client->user_id || !$client->user) {
            // Auto-create a stub user if there's an email
            if ($client->email) {
                $user = User::firstOrCreate(
                    ['email' => $client->email],
                    [
                        'name'     => $client->contact_name ?? $client->company_name,
                        'password' => Hash::make(Str::random(16)),
                    ]
                );
                $client->update(['user_id' => $user->id]);
                $client->refresh();
            } else {
                return response()->json([
                    'success' => false,
                    'message' => 'No user account linked to this client.',
                ], 422);
            }
        }

        $user = $client->user;

        $sanctumToken = $user->createToken('client-portal', ['client-portal'])->plainTextToken;

        return response()->json([
            'success'      => true,
            'access_token' => $sanctumToken,
            'token_type'   => 'Bearer',
            'client'       => [
                'id'           => $client->id,
                'company_name' => $client->company_name,
                'contact_name' => $client->contact_name,
                'email'        => $client->email,
                'telegram_chat_id' => $client->telegram_chat_id,
            ],
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT AUTH: Get signed-in client's profile + projects
    //   GET /client-portal/me
    // ──────────────────────────────────────────────────────────────────────
    public function me(Request $request)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);

        if (!$client) {
            return response()->json(['success' => false, 'message' => 'Client record not found.'], 404);
        }

        $this->ensureMonthlyContracts($client);

        $projects = Project::with([
                'tasks:id,project_id,title,task_type,status,priority,progress,due_date,assigned_to_name',
            ])
            ->where('crm_client_id', $client->id)
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($p) {
                $portalTasks = $p->tasks->map(function ($t) {
                    $status = str_replace('-', '_', (string) ($t->status ?? 'pending'));
                    if ($status === 'done') {
                        $status = 'completed';
                    }
                    if ($status === 'in_progress') {
                        $status = 'in-progress';
                    }

                    return [
                        'id'               => $t->id,
                        'title'            => $t->title,
                        'task_type'        => $t->task_type,
                        'status'           => $status,
                        'priority'         => $t->priority,
                        'progress'         => $t->progress,
                        'due_date'         => $t->due_date?->toDateString(),
                        'assigned_to_name' => $t->assigned_to_name,
                    ];
                });

                return [
                    'id'             => $p->id,
                    'name'           => $p->name,
                    'description'    => $p->description,
                    'type'           => $p->type,
                    'status'         => $p->status,
                    'contract_start' => $p->contract_start?->toDateString(),
                    'contract_end'   => $p->contract_end?->toDateString(),
                    'monthly_revenue'=> $p->monthly_revenue,
                    'total_budget'   => $p->total_budget,
                    'spent'          => $p->spent,
                    'budget_pct'     => $p->total_budget > 0
                        ? round(($p->spent / $p->total_budget) * 100)
                        : 0,
                    'tasks'          => $portalTasks,
                    'task_stats' => [
                        'total'       => $portalTasks->count(),
                        'pending'     => $portalTasks->where('status', 'pending')->count(),
                        'in_progress' => $portalTasks->where('status', 'in-progress')->count(),
                        'review'      => $portalTasks->where('status', 'review')->count(),
                        'completed'   => $portalTasks->where('status', 'completed')->count(),
                    ],
                ];
            });

        // ── Contracts: what packages/services the client is contracted for ──
        $contracts = \App\Models\CrmContract::where('crm_client_id', $client->id)
            ->whereIn('status', ['active', 'pending', 'completed', 'expired', 'cancelled'])
            ->with([
                'serviceModel:id,name,category',
                'package:id,name,description',
                'package.services:id,name,category',
            ])
            ->orderByRaw("CASE status WHEN 'active' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END")
            ->orderBy('start_date', 'desc')
            ->get()
            ->map(fn ($c) => [
                'id'            => $c->id,
                'title'         => $c->title,
                'service'       => $c->service,
                'service_name'  => $c->serviceModel?->name,
                'package_name'  => $c->package?->name,
                'contract_type' => $c->contract_type,
                'status'        => $c->status,
                'start_date'    => $c->start_date?->toDateString(),
                'end_date'      => $c->end_date?->toDateString(),
                'value'         => (float) $c->value,
                'currency'      => $c->currency,
                'progress'      => $c->progress,
                // All individual services included in this package
                'services'      => $c->package
                    ? $c->package->services->map(fn ($s) => [
                        'id'       => $s->id,
                        'name'     => $s->name,
                        'category' => $s->category,
                    ])->values()
                    : ($c->serviceModel ? [[
                        'id'       => $c->serviceModel->id,
                        'name'     => $c->serviceModel->name,
                        'category' => $c->serviceModel->category,
                    ]] : []),
            ]);

        return response()->json([
            'success' => true,
            'client'  => [
                'id'           => $client->id,
                'company_name' => $client->company_name,
                'contact_name' => $client->contact_name,
                'email'        => $client->email,
                'telegram_chat_id' => $client->telegram_chat_id,
            ],
            'projects'  => $projects,
            'contracts' => $contracts,
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT AUTH: Submit a new single-service request from the client portal.
    //   POST /client-portal/request
    //   body: { service_id, title, description?, type?, priority?, due_date }
    // Auto groups by due month:
    //   - reuses or creates contract: "{client_name}_{Month YYYY}"
    //   - reuses or creates monthly invoice under that contract
    //   - appends one invoice line item for the selected service
    // Creates a ProdRequestInbox entry so the PM team sees it immediately.
    // ──────────────────────────────────────────────────────────────────────
    public function submitRequest(Request $request)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);

        if (!$client) {
            return response()->json(['success' => false, 'message' => 'Client record not found.'], 404);
        }

        $validator = Validator::make($request->all(), [
            'crm_contract_id' => 'nullable|exists:crm_contracts,id',
            'billing_route'   => 'nullable|in:single,contract',
            'service_id'      => 'required|integer|exists:services,id',
            'title'           => 'required|string|max:255',
            'description'     => 'nullable|string',
            'notes'           => 'nullable|string|max:10000',
            'type'            => 'nullable|string|max:30',
            'priority'        => 'nullable|in:low,medium,high',
            'due_date'        => 'required|date',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors'  => $validator->errors(),
            ], 422);
        }

        $service = Service::where('is_active', true)->find($request->integer('service_id'));
        if (!$service) {
            return response()->json([
                'success' => false,
                'message' => 'Selected service is not available.',
            ], 422);
        }

        $due = \Carbon\Carbon::parse($request->input('due_date'));
        if ($due->isSunday()) {
            return response()->json([
                'success' => false,
                'message' => 'Sunday cannot be selected as a due date. Please choose a weekday.',
            ], 422);
        }
        $dueStr = $due->toDateString();
        $bookingCount = ProdRequestInbox::whereNotIn('status', ['rejected', 'cancelled'])
            ->whereNull('deleted_at')
            ->whereDate('due_date', $dueStr)
            ->count();

        if ($bookingCount >= 5) {
            return response()->json([
                'success' => false,
                'message' => '⚠ This due date has already reached the maximum limit of 5 requests. Please choose another available date.',
            ], 422);
        }

        $monthLabel = $due->format('F Y');
        $contractTitle = $client->company_name . '_' . $monthLabel;
        $monthStart = $due->copy()->startOfMonth()->toDateString();
        $monthEnd = $due->copy()->endOfMonth()->toDateString();

        $selectedContractId = $request->integer('crm_contract_id') ?: null;
        // When the client explicitly chose "Single Service" billing and no explicit contract was provided,
        // skip the purchased-contract fallback so the request is not silently attached to their contract.
        $forceSingle = $request->input('billing_route') === 'single' && !$selectedContractId;

        try {
            $result = DB::transaction(function () use ($request, $user, $client, $service, $contractTitle, $monthLabel, $monthStart, $monthEnd, $due, $selectedContractId, $forceSingle) {
            $includedServiceFilter = function ($q) use ($service) {
                $q->where('service_id', $service->id)
                  ->orWhereHas('package.services', fn ($sq) => $sq->where('services.id', $service->id));
            };

            // Preferred flow: attach delivery request to an existing purchased contract
            // that already includes the selected service.
            $contract = null;
            if ($selectedContractId) {
                $contract = CrmContract::where('id', $selectedContractId)
                    ->where('crm_client_id', $client->id)
                    ->whereIn('status', ['active', 'pending'])
                    ->first();

                if (!$contract) {
                    throw new HttpResponseException(response()->json([
                        'success' => false,
                        'message' => 'Selected contract is unavailable for this request.',
                    ], 422));
                }
            }

            // Only fall back to a purchased contract when the client has NOT explicitly chosen
            // "Single Service" billing. Without this guard the backend would silently attach
            // single-service requests to any active contract the client owns.
            if (!$contract && !$forceSingle) {
                $contract = CrmContract::where('crm_client_id', $client->id)
                    ->whereNotNull('package_id')
                    ->whereIn('status', ['active', 'pending'])
                    ->where($includedServiceFilter)
                    ->orderByRaw("CASE status WHEN 'active' THEN 0 ELSE 1 END")
                    ->orderByDesc('start_date')
                    ->orderByDesc('id')
                    ->first();
            }

            $usingPurchasedContract = (bool) ($contract && $contract->package_id !== null && !$forceSingle);

            // Fallback flow: if no purchased contract includes this service,
            // use the existing auto-grouped monthly single-service contract.
            if (!$contract) {
                $contract = CrmContract::where('crm_client_id', $client->id)
                    ->where('title', $contractTitle)
                    ->whereIn('status', ['active', 'pending'])
                    ->first();

                if (!$contract) {
                    $contract = CrmContract::create([
                        'crm_client_id' => $client->id,
                        'service_id'    => $service->id,
                        'client_name'   => $client->company_name,
                        'title'         => $contractTitle,
                        'service'       => 'Single Services',
                        'value'         => 0,
                        'currency'      => 'USD',
                        'contract_type' => 'monthly',
                        'status'        => 'active',
                        'start_date'    => $monthStart,
                        'end_date'      => $monthEnd,
                        'notes'         => 'Auto-created monthly single-service contract from client portal requests.',
                        'progress'      => 0,
                        'signed'        => true,
                        'signed_by'     => $client->company_name,
                        'signed_at'     => now(),
                    ]);
                }
            }

            // Prevent duplicate requests for the same service/title/date within the same monthly contract.
            $duplicate = ProdRequestInbox::where('crm_contract_id', $contract->id)
                ->where('service_id', $service->id)
                ->whereDate('due_date', $due->toDateString())
                ->whereRaw('LOWER(title) = ?', [mb_strtolower(trim((string) $request->input('title')))])
                ->whereNotIn('status', ['rejected', 'cancelled'])
                ->whereNull('deleted_at')
                ->exists();

            if ($duplicate) {
                throw new HttpResponseException(response()->json([
                    'success' => false,
                    'message' => 'A similar request already exists for this service and due date in the same monthly contract.',
                ], 409));
            }

            $invoice = null;
            if (!$usingPurchasedContract) {
                // Each single-service request gets its own dedicated invoice.
                $linePrice   = (float) ($service->pricing_amount ?? 0);
                $invoiceLabel = $service->name . ' — ' . $due->format('d M Y');

                $invoice = CrmInvoice::create([
                    'crm_contract_id' => $contract->id,
                    'crm_client_id'   => $client->id,
                    'service_id'      => $service->id,
                    'package_id'      => null,
                    'invoice_number'  => CrmInvoice::nextNumber(),
                    'client_name'     => $client->company_name,
                    'service'         => $invoiceLabel,
                    'amount'          => $linePrice,
                    'tax_amount'      => 0,
                    'total_amount'    => $linePrice,
                    'currency'        => 'USD',
                    'status'          => 'pending',
                    'issue_date'      => now()->toDateString(),
                    'due_date'        => $due->toDateString(),
                    'notes'           => 'Single service request from client portal.',
                    'created_by'      => null,
                ]);

                CrmInvoiceItem::create([
                    'crm_invoice_id' => $invoice->id,
                    'description'    => $service->name . ' (Due ' . $due->format('d M Y') . ')',
                    'quantity'       => 1,
                    'unit_price'     => $linePrice,
                    'total'          => $linePrice,
                    'sort_order'     => 0,
                ]);

                // Keep the contract value updated as the running total of all
                // single-service invoices under this monthly container contract.
                $contractTotal = (float) CrmInvoice::where('crm_contract_id', $contract->id)
                    ->whereNotIn('status', ['cancelled'])
                    ->sum('total_amount');
                $contract->update([
                    'value'      => $contractTotal,
                    'service_id' => $contract->service_id ?: $service->id,
                    'start_date' => $contract->start_date ?: $monthStart,
                    'end_date'   => $contract->end_date ?: $monthEnd,
                ]);
            }

            $item = ProdRequestInbox::create([
                'crm_contract_id' => $contract->id,
                'crm_invoice_id'  => $invoice?->id,
                'service_id'      => $service->id,
                'title'           => $request->title,
                'type'            => $request->input('type', 'other'),
                'description'     => $request->description,
                'status'          => 'new',
                'priority'        => $request->input('priority', 'medium'),
                'due_date'        => $due->toDateString(),
                'source'          => 'client_portal',
                'requested_by'    => $client->company_name . ' (' . ($client->contact_name ?? $user->name) . ')',
                'notes'           => $request->input('notes'),
            ]);

            // Deduct credits immediately when the client uses a credit-based package contract.
            $contract->loadMissing('package');
            if ($usingPurchasedContract && $contract->package && (int)($contract->package->monthly_credits ?? 0) > 0) {
                $period         = ContractPeriod::resolvePeriodForDate($contract, $due->toDateString(), 15, true);

                // Ensure credits_allocated is seeded from the package (mirrors autoDeductForPeriod).
                $monthlyCredits = (int)($contract->package->monthly_credits ?? 0);
                if ($period->credits_allocated === 0 && $monthlyCredits > 0) {
                    $period->update(['credits_allocated' => $monthlyCredits]);
                    $period->refresh();
                }

                // Resolve CreditCatalogue: service_id → exact name → partial name
                $catId = CreditCatalogue::where('service_id', $service->id)->where('is_active', true)->value('id');
                if (!$catId) {
                    $catId = CreditCatalogue::where('is_active', true)
                        ->whereRaw('LOWER(TRIM(name)) = LOWER(TRIM(?))', [$service->name])
                        ->value('id');
                }
                if (!$catId) {
                    $catId = CreditCatalogue::where('is_active', true)
                        ->where(function ($q) use ($service) {
                            $q->whereRaw('LOWER(name) LIKE ?', ['%' . strtolower($service->name) . '%'])
                              ->orWhereRaw('LOWER(?) LIKE CONCAT(\'%\', LOWER(name), \'%\')', [$service->name]);
                        })->value('id');
                }

                $catalogue  = $catId ? CreditCatalogue::find($catId) : null;
                $creditCost = (int) round((float) ($service->pricing_amount ?? 0));
                if (!$creditCost && $catalogue) {
                    $creditCost = (int) ($catalogue->credit_cost ?? 0);
                }

                if ($creditCost > 0) {
                    $reqDate = now()->toDateString();
                    $reservation = ProdDeliverable::create([
                        'crm_contract_id'    => $contract->id,
                        'contract_period_id' => $period->id,
                        'catalogue_id'       => $catalogue?->id,
                        'service_id'         => $service->id,
                        'name'               => $request->title,
                        'type'               => $request->input('type', 'other'),
                        'status'             => 'pending',
                        'due_date'           => $due->toDateString(),
                        'request_date'       => $reqDate,
                        'requested_by'       => 'client',
                        'credit_cost'        => $creditCost,
                        'deduct_type'        => $catalogue?->deduct_type ?? CreditFlow::DEDUCT_ON_REQUEST,
                        'credits_deducted'   => true,
                        'notes'              => $item->description,
                    ]);
                    $item->update(['converted_deliverable_id' => $reservation->id]);
                }

                // Track income for package-based requests so finance sees revenue per service.
                // Marked as 'paid' because it is covered by the client's subscription package.
                $servicePrice = (float) ($service->pricing_amount ?? 0);
                if ($servicePrice > 0) {
                    \App\Models\IncomeRecord::create([
                        'client_id'        => $client->id,
                        'income_type'      => 'one_time_service',
                        'service_name'     => $service->name,
                        'reference_number' => 'REQ-' . $item->id,
                        'amount'           => $servicePrice,
                        'received_amount'  => $servicePrice,
                        'remaining_amount' => 0,
                        'invoice_date'     => now()->toDateString(),
                        'due_date'         => $due->toDateString(),
                        'payment_date'     => now()->toDateString(),
                        'payment_status'   => 'paid',
                        'notes'            => 'Service covered by package subscription. Contract: ' . ($contract->title ?? '#' . $contract->id) . '.',
                        'created_by'       => 1,
                    ]);
                }
            }

            return compact('contract', 'invoice', 'item', 'usingPurchasedContract');
        });
        } catch (\Illuminate\Http\Exceptions\HttpResponseException $e) {
            throw $e;
        } catch (\Throwable $e) {
            \Log::error('ClientPortal submitRequest failed', [
                'client_id' => $client->id,
                'error'     => $e->getMessage(),
                'trace'     => $e->getTraceAsString(),
            ]);
            return response()->json([
                'success' => false,
                'message' => 'Failed to submit request: ' . $e->getMessage(),
            ], 500);
        }

        $item = $result['item'];
        $contract = $result['contract'];
        $invoice = $result['invoice'];
        $usingPurchasedContract = (bool) ($result['usingPurchasedContract'] ?? false);

        // Send Telegram request alert to this client's configured group (if enabled).
        if (!empty($client->telegram_group_id) && ($client->telegram_notify_requests ?? true)) {
            $template = trim((string) ($client->request_message_template ?? ''));
            if ($template === '') {
                // Built-in default so notifications fire without a custom template.
                $template =
                    "📋 <b>New Request</b>\n" .
                    "━━━━━━━━━━━━━━━━\n" .
                    "📌 <b>{request_title}</b>\n" .
                    "👤 Client: {client_name}\n" .
                    "📋 Contract: {contract}\n" .
                    "🏷️ Type: {request_type}\n" .
                    "🗂️ Category: {service_category}\n" .
                    "🛠️ Service: {service}\n" .
                    "📊 Status: <b>{status}</b>\n" .
                    "⚡ Priority: {priority}\n" .
                    "📅 Due: {due_date}";
            }

            $requestTitle = (string) ($item->title ?? $request->input('title', 'Untitled Request'));
            $requestType  = ucwords(str_replace(['-', '_'], ' ', (string) ($item->type ?? $request->input('type', 'other'))));
            $statusLabel  = ucwords(str_replace(['-', '_'], ' ', (string) ($item->status ?? 'new')));
            $priorityLabel = ucwords(str_replace(['-', '_'], ' ', (string) ($item->priority ?? $request->input('priority', 'medium'))));
            $dueDateLabel = $item->due_date ? \Carbon\Carbon::parse($item->due_date)->format('Y-m-d') : '-';
            $contractName = (string) ($contract->title ?? 'Single Service');
            $serviceName  = (string) ($service->name ?? '—');
            $serviceCategory = (string) ($service->category ?? '—');

            $message = strtr($template, [
                    '{client_name}'      => $client->company_name,
                    '{contract}'         => $contractName,
                    '{request_title}'    => $requestTitle,
                    '{request_type}'     => $requestType,
                    '{service}'          => $serviceName,
                    '{service_category}' => $serviceCategory,
                    '{status}'           => $statusLabel,
                    '{priority}'         => $priorityLabel,
                    '{prioty}'           => $priorityLabel,
                    '{due_date}'         => $dueDateLabel,
                    '{request_id}'       => (string) $item->id,
                    '[client_name]'      => $client->company_name,
                    '[contract]'         => $contractName,
                    '[request_title]'    => $requestTitle,
                    '[request_type]'     => $requestType,
                    '[service]'          => $serviceName,
                    '[service_category]' => $serviceCategory,
                    '[status]'           => $statusLabel,
                    '[priority]'         => $priorityLabel,
                    '[prioty]'           => $priorityLabel,
                    '[due_date]'         => $dueDateLabel,
                    '[request_id]'       => (string) $item->id,
                ]);

                try {
                    NotificationController::sendClientNotification($client, $message);
                } catch (\Throwable $e) {
                    \Log::warning('Client request Telegram notification failed', [
                        'client_id' => $client->id,
                        'request_id' => $item->id,
                        'error' => $e->getMessage(),
                    ]);
                }
        }

        \App\Http\Controllers\Api\Work\ProductionController::clearProductionCache();

        return response()->json([
            'success' => true,
            'message' => $usingPurchasedContract
                ? 'Your delivery request has been submitted under your active contract.'
                : 'Your request has been submitted and grouped into your monthly contract and invoice.',
            'contract' => [
                'id'    => $contract->id,
                'title' => $contract->title,
            ],
            'invoice' => $invoice ? [
                'id'             => $invoice->id,
                'invoice_number' => $invoice->invoice_number,
                'status'         => $invoice->status,
                'total_amount'   => (float) $invoice->total_amount,
            ] : null,
            'request' => [
                'id'     => $item->id,
                'title'  => $item->title,
                'status' => $item->status,
            ],
        ]);
    }

    public function updateRequest(Request $request, int $requestId)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);

        if (!$client) {
            return response()->json(['success' => false, 'message' => 'Client record not found.'], 404);
        }

        $item = ProdRequestInbox::where('id', $requestId)
            ->whereHas('contract', function ($q) use ($client) {
                $q->where('crm_client_id', $client->id);
            })
            ->first();

        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Request not found.'], 404);
        }

        // Check if manager has already taken action / approved
        $normalizedStatus = WorkStatus::normalizeRequest($item->status);
        if ($item->converted_deliverable_id != null && !in_array($normalizedStatus, ['new', 'pending', 'submitted'])) {
            // Note: If converted_deliverable_id exists but status is still 'new', it's just a credit reservation deliverable.
            // If the status has progressed past 'new', then the manager has acted on it.
            return response()->json([
                'success' => false,
                'message' => 'This request has already been approved or processed, and cannot be edited.',
            ], 422);
        }

        if (!in_array($normalizedStatus, ['new', 'pending', 'submitted'])) {
            return response()->json([
                'success' => false,
                'message' => 'This request has already been approved or processed, and cannot be edited.',
            ], 422);
        }

        $validator = Validator::make($request->all(), [
            'crm_contract_id' => 'nullable|exists:crm_contracts,id',
            'billing_route'   => 'nullable|in:single,contract',
            'service_id'      => 'required|integer|exists:services,id',
            'title'           => 'required|string|max:255',
            'description'     => 'nullable|string',
            'notes'           => 'nullable|string|max:10000',
            'type'            => 'nullable|string|max:30',
            'priority'        => 'nullable|in:low,medium,high',
            'due_date'        => 'required|date',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors'  => $validator->errors(),
            ], 422);
        }

        $service = Service::where('is_active', true)->find($request->integer('service_id'));
        if (!$service) {
            return response()->json([
                'success' => false,
                'message' => 'Selected service is not available.',
            ], 422);
        }

        $due = \Carbon\Carbon::parse($request->input('due_date'));
        if ($due->isSunday()) {
            return response()->json([
                'success' => false,
                'message' => 'Sunday cannot be selected as a due date. Please choose a weekday.',
            ], 422);
        }
        $dueStr = $due->toDateString();
        $bookingCount = ProdRequestInbox::whereNotIn('status', ['rejected', 'cancelled'])
            ->whereNull('deleted_at')
            ->where('id', '!=', $requestId)
            ->whereDate('due_date', $dueStr)
            ->count();

        if ($bookingCount >= 5) {
            return response()->json([
                'success' => false,
                'message' => '⚠ This due date has already reached the maximum limit of 5 requests. Please choose another available date.',
            ], 422);
        }

        $monthLabel = $due->format('F Y');
        $contractTitle = $client->company_name . '_' . $monthLabel;
        $monthStart = $due->copy()->startOfMonth()->toDateString();
        $monthEnd = $due->copy()->endOfMonth()->toDateString();

        $selectedContractId = $request->integer('crm_contract_id') ?: null;
        $forceSingle = $request->input('billing_route') === 'single' && !$selectedContractId;

        try {
            $result = DB::transaction(function () use ($request, $item, $client, $service, $contractTitle, $monthLabel, $monthStart, $monthEnd, $due, $selectedContractId, $forceSingle) {
            // 1. Delete/Revert old invoice if exists
            if ($item->crm_invoice_id) {
                $oldInvoice = CrmInvoice::find($item->crm_invoice_id);
                if ($oldInvoice) {
                    $oldContractId = $oldInvoice->crm_contract_id;
                    $oldInvoice->items()->delete();
                    $oldInvoice->delete();

                    // Update old contract value
                    $oldContract = CrmContract::find($oldContractId);
                    if ($oldContract) {
                        $contractTotal = (float) CrmInvoice::where('crm_contract_id', $oldContractId)
                            ->whereNotIn('status', ['cancelled'])
                            ->sum('total_amount');
                        $oldContract->update(['value' => $contractTotal]);
                    }
                }
            }

            // 2. Delete old credit reservation deliverable if exists
            if ($item->converted_deliverable_id) {
                $oldDeliverable = ProdDeliverable::find($item->converted_deliverable_id);
                if ($oldDeliverable) {
                    $oldDeliverable->delete();
                }
            }

            // 3. Resolve the updated contract
            $includedServiceFilter = function ($q) use ($service) {
                $q->where('service_id', $service->id)
                  ->orWhereHas('package.services', fn ($sq) => $sq->where('services.id', $service->id));
            };

            $contract = null;
            if ($selectedContractId) {
                $contract = CrmContract::where('id', $selectedContractId)
                    ->where('crm_client_id', $client->id)
                    ->whereIn('status', ['active', 'pending'])
                    ->first();

                if (!$contract) {
                    throw new HttpResponseException(response()->json([
                        'success' => false,
                        'message' => 'Selected contract is unavailable for this request.',
                    ], 422));
                }
            }

            if (!$contract && !$forceSingle) {
                $contract = CrmContract::where('crm_client_id', $client->id)
                    ->whereNotNull('package_id')
                    ->whereIn('status', ['active', 'pending'])
                    ->where($includedServiceFilter)
                    ->orderByRaw("CASE status WHEN 'active' THEN 0 ELSE 1 END")
                    ->orderByDesc('start_date')
                    ->orderByDesc('id')
                    ->first();
            }

            $usingPurchasedContract = (bool) ($contract && $contract->package_id !== null && !$forceSingle);

            if (!$contract) {
                $contract = CrmContract::where('crm_client_id', $client->id)
                    ->where('title', $contractTitle)
                    ->whereIn('status', ['active', 'pending'])
                    ->first();

                if (!$contract) {
                    $contract = CrmContract::create([
                        'crm_client_id' => $client->id,
                        'service_id'    => $service->id,
                        'client_name'   => $client->company_name,
                        'title'         => $contractTitle,
                        'service'       => 'Single Services',
                        'value'         => 0,
                        'currency'      => 'USD',
                        'contract_type' => 'monthly',
                        'status'        => 'active',
                        'start_date'    => $monthStart,
                        'end_date'      => $monthEnd,
                        'notes'         => 'Auto-created monthly single-service contract from client portal requests.',
                        'progress'      => 0,
                        'signed'        => true,
                        'signed_by'     => $client->company_name,
                        'signed_at'     => now(),
                    ]);
                }
            }

            $invoice = null;
            if (!$usingPurchasedContract) {
                $linePrice   = (float) ($service->pricing_amount ?? 0);
                $invoiceLabel = $service->name . ' — ' . $due->format('d M Y');

                $invoice = CrmInvoice::create([
                    'crm_contract_id' => $contract->id,
                    'crm_client_id'   => $client->id,
                    'service_id'      => $service->id,
                    'package_id'      => null,
                    'invoice_number'  => CrmInvoice::nextNumber(),
                    'client_name'     => $client->company_name,
                    'service'         => $invoiceLabel,
                    'amount'          => $linePrice,
                    'tax_amount'      => 0,
                    'total_amount'    => $linePrice,
                    'currency'        => 'USD',
                    'status'          => 'pending',
                    'issue_date'      => now()->toDateString(),
                    'due_date'        => $due->toDateString(),
                    'notes'           => 'Single service request from client portal.',
                    'created_by'      => null,
                ]);

                CrmInvoiceItem::create([
                    'crm_invoice_id' => $invoice->id,
                    'description'    => $service->name . ' (Due ' . $due->format('d M Y') . ')',
                    'quantity'       => 1,
                    'unit_price'     => $linePrice,
                    'total'          => $linePrice,
                    'sort_order'     => 0,
                ]);

                $contractTotal = (float) CrmInvoice::where('crm_contract_id', $contract->id)
                    ->whereNotIn('status', ['cancelled'])
                    ->sum('total_amount');
                $contract->update([
                    'value'      => $contractTotal,
                    'service_id' => $contract->service_id ?: $service->id,
                    'start_date' => $contract->start_date ?: $monthStart,
                    'end_date'   => $contract->end_date ?: $monthEnd,
                ]);
            }

            // Update the Request Inbox item itself
            $item->update([
                'crm_contract_id'          => $contract->id,
                'crm_invoice_id'           => $invoice?->id,
                'service_id'               => $service->id,
                'title'                    => $request->title,
                'type'                     => $request->input('type', 'other'),
                'description'              => $request->description,
                'priority'                 => $request->input('priority', 'medium'),
                'due_date'                 => $due->toDateString(),
                'notes'                    => $request->input('notes'),
                'converted_deliverable_id' => null, // Reset first, will be set below if using credits
            ]);

            // Re-run credit reservation logic if applicable
            $contract->loadMissing('package');
            if ($usingPurchasedContract && $contract->package && (int)($contract->package->monthly_credits ?? 0) > 0) {
                $period         = ContractPeriod::resolvePeriodForDate($contract, $due->toDateString(), 15, true);

                $monthlyCredits = (int)($contract->package->monthly_credits ?? 0);
                if ($period->credits_allocated === 0 && $monthlyCredits > 0) {
                    $period->update(['credits_allocated' => $monthlyCredits]);
                    $period->refresh();
                }

                $catId = CreditCatalogue::where('service_id', $service->id)->where('is_active', true)->value('id');
                if (!$catId) {
                    $catId = CreditCatalogue::where('is_active', true)
                        ->whereRaw('LOWER(TRIM(name)) = LOWER(TRIM(?))', [$service->name])
                        ->value('id');
                }
                if (!$catId) {
                    $catId = CreditCatalogue::where('is_active', true)
                        ->where(function ($q) use ($service) {
                            $q->whereRaw('LOWER(name) LIKE ?', ['%' . strtolower($service->name) . '%'])
                              ->orWhereRaw('LOWER(?) LIKE CONCAT(\'%\', LOWER(name), \'%\')', [$service->name]);
                        })->value('id');
                }

                $catalogue  = $catId ? CreditCatalogue::find($catId) : null;
                $creditCost = (int) round((float) ($service->pricing_amount ?? 0));
                if (!$creditCost && $catalogue) {
                    $creditCost = (int) ($catalogue->credit_cost ?? 0);
                }

                if ($creditCost > 0) {
                    $reqDate = now()->toDateString();
                    $reservation = ProdDeliverable::create([
                        'crm_contract_id'    => $contract->id,
                        'contract_period_id' => $period->id,
                        'catalogue_id'       => $catalogue?->id,
                        'service_id'         => $service->id,
                        'name'               => $request->title,
                        'type'               => $request->input('type', 'other'),
                        'status'             => 'pending',
                        'due_date'           => $due->toDateString(),
                        'request_date'       => $reqDate,
                        'requested_by'       => 'client',
                        'credit_cost'        => $creditCost,
                        'deduct_type'        => $catalogue?->deduct_type ?? CreditFlow::DEDUCT_ON_REQUEST,
                        'credits_deducted'   => true,
                        'notes'              => $item->description,
                    ]);
                    $item->update(['converted_deliverable_id' => $reservation->id]);
                }
            }

            return $item;
        });
        } catch (\Illuminate\Http\Exceptions\HttpResponseException $e) {
            throw $e;
        } catch (\Throwable $e) {
            \Log::error('ClientPortal updateRequest failed', [
                'request_id' => $requestId,
                'client_id'  => $client->id,
                'error'      => $e->getMessage(),
                'trace'      => $e->getTraceAsString(),
            ]);
            return response()->json([
                'success' => false,
                'message' => 'Failed to update request: ' . $e->getMessage(),
            ], 500);
        }

        return response()->json([
            'success' => true,
            'message' => 'Request updated successfully',
            'data'    => $result,
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT: Delete a submitted request (only if no action taken yet)
    //   DELETE /client-portal/request/{requestId}
    // ──────────────────────────────────────────────────────────────────────
    public function deleteRequest(Request $request, int $requestId)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);

        if (!$client) {
            return response()->json(['success' => false, 'message' => 'Client record not found.'], 404);
        }

        $item = ProdRequestInbox::where('id', $requestId)
            ->whereHas('contract', function ($q) use ($client) {
                $q->where('crm_client_id', $client->id);
            })
            ->first();

        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Request not found.'], 404);
        }

        // Check if manager or team has already taken action / approved
        $normalizedStatus = WorkStatus::normalizeRequest($item->status);
        if (!in_array($normalizedStatus, ['new', 'pending', 'submitted'])) {
            return response()->json([
                'success' => false,
                'message' => 'This request has already been approved or processed, and cannot be deleted.',
            ], 422);
        }

        if ($item->converted_deliverable_id) {
            $deliverable = ProdDeliverable::find($item->converted_deliverable_id);
            if ($deliverable) {
                $delivStatus = WorkStatus::normalizeDeliverable($deliverable->status);
                if ($delivStatus !== WorkStatus::DELIVERABLE_PENDING || $deliverable->tasks()->exists() || !empty($deliverable->assigned_to) || !empty($deliverable->assigned_team)) {
                    return response()->json([
                        'success' => false,
                        'message' => 'This request has already been assigned or processed into production, and cannot be deleted.',
                    ], 422);
                }
            }
        }

        try {
            DB::transaction(function () use ($item) {
                // 1. Delete associated invoice and items if this was a single-service request
                if ($item->crm_invoice_id) {
                    $oldInvoice = CrmInvoice::find($item->crm_invoice_id);
                    if ($oldInvoice) {
                        $oldContractId = $oldInvoice->crm_contract_id;
                        $oldInvoice->items()->delete();
                        $oldInvoice->delete();

                        // Update old contract value
                        $oldContract = CrmContract::find($oldContractId);
                        if ($oldContract) {
                            $contractTotal = (float) CrmInvoice::where('crm_contract_id', $oldContractId)
                                ->whereNotIn('status', ['cancelled'])
                                ->sum('total_amount');
                            $oldContract->update(['value' => $contractTotal]);
                        }
                    }
                }

                // 2. Delete credit reservation deliverable and release credits if applicable
                if ($item->converted_deliverable_id) {
                    $deliverable = ProdDeliverable::find($item->converted_deliverable_id);
                    if ($deliverable) {
                        if ($deliverable->credits_deducted) {
                            app(\App\Services\CreditService::class)->releaseCredits($deliverable);
                        }
                        $deliverable->delete();
                    }
                }

                // 3. Delete any linked IncomeRecord created for package-covered request
                \App\Models\IncomeRecord::where('reference_number', 'REQ-' . $item->id)->delete();

                // 4. Delete the inbox request
                $item->delete();
            });

            \App\Http\Controllers\Api\Work\ProductionController::clearProductionCache();

            return response()->json([
                'success' => true,
                'message' => 'Request deleted successfully.',
            ]);
        } catch (\Throwable $e) {
            \Log::error('ClientPortal deleteRequest failed', [
                'request_id' => $requestId,
                'client_id'  => $client->id,
                'error'      => $e->getMessage(),
                'trace'      => $e->getTraceAsString(),
            ]);
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete request: ' . $e->getMessage(),
            ], 500);
        }
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT: Fetch this client's past submitted requests
    //   GET /client-portal/my-requests
    // ──────────────────────────────────────────────────────────────────────
    public function myRequests(Request $request)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);

        if (!$client) {
            return response()->json(['success' => false, 'message' => 'Client record not found.'], 404);
        }

        // Gather the client's contract IDs
        $contractIds = CrmContract::where('crm_client_id', $client->id)
            ->pluck('id');

        $requests = ProdRequestInbox::whereIn('crm_contract_id', $contractIds)
            ->where('source', 'client_portal')
            ->whereNull('deleted_at')
            ->orderBy('created_at', 'desc')
            ->with('service:id,name,category', 'contract:id,title,service_id', 'convertedDeliverable:id,status,notes,service_id', 'convertedDeliverable.service:id,name,category', 'invoice:id,service_id,invoice_number,status,total_amount,due_date')
            ->get();

        $deliverableIds = $requests
            ->pluck('converted_deliverable_id')
            ->filter()
            ->unique()
            ->values();

        $scriptByDeliverable = collect();
        if ($deliverableIds->isNotEmpty()) {
            $scriptByDeliverable = ProdTaskAttachment::whereIn('prod_deliverable_id', $deliverableIds)
                ->where('mime_type', 'text/plain')
                ->orderByDesc('created_at')
                ->get()
                ->groupBy('prod_deliverable_id')
                ->map(fn ($items) => $items->first());
        }

        $requests = $requests->map(function ($i) use ($scriptByDeliverable, $user) {
                // Direct link: each request stores its own invoice_id since the fix.
                $invoiceNumber = $i->invoice?->invoice_number;

                $deliverable = $i->convertedDeliverable;
                $baseStatus = WorkStatus::normalizeRequest((string) ($i->status ?? WorkStatus::REQUEST_NEW)) ?? WorkStatus::REQUEST_NEW;
                $effectiveStatus = $baseStatus === WorkStatus::REQUEST_CONVERTED
                    ? WorkStatus::mapConvertedRequestToClientStatus((string) ($deliverable?->status ?? ''))
                    : $baseStatus;

                $deliverableId = (int) ($i->converted_deliverable_id ?? 0);
                $scriptAttachment = $deliverableId > 0 ? $scriptByDeliverable->get($deliverableId) : null;
                $scriptContent = null;
                if ($scriptAttachment) {
                    $scriptContent = $scriptAttachment->content ?? (
                        Storage::disk('public')->exists($scriptAttachment->path)
                            ? Storage::disk('public')->get($scriptAttachment->path)
                            : null
                    );
                }
                if (trim((string) ($scriptContent ?? '')) === '') {
                    $scriptContent = trim((string) ($i->notes ?? '')) !== '' ? $i->notes : null;
                }

                $scriptUpdatedAt = $scriptAttachment?->updated_at?->toISOString()
                    ?? $scriptAttachment?->created_at?->toISOString()
                    ?? $i->updated_at?->toISOString()
                    ?? $i->created_at?->toISOString();

                $scriptCanEdit = (bool) ($scriptAttachment
                    && (bool) $scriptAttachment->is_client_note
                    && (int) $scriptAttachment->user_id === (int) $user->id);

                // Resolve service dynamically
                $service = $i->service ?? $i->convertedDeliverable?->service;
                if (!$service && $i->service_id) {
                    $service = \App\Models\Service::find($i->service_id);
                }
                if (!$service && $i->contract?->service_id) {
                    $service = \App\Models\Service::find($i->contract->service_id);
                }
                if (!$service && $i->invoice?->service_id) {
                    $service = \App\Models\Service::find($i->invoice->service_id);
                }

                if ($service) {
                    $cat = trim((string) ($service->category ?? ''));
                    $nm  = trim((string) ($service->name ?? ''));
                    if ($cat !== '') {
                        $servicePrimary   = $cat;
                        $serviceSecondary = ($nm !== '' && mb_strtolower($nm) !== mb_strtolower($cat)) ? $nm : null;
                    } else {
                        $servicePrimary   = $nm !== '' ? $nm : 'Service Not Specified';
                        $serviceSecondary = null;
                    }
                } else {
                    $servicePrimary   = 'Service Not Specified';
                    $serviceSecondary = null;
                }

                return [
                    'id'             => $i->id,
                    'type'           => $i->type,
                    'title'          => $i->title,
                    'description'    => $i->description,
                    'notes'          => $scriptContent,
                    'status'         => $effectiveStatus,
                    'priority'       => $i->priority,
                    'due_date'       => $i->due_date?->toDateString(),
                    'service_id'     => $i->service_id ?? $service?->id,
                    'service_name'   => $servicePrimary,
                    'service_type'   => $serviceSecondary,
                    'service_category' => $service?->category,
                    'crm_contract_id' => $i->crm_contract_id,
                    'contract_title' => $i->contract?->title,
                    'invoice_number' => $invoiceNumber,
                    'invoice_status' => $i->invoice?->status,
                    'invoice_amount' => $i->invoice ? (float) $i->invoice->total_amount : null,
                    'created_at'     => $i->created_at->toDateString(),
                    'converted_deliverable_id' => $i->converted_deliverable_id,
                    'script_note_id' => $scriptAttachment?->id,
                    'script_updated_at' => $scriptUpdatedAt,
                    'script_can_edit' => $scriptCanEdit,
                ];
            });

        return response()->json(['success' => true, 'requests' => $requests]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT: Respond to a deliverable (approve or request revision)
    //   POST /client-portal/tasks/{taskId}/respond
    //   body: { action: "approve"|"revision", comment?: string }
    // ──────────────────────────────────────────────────────────────────────
    public function respondToTask(Request $request, int $taskId)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);

        if (!$client) {
            return response()->json(['success' => false, 'message' => 'Client record not found.'], 404);
        }

        $request->validate([
            'action'  => 'required|in:approve,revision',
            'comment' => 'nullable|string|max:1000',
        ]);

        // Verify the task belongs to one of this client's projects
        $task = \App\Models\Task::whereHas('projectModel', function ($q) use ($client) {
            $q->where('crm_client_id', $client->id);
        })->findOrFail($taskId);

        $project   = \App\Models\Project::find($task->project_id);
        $isApprove = $request->action === 'approve';
        $title     = $isApprove
            ? "Approved: {$task->title}"
            : "Revision Requested: {$task->title}";

        $approval = \App\Models\Approval::create([
            'submitted_by' => $user->id,
            'project_id'   => $task->project_id,
            'project_name' => $project->name ?? '',
            'client_name'  => $client->company_name,
            'type'         => $isApprove ? 'Content Approval' : 'Revision Request',
            'title'        => $title,
            'description'  => $request->comment,
            'priority'     => 'medium',
            'status'       => $isApprove ? 'approved' : 'pending',
            'source'       => 'client_portal',
        ]);

        return response()->json([
            'success' => true,
            'message' => $isApprove
                ? 'Content approved — your account manager has been notified.'
                : 'Revision request submitted — we will make the changes and send it back.',
            'approval_id' => $approval->id,
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // STAFF-SIDE: Reset / set the login password for a client's user account
    //   POST /work/crm-clients/{clientId}/reset-password
    //   body (all optional): { password?: string }
    //   If `password` is omitted a 12-character random password is generated.
    // ──────────────────────────────────────────────────────────────────────
    public function resetClientPassword(Request $request, int $clientId)
    {
        $client = CrmClient::findOrFail($clientId);

        // Validate upfront (before anything else)
        $request->validate([
            'email'    => 'nullable|email|max:255',
            'name'     => 'nullable|string|max:255',
            'password' => 'nullable|string|min:6|max:100',
        ]);

        // Resolve final values
        $newEmail      = $request->filled('email') ? trim($request->input('email')) : ($client->email ?? null);
        $newName       = $request->filled('name')  ? trim($request->input('name'))  : ($client->contact_name ?? $client->company_name);
        $plainPassword = $request->filled('password') ? $request->input('password') : Str::random(12);

        if (!$newEmail) {
            return response()->json([
                'success' => false,
                'message' => 'An email address is required to create or update a client account.',
            ], 422);
        }

        // ── Find or create user account ─────────────────────────────────
        if ($client->user_id && $client->user) {
            // UPDATE existing account
            $user = $client->user;

            // Check if email is taken by a DIFFERENT user
            $emailConflict = User::where('email', $newEmail)
                ->where('id', '!=', $user->id)
                ->exists();
            if ($emailConflict) {
                return response()->json([
                    'success' => false,
                    'message' => "The email '{$newEmail}' is already used by another account.",
                ], 422);
            }

            $user->update([
                'email'    => $newEmail,
                'name'     => $newName,
                'password' => Hash::make($plainPassword),
            ]);

            // Sync email back to CRM client if changed
            if ($newEmail !== $client->email) {
                $client->update(['email' => $newEmail]);
            }

        } else {
            // CREATE new account — check if email already exists globally
            $existing = User::where('email', $newEmail)->first();

            $clientRole = Role::where('slug', 'client')->first();

            if ($existing) {
                // Link the existing user to this CRM client instead of creating a duplicate
                $user = $existing;
                $user->update([
                    'name'     => $newName,
                    'password' => Hash::make($plainPassword),
                ]);
            } else {
                $user = User::create([
                    'name'     => $newName,
                    'email'    => $newEmail,
                    'password' => Hash::make($plainPassword),
                ]);
            }

            // Ensure client role is assigned (whether new or existing user)
            if ($clientRole && !$user->roles()->where('slug', 'client')->exists()) {
                $user->roles()->attach($clientRole);
            }

            $client->update(['user_id' => $user->id, 'email' => $newEmail]);
        }

        // Revoke all existing client-portal sessions (force re-login with new password)
        $user->tokens()->where('name', 'client-portal')->delete();

        return response()->json([
            'success'        => true,
            'message'        => 'Client credentials updated.',
            'username'       => $user->email,
            'plain_password' => $plainPassword,
            'user_id'        => $user->id,
            'note'           => 'Share these credentials with the client. The password is only shown once.',
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT: Fetch all invoices visible to this client (status != draft)
    //   GET /client-portal/invoices
    // ──────────────────────────────────────────────────────────────────────
    public function myInvoices(Request $request)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);

        if (!$client) {
            return response()->json(['success' => false, 'message' => 'Client record not found.'], 404);
        }

        $invoices = CrmInvoice::where('crm_client_id', $client->id)
            ->whereNotIn('status', ['draft'])
            ->orderBy('issue_date', 'desc')
            ->get()
            ->map(function ($inv) {
                $status = $inv->status;
                if (!in_array($status, ['paid', 'cancelled'], true)) {
                    if ($inv->due_date && $inv->due_date->isPast()) {
                        $status = 'overdue';
                    } elseif ($status === 'sent') {
                        $status = 'pending';
                    }
                }

                return [
                    'id'             => $inv->id,
                    'invoice_number' => $inv->invoice_number,
                    'service'        => $inv->service,
                    'amount'         => (float) $inv->amount,
                    'tax_amount'     => (float) $inv->tax_amount,
                    'total_amount'   => (float) $inv->total_amount,
                    'currency'       => $inv->currency,
                    'status'         => $status,
                    'raw_status'     => $inv->status,
                    'issue_date'     => $inv->issue_date?->toDateString(),
                    'due_date'       => $inv->due_date?->toDateString(),
                    'paid_date'      => $inv->paid_date?->toDateString(),
                    'notes'          => $inv->notes,
                ];
            });

        return response()->json(['success' => true, 'invoices' => $invoices]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT: Single invoice detail with line items
    //   GET /client-portal/invoices/{invoiceId}
    // ──────────────────────────────────────────────────────────────────────
    public function invoiceDetail(Request $request, int $invoiceId)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);

        if (!$client) {
            return response()->json(['success' => false, 'message' => 'Client record not found.'], 404);
        }

        $invoice = CrmInvoice::with([
            'items',
            'client',
            'package.services.deliverables',
            'serviceModel.deliverables',
            'contract.package.services.deliverables',
            'contract.serviceModel.deliverables',
        ])
            ->where('id', $invoiceId)
            ->where('crm_client_id', $client->id)
            ->whereNotIn('status', ['draft'])
            ->first();

        if (!$invoice) {
            return response()->json(['success' => false, 'message' => 'Invoice not found.'], 404);
        }

        $status = $invoice->status;
        if (!in_array($status, ['paid', 'cancelled'], true)) {
            if ($invoice->due_date && $invoice->due_date->isPast()) {
                $status = 'overdue';
            } elseif ($status === 'sent') {
                $status = 'pending';
            }
        }

        // Resolve package info and its included services
        $resolvedPackage = $invoice->package ?? $invoice->contract?->package;
        if (!$resolvedPackage && $invoice->service) {
            $resolvedPackage = \App\Models\ServicePackage::where('name', $invoice->service)
                ->with('services.deliverables')
                ->first();
        }
        if (!$resolvedPackage && $invoice->items->isNotEmpty()) {
            $firstItemDesc = $invoice->items->first()->description;
            $resolvedPackage = \App\Models\ServicePackage::where('name', $firstItemDesc)
                ->with('services.deliverables')
                ->first();
        }

        $packageData = null;
        if ($resolvedPackage) {
            $servicesList = $resolvedPackage->services->map(function ($s) {
                $qty = (int) ($s->pivot?->qty ?? 1);
                $unitPrice = (float) ($s->pricing_amount ?? 0);
                $totalPrice = round($qty * $unitPrice, 2);
                return [
                    'id'           => $s->id,
                    'name'         => $s->name,
                    'category'     => $s->category,
                    'description'  => $s->description,
                    'qty'          => $qty,
                    'unit_price'   => $unitPrice,
                    'amount'       => $totalPrice,
                    'total_price'  => $totalPrice,
                    'pricing_type' => $s->pricing_type,
                    'deliverables' => $s->deliverables?->map(fn ($d) => $d->label ?: $d->description)->filter()->values() ?? [],
                ];
            })->values();

            $originalSum = (float) $servicesList->sum('total_price');
            $packageFinalPrice = (float) ($invoice->amount > 0 ? $invoice->amount : ($resolvedPackage->price ?? 0));
            $discountPct = (float) ($resolvedPackage->discount ?? 0);
            $discountAmount = 0;

            if ($discountPct > 0 && $originalSum > 0) {
                $discountAmount = round($originalSum * ($discountPct / 100), 2);
            } elseif ($originalSum > $packageFinalPrice && $originalSum > 0) {
                $discountAmount = round($originalSum - $packageFinalPrice, 2);
                $discountPct = round(($discountAmount / $originalSum) * 100);
            }

            $packageData = [
                'id'              => $resolvedPackage->id,
                'name'            => $resolvedPackage->name,
                'description'     => $resolvedPackage->description,
                'duration'        => $resolvedPackage->duration,
                'original_price'  => $originalSum > 0 ? $originalSum : $packageFinalPrice,
                'discount_percent'=> $discountPct,
                'discount_amount' => $discountAmount,
                'final_price'     => $packageFinalPrice,
                'services'        => $servicesList,
            ];
        }

        // Resolve single service info if applicable
        $resolvedService = $invoice->serviceModel ?? $invoice->contract?->serviceModel;
        if (!$resolvedService && $invoice->service) {
            $resolvedService = \App\Models\Service::where('name', $invoice->service)
                ->with('deliverables')
                ->first();
        }
        $serviceData = null;
        if ($resolvedService) {
            $unitPrice = (float) ($resolvedService->pricing_amount ?? 0);
            $serviceData = [
                'id'           => $resolvedService->id,
                'name'         => $resolvedService->name,
                'category'     => $resolvedService->category,
                'description'  => $resolvedService->description,
                'qty'          => 1,
                'amount'       => $unitPrice,
                'unit_price'   => $unitPrice,
                'pricing_type' => $resolvedService->pricing_type,
                'deliverables' => $resolvedService->deliverables?->map(fn ($d) => $d->label ?: $d->description)->filter()->values() ?? [],
            ];
        }

        $clientRecord = $invoice->client ?? $client;
        $originalAmount = $packageData ? $packageData['original_price'] : (float) $invoice->amount;
        $discountAmount = $packageData ? $packageData['discount_amount'] : 0;
        $discountPercent = $packageData ? $packageData['discount_percent'] : 0;

        return response()->json([
            'success' => true,
            'invoice' => [
                'id'               => $invoice->id,
                'invoice_number'   => $invoice->invoice_number,
                'client_name'      => $invoice->client_name ?: ($clientRecord->company_name ?: $clientRecord->contact_name),
                'company_name'     => $clientRecord->company_name,
                'contact_name'     => $clientRecord->contact_name,
                'client_email'     => $clientRecord->email,
                'client_phone'     => $clientRecord->phone,
                'client_address'   => $clientRecord->address ?? null,
                'service'          => $invoice->service,
                'original_amount'  => $originalAmount,
                'discount_percent' => $discountPercent,
                'discount_amount'  => $discountAmount,
                'amount'           => (float) $invoice->amount,
                'tax_amount'       => (float) $invoice->tax_amount,
                'total_amount'     => (float) $invoice->total_amount,
                'currency'         => $invoice->currency,
                'status'           => $status,
                'raw_status'       => $invoice->status,
                'issue_date'       => $invoice->issue_date?->toDateString(),
                'due_date'         => $invoice->due_date?->toDateString(),
                'paid_date'        => $invoice->paid_date?->toDateString(),
                'signed'           => (bool) ($invoice->contract?->signed ?? true),
                'signed_by'        => $invoice->contract?->signed_by ?? ($invoice->client_name ?: ($clientRecord->company_name ?: $clientRecord->contact_name)),
                'signed_at'        => $invoice->contract?->signed_at?->toDateString() ?? $invoice->issue_date?->toDateString(),
                'issuer_signed_by' => 'Brand Growth Digital Marketing Ltd.',
                'notes'            => $invoice->notes,
                'package'          => $packageData,
                'service_details'  => $serviceData,
                'items'            => $invoice->items->map(fn ($item) => [
                    'id'          => $item->id,
                    'description' => $item->description,
                    'quantity'    => (float) $item->quantity,
                    'unit_price'  => (float) $item->unit_price,
                    'total'       => (float) $item->total,
                ]),
            ],
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT: Mark invoice as paid  POST /client-portal/invoices/{id}/mark-paid
    // ──────────────────────────────────────────────────────────────────────
    public function markInvoicePaid(Request $request, int $invoiceId)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);

        if (!$client) {
            return response()->json(['success' => false, 'message' => 'Client not found.'], 404);
        }

        $invoice = CrmInvoice::where('id', $invoiceId)
            ->where('crm_client_id', $client->id)
            ->whereNotIn('status', ['paid', 'cancelled'])
            ->first();

        if (!$invoice) {
            return response()->json(['success' => false, 'message' => 'Invoice not found or already paid.'], 404);
        }

        $invoice->update([
            'status'    => 'paid',
            'paid_date' => now()->toDateString(),
            'notes'     => ($invoice->notes ? $invoice->notes . "\n" : '')
                         . 'Marked as paid by client on ' . now()->toDateString() . '.',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Invoice marked as paid. Thank you!',
            'invoice' => ['id' => $invoice->id, 'status' => $invoice->status, 'paid_date' => $invoice->paid_date],
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT: Dedicated contracts list  GET /client-portal/contracts
    // ──────────────────────────────────────────────────────────────────────
    public function myContracts(Request $request)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);
        if (!$client) return response()->json(['success' => false, 'message' => 'Client not found.'], 404);

        $this->ensureMonthlyContracts($client);

        $contracts = \App\Models\CrmContract::where('crm_client_id', $client->id)
            ->whereIn('status', ['pending', 'active', 'completed', 'expired'])
            ->with(['serviceModel:id,name,category', 'package:id,name,description', 'package.services:id,name,category'])
            ->orderByRaw("CASE status WHEN 'active' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END")
            ->orderBy('start_date', 'desc')
            ->get()
            ->map(fn ($c) => [
                'id'            => $c->id,
                'title'         => $c->title,
                'service'       => $c->service,
                'service_name'  => $c->serviceModel?->name,
                'package_name'  => $c->package?->name,
                'contract_type' => $c->contract_type,
                'status'        => $c->status,
                'start_date'    => $c->start_date?->toDateString(),
                'end_date'      => $c->end_date?->toDateString(),
                'value'         => (float) $c->value,
                'currency'      => $c->currency,
                'progress'      => $c->progress,
                'services'      => $c->package
                    ? $c->package->services->map(fn ($s) => ['id' => $s->id, 'name' => $s->name, 'category' => $s->category])->values()
                    : ($c->serviceModel ? [['id' => $c->serviceModel->id, 'name' => $c->serviceModel->name, 'category' => $c->serviceModel->category]] : []),
            ]);

        return response()->json(['success' => true, 'contracts' => $contracts]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT: Deliveries under a specific contract
    //   GET /client-portal/contracts/{contractId}/deliveries
    // ──────────────────────────────────────────────────────────────────────
    public function contractDeliveries(Request $request, int $contractId)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);
        if (!$client) return response()->json(['success' => false, 'message' => 'Client not found.'], 404);

        $contract = CrmContract::where('id', $contractId)
            ->where('crm_client_id', $client->id)
            ->first();

        if (!$contract) {
            return response()->json(['success' => false, 'message' => 'Contract not found.'], 404);
        }

        $deliveries = \App\Models\ProdDeliverable::where('crm_contract_id', $contract->id)
            ->whereNull('deleted_at')
            ->withCount('attachments')
            ->with(['attachments' => function ($q) {
                $q->select('id', 'prod_deliverable_id', 'filename', 'created_at')
                  ->orderByDesc('created_at')
                  ->limit(3);
            }])
            ->orderByRaw("CASE status WHEN 'review' THEN 0 WHEN 'in_progress' THEN 1 WHEN 'in-progress' THEN 1 WHEN 'pending' THEN 2 WHEN 'completed' THEN 3 WHEN 'done' THEN 3 ELSE 4 END")
            ->orderBy('due_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn ($d) => [
                'id'                => $d->id,
                'name'              => $d->name,
                'type'              => $d->type,
                'status'            => str_replace('_', '-', ((string) $d->status) === 'done' ? 'completed' : (string) $d->status),
                'due_date'          => $d->due_date?->toDateString(),
                'request_date'      => $d->request_date?->toDateString(),
                'assigned_to'       => $d->assigned_to,
                'attachments_count' => (int) ($d->attachments_count ?? 0),
                'attachments'       => $d->attachments->map(fn ($a) => [
                    'id'         => $a->id,
                    'filename'   => $a->filename,
                    'created_at' => $a->created_at?->toISOString(),
                ])->values(),
            ]);

        return response()->json([
            'success'    => true,
            'contract'   => ['id' => $contract->id, 'title' => $contract->title],
            'deliveries' => $deliveries,
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT: Project progress reports  GET /client-portal/reports
    // ──────────────────────────────────────────────────────────────────────
    public function myReports(Request $request)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);
        if (!$client) return response()->json(['success' => false, 'message' => 'Client not found.'], 404);

        // Deliverable status → approximate progress %
        $progressMap = [
            'pending'     => 0,
            'in_progress' => 50,
            'in-progress' => 50,
            'review'      => 80,
            'done'        => 100,
            'completed'   => 100,
            'cancelled'   => 0,
        ];

        // Contract status → frontend filter key
        $statusMap = [
            'active'    => 'active',
            'pending'   => 'active',
            'completed' => 'completed',
            'cancelled' => 'cancelled',
            'on_hold'   => 'on-hold',
            'on-hold'   => 'on-hold',
        ];

        $contracts = CrmContract::where('crm_client_id', $client->id)
            ->orderBy('created_at', 'desc')
            ->get();

        $reports = $contracts->map(function ($c) use ($progressMap, $statusMap) {
            $deliverables = \App\Models\ProdDeliverable::where('crm_contract_id', $c->id)
                ->whereNull('deleted_at')
                ->orderBy('updated_at', 'desc')
                ->get();

            $total       = $deliverables->count();
            $completed   = $deliverables->whereIn('status', ['completed', 'done'])->count();
            $in_progress = $deliverables->whereIn('status', ['in-progress', 'in_progress'])->count();
            $review      = $deliverables->where('status', 'review')->count();
            $pending     = $deliverables->whereIn('status', ['pending', 'cancelled'])->count();

            $avgProgress = $total > 0
                ? round($deliverables->avg(fn ($d) => $progressMap[$d->status] ?? 0))
                : 0;

            $totalBudget = (float) $c->value;
            // Spent = sum of credited/charged deliverables
            $spent = (float) $deliverables->sum(fn ($d) =>
                ($d->is_extra && $d->extra_charge) ? $d->extra_charge : 0
            );

            $frontendStatus = $statusMap[$c->status] ?? 'active';

            return [
                'id'             => $c->id,
                'name'           => $c->title,
                'type'           => $c->service ?? $c->contract_type,
                'status'         => $frontendStatus,
                'contract_start' => $c->start_date,
                'contract_end'   => $c->end_date,
                'total_budget'   => $totalBudget,
                'spent'          => $spent,
                'budget_pct'     => $totalBudget > 0 ? round(($spent / $totalBudget) * 100) : 0,
                'avg_progress'   => $avgProgress,
                'task_stats'     => compact('total', 'completed', 'in_progress', 'review', 'pending'),
                'completion_pct' => $total > 0 ? round(($completed / $total) * 100) : 0,
                'recent_tasks'   => $deliverables->take(5)->values()->map(fn ($d) => [
                    'id'       => $d->id,
                    'title'    => $d->name,
                    'status'   => str_replace('_', '-', ((string) $d->status) === 'done' ? 'completed' : (string) $d->status),
                    'progress' => $progressMap[$d->status] ?? 0,
                    'due_date' => $d->due_date,
                ]),
            ];
        });

        return response()->json(['success' => true, 'reports' => $reports]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT: List portal users with access to this company account
    //   GET /client-portal/users
    // ──────────────────────────────────────────────────────────────────────
    public function portalUsers(Request $request)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);
        if (!$client) return response()->json(['success' => false, 'message' => 'Client not found.'], 404);

        $users = User::where('id', $client->user_id)
            ->orWhereHas('clientPortalAccess', fn ($q) => $q->where('crm_client_id', $client->id))
            ->get()
            ->map(fn ($u) => [
                'id'         => $u->id,
                'name'       => $u->name,
                'email'      => $u->email,
                'is_primary' => $u->id === $client->user_id,
                'created_at' => $u->created_at->toDateString(),
            ]);

        return response()->json(['success' => true, 'users' => $users]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT: Invite / add a new portal user for this company
    //   POST /client-portal/users  { name, email, password }
    // ──────────────────────────────────────────────────────────────────────
    public function addPortalUser(Request $request)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);
        if (!$client) return response()->json(['success' => false, 'message' => 'Client not found.'], 404);

        $request->validate([
            'name'     => 'required|string|max:255',
            'email'    => 'required|email|unique:users,email',
            'password' => 'nullable|string|min:6',
        ]);

        $plainPassword = $request->filled('password') ? $request->input('password') : Str::random(10);

        $newUser = User::create([
            'name'     => $request->name,
            'email'    => $request->email,
            'password' => Hash::make($plainPassword),
        ]);

        // Assign the 'client' role so this user ONLY has portal access (no admin/staff)
        $clientRole = Role::where('slug', 'client')->first();
        if ($clientRole) $newUser->roles()->attach($clientRole);

        // Link to this client via pivot (scoped to this company)
        \App\Models\ClientPortalUser::create([
            'crm_client_id' => $client->id,
            'user_id'       => $newUser->id,
        ]);

        return response()->json([
            'success'        => true,
            'message'        => 'Portal user created and linked to ' . $client->company_name . '.',
            'plain_password' => $plainPassword,
            'user'           => ['id' => $newUser->id, 'name' => $newUser->name, 'email' => $newUser->email, 'is_primary' => false],
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT: Remove a portal user's access
    //   DELETE /client-portal/users/{userId}
    // ──────────────────────────────────────────────────────────────────────
    public function removePortalUser(Request $request, int $userId)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);
        if (!$client) return response()->json(['success' => false, 'message' => 'Client not found.'], 404);

        if ($userId === $client->user_id) {
            return response()->json(['success' => false, 'message' => 'Cannot remove the primary account.'], 422);
        }

        \App\Models\ClientPortalUser::where('crm_client_id', $client->id)
            ->where('user_id', $userId)
            ->delete();

        return response()->json(['success' => true, 'message' => 'Access removed.']);
    }

    // ── GET /client-portal/my-wallet ──────────────────────────────────────
    public function myWallet(Request $request)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);
        if (!$client) {
            return response()->json(['success' => false, 'message' => 'Client record not found.'], 404);
        }

        $month     = now()->format('Y-m');
        $contracts = CrmContract::where('crm_client_id', $client->id)
            ->where('status', 'active')
            ->where(function ($q) {
                $q->whereNull('end_date')
                  ->orWhereDate('end_date', '>=', now()->toDateString());
            })
            ->with('package')
            ->get();

        $wallets = $contracts->map(function ($contract) use ($month) {
            $period         = ContractPeriod::where('crm_contract_id', $contract->id)
                ->where('period_month', $month)
                ->first();
            $monthlyCredits = (int) ($contract->package?->monthly_credits ?? 0);

            // If the period exists but was created without credits_allocated (e.g. first request
            // submission this month before auto-deduct ran), seed it now so the wallet is accurate.
            if ($period && $period->credits_allocated === 0 && $monthlyCredits > 0) {
                $period->update(['credits_allocated' => $monthlyCredits]);
                $period->refresh();
            }

            $creditsTotal     = $period ? ($period->credits_allocated + $period->credits_rolled_over + $period->credits_topup) : $monthlyCredits;
            $creditsUsed      = $period ? $period->credits_used : 0;
            $creditsRemaining = $period ? $period->credits_remaining : $monthlyCredits;

            return [
                'contract_id'       => $contract->id,
                'contract_title'    => $contract->title ?? "Contract #{$contract->id}",
                'package_name'      => $contract->package?->name,
                'topup_rate'        => (float) ($contract->package?->topup_rate ?? 2.00),
                'credit_rollover'   => (bool) ($contract->package?->credit_rollover ?? false),
                'period_month'      => $month,
                'credits_total'     => $creditsTotal,
                'credits_used'      => $creditsUsed,
                'credits_remaining' => $creditsRemaining,
                'period_exists'     => $period !== null,
            ];
        });

        return response()->json(['success' => true, 'month' => $month, 'wallets' => $wallets]);
    }

    // ── POST /client-portal/topup-request ────────────────────────────────────
    public function requestTopup(Request $request)
    {
        $user   = $request->user();
        $client = $this->resolveClient($user);
        if (!$client) {
            return response()->json(['success' => false, 'message' => 'Client record not found.'], 404);
        }

        $validator = Validator::make($request->all(), [
            'crm_contract_id' => 'required|exists:crm_contracts,id',
            'credits'         => 'required|integer|min:1',
            'reason'          => 'nullable|string|max:500',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        $contract = CrmContract::where('id', $request->crm_contract_id)
            ->where('crm_client_id', $client->id)
            ->where('status', 'active')
            ->where(function ($q) {
                $q->whereNull('end_date')
                  ->orWhereDate('end_date', '>=', now()->toDateString());
            })
            ->with('package')
            ->first();
        if (!$contract) {
            return response()->json(['success' => false, 'message' => 'Active contract not found.'], 404);
        }

        $month  = now()->format('Y-m');
        $period = ContractPeriod::where('crm_contract_id', $contract->id)
            ->where('period_month', $month)
            ->first();
        if (!$period) {
            return response()->json(['success' => false, 'message' => 'No active billing period for this month.'], 422);
        }

        $topupRate = (float) ($contract->package?->topup_rate ?? 2.00);
        $credits   = (int) $request->credits;
        $topup = CreditTopupRequest::create([
            'contract_period_id' => $period->id,
            'requested_by'       => $user->id,
            'credits_requested'  => $credits,
            'amount_rm'          => round($credits * $topupRate, 2),
            'status'             => 'pending',
            'reason'             => $request->reason ?? 'Topup requested via client portal',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Topup request submitted. RM ' . number_format($topup->amount_rm, 2) . ' will be invoiced once approved.',
            'topup'   => [
                'id'                => $topup->id,
                'credits_requested' => $topup->credits_requested,
                'amount_rm'         => $topup->amount_rm,
                'status'            => $topup->status,
            ],
        ], 201);
    }

    // ──────────────────────────────────────────────────────────────────────
    // GET /client-portal/catalog
    // Returns active services and packages the client can purchase.
    // ──────────────────────────────────────────────────────────────────────
    public function catalog(Request $request)
    {
        $services = \App\Models\Service::where('is_active', true)
            ->with('deliverables')
            ->orderBy('name')
            ->get()
            ->map(fn($s) => [
                'id'             => $s->id,
                'name'           => $s->name,
                'category'       => $s->category,
                'description'    => $s->description,
                'pricing_type'   => $s->pricing_type,
                'pricing_amount' => (float) $s->pricing_amount,
                'deliverables'   => $s->deliverables->map(fn($d) => $d->description)->filter()->values(),
            ]);

        $packages = \App\Models\ServicePackage::where('is_active', true)
            ->where('monthly_credits', '>', 0)
            ->with('services')
            ->orderBy('price')
            ->get()
            ->map(fn($p) => [
                'id'          => $p->id,
                'name'        => $p->name,
                'description' => $p->description,
                'price'       => (float) $p->price,
                'duration'    => $p->duration,
                'discount'    => $p->discount,
                'is_popular'  => (bool) $p->is_popular,
                'services'    => $p->services->map(fn($s) => ['id' => $s->id, 'name' => $s->name, 'category' => $s->category]),
            ]);

        $catalogueItems = CreditCatalogue::where('is_active', true)
            ->onRequest()
            ->with('service:id,category')
            ->orderBy('category')
            ->orderBy('order_index')
            ->get()
            ->map(fn($c) => [
                'id'          => $c->id,
                'name'        => $c->name,
                'category'    => $c->service?->category ?? $c->category,
                'credit_cost' => $c->credit_cost,
                'service_id'  => $c->service_id,
            ]);

        return response()->json(['services' => $services, 'packages' => $packages, 'catalogue_items' => $catalogueItems]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // POST /client-portal/purchase
    // Client submits a purchase request → creates a pending CrmContract.
    // ──────────────────────────────────────────────────────────────────────
    public function purchase(Request $request)
    {
        $user   = Auth::user();
        $client = $this->resolveClient($user);

        if (!$client) {
            return response()->json(['success' => false, 'message' => 'Client account not found.'], 404);
        }

        $validated = $request->validate([
            'type'       => 'required|in:service,package',
            'item_id'    => 'required|integer',
            'start_date' => 'nullable|date',
            'notes'      => 'nullable|string|max:1000',
        ]);

        if ($validated['type'] === 'service') {
            return response()->json([
                'success' => false,
                'message' => 'Single services now use the Request flow. Please submit from Client Portal > Projects > New Single Service Request.',
            ], 422);
        }

        $item = \App\Models\ServicePackage::where('is_active', true)
            ->where('monthly_credits', '>', 0)
            ->with('services')
            ->find($validated['item_id']);
        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Selected package is not available for portal purchase.',
            ], 422);
        }

        $isMonthlyPackage = ((int) ($item->monthly_credits ?? 0)) > 0;
        $startDateInput = $validated['start_date'] ?? now()->toDateString();
        $contractStartDate = \Carbon\Carbon::parse($startDateInput);
        $contractData = [
            'crm_client_id' => $client->id,
            'client_name'   => $client->company_name,
            'package_id'    => $item->id,
            'title'         => $item->name . ' Package — ' . $client->company_name,
            'service'       => $item->name,
            'value'         => $item->price ?? 0,
            'currency'      => 'USD',
            'contract_type' => $isMonthlyPackage ? 'monthly' : 'one-time',
            'status'        => 'active',
            'start_date'    => $contractStartDate->toDateString(),
            'end_date'      => $isMonthlyPackage ? $contractStartDate->copy()->addMonth()->subDay()->toDateString() : null,
            'notes'         => $validated['notes'] ?? 'Requested via client portal.',
            'progress'      => 0,
        ];

        $contract = \App\Models\CrmContract::create($contractData);

        // ── Post-purchase activation hook: ensure wallet period is ready ──
        $startDate = \Carbon\Carbon::parse($contract->start_date ?? now());
        if ($startDate->isFuture()) {
            $contract->update(['status' => 'pending']);
        }

        if ($contract->package_id && $isMonthlyPackage) {
            ContractPeriod::firstOrCreate(
                [
                    'crm_contract_id' => $contract->id,
                    'period_month'    => $startDate->format('Y-m'),
                ],
                [
                    'period_start'        => $startDate->copy()->startOfMonth()->toDateString(),
                    'period_end'          => $startDate->copy()->endOfMonth()->toDateString(),
                    'request_cutoff'      => $startDate->copy()->startOfMonth()->addDays(14)->toDateString(),
                    'status'              => 'open',
                    'credits_allocated'   => (int) ($item->monthly_credits ?? 0),
                    'credits_rolled_over' => 0,
                    'credits_topup'       => 0,
                ]
            );
        }

        // ── Auto-sign on behalf of client ──────────────────────────────────
        $contract->update([
            'signed'    => true,
            'signed_by' => $client->company_name,
            'signed_at' => now(),
        ]);

        // ── Auto-create invoice ────────────────────────────────────────────
        try {
            $invoice = CrmInvoice::create([
                'crm_contract_id' => $contract->id,
                'crm_client_id'   => $client->id,
                'service_id'      => $validated['type'] === 'service' ? $item->id : null,
                'package_id'      => $validated['type'] === 'package' ? $item->id : null,
                'invoice_number'  => CrmInvoice::nextNumber(),
                'client_name'     => $client->company_name,
                'service'         => $item->name,
                'amount'          => $contract->value,
                'tax_amount'      => 0,
                'total_amount'    => $contract->value,
                'currency'        => $contract->currency ?? 'USD',
                'status'          => 'sent',
                'issue_date'      => now()->toDateString(),
                'due_date'        => now()->addDays(30)->toDateString(),
                'notes'           => 'Auto-generated invoice for client portal purchase.',
                'created_by'      => null,
            ]);

            \App\Models\CrmInvoiceItem::create([
                'crm_invoice_id' => $invoice->id,
                'description'    => $item->name,
                'quantity'       => 1,
                'unit_price'     => $contract->value,
                'total'          => $contract->value,
                'sort_order'     => 0,
            ]);
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::warning('Auto-invoice creation failed: ' . $e->getMessage());
        }

        // ── Notify staff: new purchase received ────────────────────────────────────
        try {
            $valueStr = $contract->value > 0 ? ' | Value: $' . number_format($contract->value, 2) : '';
            ProdRequestInbox::create([
                'crm_contract_id' => $contract->id,
                'title'           => 'New Purchase: ' . $contract->title,
                'type'            => 'notification',
                'description'     => $client->company_name . ' purchased via client portal.'
                    . $valueStr
                    . ($validated['notes'] ? ' | Note: ' . $validated['notes'] : ''),
                'status'          => 'approved',
                'source'          => 'client_portal',
                'requested_by'    => $client->company_name,
            ]);
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::warning('Inbox notification for purchase failed: ' . $e->getMessage());
        }
        // ───────────────────────────────────────────────────────────────────

        return response()->json([
            'success'  => true,
            'message'  => $contract->status === 'active'
                ? 'Package purchased successfully. Your contract is active and ready for requests.'
                : 'Purchase received. Contract is pending and will activate on the selected start date.',
            'contract' => [
                'id'     => $contract->id,
                'title'  => $contract->title,
                'status' => $contract->status,
                'value'  => (float) $contract->value,
            ],
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────
    public function info(Request $request)
    {
        $request->validate(['token' => 'required|string']);

        $hashed = hash('sha256', $request->token);
        $client = CrmClient::where('portal_token', $hashed)
            ->where('portal_token_expires_at', '>', now())
            ->first();

        if (!$client) {
            return response()->json(['success' => false, 'message' => 'Invalid or expired link.'], 404);
        }

        return response()->json([
            'success' => true,
            'client'  => [
                'id'           => $client->id,
                'company_name' => $client->company_name,
                'contact_name' => $client->contact_name,
            ],
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT: Get active service categories
    //   GET /client-portal/categories
    // ──────────────────────────────────────────────────────────────────────
    public function categories()
    {
        $cats = ServiceCategory::where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name', 'slug', 'colour', 'icon', 'description', 'delivery_days']);

        return response()->json(['success' => true, 'data' => $cats]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // CLIENT: Get active request fields grouped by service category
    //   GET /client-portal/request-fields
    // ──────────────────────────────────────────────────────────────────────
    public function requestFields()
    {
        $fields = ServiceRequestField::with('service:id,name')
            ->where('is_active', true)
            ->orderBy('category')
            ->orderBy('sort_order')
            ->get(['id','category','service_id','field_key','label','field_type','options','placeholder','sort_order']);

        $grouped = $fields->map(function ($f) {
            $f->service_name = $f->service?->name;
            unset($f->service);
            return $f;
        })->groupBy('category')->map(fn ($rows) => $rows->values());

        return response()->json([
            'success' => true,
            'data'    => $grouped,
        ]);
    }

    public function getProductionForClient(int $deliverableId)
    {
        $user   = Auth::user();
        $client = $this->resolveClient($user);

        // Verify this deliverable belongs to the client
        $production = VideoProduction::where('prod_deliverable_id', $deliverableId)
            ->where('crm_client_id', $client->id)
            ->whereNull('deleted_at')
            ->with([
                'scenes:id,video_production_id,scene_number,name,description,script_text,location_name,time_of_day,interior_exterior,duration_min,sort_order',
                'locations:id,video_production_id,name,address,shoot_date,call_time,notes',
                'checklist:id,video_production_id,title,phase,is_done,due_date',
            ])
            ->first();

        if (!$production) {
            return response()->json(['success' => false, 'message' => 'No production found.'], 404);
        }

        return response()->json([
            'success' => true,
            'data'    => [
                'id'             => $production->id,
                'title'          => $production->title,
                'status'         => $production->status,
                'video_type'     => $production->video_type,
                'director'       => $production->director,
                'format'         => $production->format,
                'duration_min'   => $production->duration_min,
                'shoot_date'     => $production->shoot_date?->toDateString(),
                'wrap_date'      => $production->wrap_date?->toDateString(),
                'brief'          => $production->brief,
                'scenes'         => $production->scenes->map(fn ($s) => [
                    'id'                => $s->id,
                    'scene_number'      => $s->scene_number,
                    'name'              => $s->name,
                    'description'       => $s->description,
                    'script_text'       => $s->script_text,
                    'location_name'     => $s->location_name,
                    'time_of_day'       => $s->time_of_day,
                    'interior_exterior' => $s->interior_exterior,
                    'duration_min'      => $s->duration_min,
                ]),
                'locations'      => $production->locations->map(fn ($l) => [
                    'id'         => $l->id,
                    'name'       => $l->name,
                    'address'    => $l->address,
                    'shoot_date' => $l->shoot_date?->toDateString(),
                    'call_time'  => $l->call_time,
                    'notes'      => $l->notes,
                ]),
                'checklist'      => $production->checklist->map(fn ($ch) => [
                    'title'    => $ch->title,
                    'phase'    => $ch->phase,
                    'is_done'  => $ch->is_done,
                    'due_date' => $ch->due_date?->toDateString(),
                ]),
                'text_notes' => ProdTaskAttachment::where('prod_deliverable_id', $deliverableId)
                    ->where('mime_type', 'text/plain')
                    ->with('uploader:id,name')
                    ->latest()
                    ->get()
                    ->map(fn ($a) => [
                        'id'             => $a->id,
                        'filename'       => $a->filename,
                        'content'        => $a->content ?? (
                            Storage::disk('public')->exists($a->path)
                                ? Storage::disk('public')->get($a->path)
                                : ''
                        ),
                        'uploader_name'  => $a->uploader?->name,
                        'is_client_note' => (bool) $a->is_client_note,
                        'can_edit'       => (bool) $a->is_client_note && (int) $a->user_id === (int) $user->id,
                        'created_at'     => $a->created_at?->toISOString(),
                    ]),
            ],
        ]);
    }

    public function listProductionsForClient()
    {
        $user   = Auth::user();
        $client = $this->resolveClient($user);

        $productions = VideoProduction::where('crm_client_id', $client->id)
            ->whereNull('deleted_at')
            ->orderBy('shoot_date')
            ->get()
            ->map(fn ($p) => [
                'id'          => $p->id,
                'title'       => $p->title,
                'status'      => $p->status,
                'video_type'  => $p->video_type,
                'director'    => $p->director,
                'shoot_date'  => $p->shoot_date?->toDateString(),
                'wrap_date'   => $p->wrap_date?->toDateString(),
                'format'      => $p->format,
                'duration_min'=> $p->duration_min,
                'brief'       => $p->brief,
                'prod_deliverable_id' => $p->prod_deliverable_id,
            ]);

        return response()->json(['success' => true, 'data' => $productions]);
    }

    public function uploadClientNote(int $deliverableId, Request $request)
    {
        $user   = Auth::user();
        $client = $this->resolveClient($user);

        // Verify deliverable belongs to this client
        $deliverable = ProdDeliverable::where('id', $deliverableId)
            ->whereHas('contract', fn ($q) => $q->where('crm_client_id', $client->id))
            ->whereNull('deleted_at')
            ->first();

        if (!$deliverable) {
            return response()->json(['success' => false, 'message' => 'Deliverable not found.'], 404);
        }

        $validated = $request->validate([
            'content'  => 'required|string|max:100000',
            'filename' => 'nullable|string|max:255',
        ]);

        $content  = $validated['content'];
        $filename = $validated['filename'] ?? ('client-note-' . now()->format('Y-m-d') . '.txt');
        $safeBase = Str::slug(pathinfo($filename, PATHINFO_FILENAME));
        $safeBase = $safeBase !== '' ? $safeBase : 'client-note';
        $storagePath = 'prod_attachments/deliverables/' . $deliverableId . '/' . $safeBase . '.txt';

        Storage::disk('public')->put($storagePath, $content);

        $attachment = ProdTaskAttachment::create([
            'user_id'             => $user->id,
            'prod_deliverable_id' => $deliverableId,
            'prod_task_id'        => null,
            'filename'            => $filename,
            'path'                => $storagePath,
            'mime_type'           => 'text/plain',
            'size'                => strlen($content),
            'is_client_note'      => true,
            'content'             => $content,
        ]);

        return response()->json([
            'success' => true,
            'data'    => [
                'id'             => $attachment->id,
                'filename'       => $attachment->filename,
                'content'        => $content,
                'uploader_name'  => $user->name,
                'is_client_note' => true,
                'can_edit'       => true,
                'created_at'     => $attachment->created_at->toISOString(),
            ],
        ], 201);
    }

    public function updateClientNote(int $deliverableId, int $noteId, Request $request)
    {
        $user   = Auth::user();
        $client = $this->resolveClient($user);

        // Verify deliverable belongs to this client
        $deliverable = ProdDeliverable::where('id', $deliverableId)
            ->whereHas('contract', fn ($q) => $q->where('crm_client_id', $client->id))
            ->whereNull('deleted_at')
            ->first();

        if (!$deliverable) {
            return response()->json(['success' => false, 'message' => 'Deliverable not found.'], 404);
        }

        $validated = $request->validate([
            'content' => 'required|string|max:100000',
        ]);

        $attachment = ProdTaskAttachment::where('id', $noteId)
            ->where('prod_deliverable_id', $deliverableId)
            ->where('mime_type', 'text/plain')
            ->where('is_client_note', true)
            ->first();

        if (!$attachment) {
            return response()->json(['success' => false, 'message' => 'Note not found.'], 404);
        }

        if ((int) $attachment->user_id !== (int) $user->id) {
            return response()->json(['success' => false, 'message' => 'You can only edit your own notes.'], 403);
        }

        $content = $validated['content'];

        Storage::disk('public')->put($attachment->path, $content);
        $attachment->update([
            'content' => $content,
            'size'    => strlen($content),
        ]);

        return response()->json([
            'success' => true,
            'data'    => [
                'id'             => $attachment->id,
                'filename'       => $attachment->filename,
                'content'        => $content,
                'uploader_name'  => $user->name,
                'is_client_note' => true,
                'can_edit'       => true,
                'created_at'     => $attachment->created_at?->toISOString(),
            ],
        ]);
    }

    /**
     * Get all due dates reserved by active requests.
     */
    public function reservedDates()
    {
        $dates = ProdRequestInbox::whereNotIn('status', ['rejected', 'cancelled'])
            ->whereNotNull('due_date')
            ->whereNull('deleted_at')
            ->selectRaw('due_date, COUNT(*) as count')
            ->groupBy('due_date')
            ->having('count', '>=', 5)
            ->get()
            ->map(fn($item) => $item->due_date ? $item->due_date->toDateString() : null)
            ->filter()
            ->values();

        return response()->json([
            'success' => true,
            'dates'   => $dates,
        ]);
    }
}
