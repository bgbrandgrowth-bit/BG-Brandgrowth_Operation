<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Api\Admin\NotificationController;
use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Approval;
use App\Models\CrmCommission;
use App\Models\CrmContract;
use App\Models\CrmInvoice;
use App\Models\CrmInvoiceItem;
use App\Models\Task;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class ApprovalController extends Controller
{
    // ─── GET /work/active-contracts ─────────────────────────────────
    // Returns active/pending CRM contracts for the approval submission dropdown
    public function activeContracts()
    {
        try {
            $contracts = CrmContract::whereIn('status', ['active', 'pending'])
                ->whereNull('deleted_at')
                ->with('client:id,company_name')
                ->orderBy('client_name')
                ->get()
                ->map(fn ($c) => [
                    'id'          => $c->id,
                    'title'       => $c->title,
                    'client_name' => $c->client_name,
                    'status'      => $c->status,
                    'service'     => $c->service,
                    'start_date'  => $c->start_date?->toDateString(),
                    'end_date'    => $c->end_date?->toDateString(),
                ]);

            return response()->json([
                'success' => true,
                'data'    => $contracts,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to load contracts',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    // ─── GET /work/approvals ─────────────────────────────────────────
    public function index(Request $request)
    {
        try {
            $status   = $request->query('status');
            $priority = $request->query('priority');
            $type     = $request->query('type');
            $search   = $request->query('search');

            $query = Approval::with([
                    'submitter:id,name,email',
                    'approver:id,name',
                    'task:id,title,status',
                    'prodTask:id,title,status',
                    'prodDeliverable:id,name,status',
                    'project:id,name',
                ])
                ->when($status && $status !== 'all', fn ($q) => $q->where('status', $status))
                ->when($priority && $priority !== 'all', fn ($q) => $q->where('priority', $priority))
                ->when($type && $type !== 'all', fn ($q) => $q->where('type', $type))
                ->when($search, fn ($q) => $q->where('title', 'like', "%{$search}%")
                    ->orWhere('client_name', 'like', "%{$search}%"))
                ->orderByRaw("FIELD(status, 'pending', 'revision', 'approved', 'rejected')")
                ->orderBy('due_date', 'asc')
                ->orderBy('created_at', 'desc');

            $approvals = $query->get();

            // Stats
            $stats = [
                'total'   => $approvals->count(),
                'pending' => $approvals->where('status', 'pending')->count(),
                'revision'=> $approvals->where('status', 'revision')->count(),
                'approved'=> $approvals->where('status', 'approved')->count(),
                'rejected'=> $approvals->where('status', 'rejected')->count(),
                'overdue' => $approvals->filter(fn ($a) =>
                    $a->status === 'pending' &&
                    $a->due_date &&
                    $a->due_date->isPast()
                )->count(),
            ];

            return response()->json([
                'success' => true,
                'data'    => $approvals,
                'stats'   => $stats,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to load approvals',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    // ─── POST /work/approvals ────────────────────────────────────────
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'task_id'             => 'nullable|exists:tasks,id',
            'prod_task_id'        => 'nullable|exists:prod_tasks,id',
            'prod_deliverable_id' => 'nullable|exists:prod_deliverables,id',
            'project_id'          => 'nullable|exists:projects,id',
            'contract_id'         => 'nullable|exists:crm_contracts,id',
            'type'         => 'required|in:Design,Video,Content,Poster,Social Media,Project Request',
            'title'        => 'required|string|max:255',
            'description'  => 'nullable|string|max:2000',
            'project_name' => 'nullable|string|max:255',
            'client_name'  => 'nullable|string|max:255',
            'priority'     => 'nullable|in:high,medium,low',
            'due_date'     => 'nullable|date',
            'files'        => 'nullable|array',
            'files.*'      => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors'  => $validator->errors(),
            ], 422);
        }

        try {
            $data = $validator->validated();

            // Auto-fill client_name from contract when contract_id is provided
            if (!empty($data['contract_id'])) {
                $contract = CrmContract::find($data['contract_id']);
                if ($contract) {
                    $data['client_name']  = $data['client_name']  ?? $contract->client_name;
                    $data['project_name'] = $data['project_name'] ?? $contract->title;
                }
            }

            // Auto-fill from prod_deliverable when provided
            if (!empty($data['prod_deliverable_id'])) {
                $deliverable = \App\Models\ProdDeliverable::with('contract:id,title,client_name')
                    ->find($data['prod_deliverable_id']);
                if ($deliverable) {
                    $data['client_name']  = $data['client_name']  ?? $deliverable->contract?->client_name;
                    $data['project_name'] = $data['project_name'] ?? $deliverable->name;
                    $data['contract_id']  = $data['contract_id']  ?? $deliverable->crm_contract_id;
                }
            }

            $approval = Approval::create([
                ...$data,
                'submitted_by' => Auth::id(),
                'status'       => 'pending',
                'revisions'    => 0,
                'priority'     => $request->priority ?? 'medium',
            ]);

            // Update linked task status to 'review'
            if ($approval->task_id) {
                Task::where('id', $approval->task_id)->update(['status' => 'review']);
            }

            // Update linked prod_task status to 'review'
            if ($approval->prod_task_id) {
                \App\Models\ProdTask::where('id', $approval->prod_task_id)
                    ->update(['status' => 'review']);
            }

            ActivityLog::record('created', $approval, [], $approval->fresh()->toArray());

            return response()->json([
                'success' => true,
                'message' => 'Approval submitted',
                'data'    => $approval->load(['submitter:id,name', 'task:id,title']),
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to submit approval',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    // ─── GET /work/approvals/{id} ────────────────────────────────────
    public function show(int $id)
    {
        try {
            $approval = Approval::with([
                'submitter:id,name,email',
                'approver:id,name',
                'task',
                'project',
            ])->findOrFail($id);

            return response()->json([
                'success' => true,
                'data'    => $approval,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Approval not found',
            ], 404);
        }
    }

    // ─── POST /work/approvals/{id}/approve ───────────────────────────
    public function approve(int $id)
    {
        try {
            $approval = Approval::findOrFail($id);
            $before = $approval->toArray();

            $approval->update([
                'status'      => 'approved',
                'approved_by' => Auth::id(),
                'approved_at' => now(),
                'feedback'    => null,
            ]);

            // Update linked task status to 'completed' if exists
            if ($approval->task_id) {
                Task::where('id', $approval->task_id)->update([
                    'status'       => 'completed',
                    'is_completed' => true,
                    'completed_at' => now(),
                    'progress'     => 100,
                ]);
            }

            // Update linked prod_task status to 'done'
            if ($approval->prod_task_id) {
                \App\Models\ProdTask::where('id', $approval->prod_task_id)
                    ->update(['status' => 'done']);
            }

            // ── GAP 5: Approval approved + has contract → invoice line item + commission ──
            if ($approval->contract_id) {
                try {
                    $contract = CrmContract::find($approval->contract_id);
                    if ($contract) {
                        // Find or create a draft invoice for the current billing month
                        $invoice = CrmInvoice::where('crm_contract_id', $contract->id)
                            ->where('status', 'draft')
                            ->whereYear('issue_date', now()->year)
                            ->whereMonth('issue_date', now()->month)
                            ->first();

                        if (!$invoice) {
                            $invoice = CrmInvoice::create([
                                'crm_contract_id' => $contract->id,
                                'crm_client_id'   => $contract->crm_client_id,
                                'invoice_number'  => CrmInvoice::nextNumber(),
                                'client_name'     => $contract->client_name,
                                'service'         => $contract->service,
                                'amount'          => 0,
                                'tax_amount'      => 0,
                                'total_amount'    => 0,
                                'currency'        => $contract->currency ?? 'USD',
                                'status'          => 'draft',
                                'issue_date'      => now()->toDateString(),
                                'due_date'        => now()->addDays(30)->toDateString(),
                                'notes'           => 'Auto-generated from approved deliverables — ' . now()->format('M Y'),
                                'created_by'      => Auth::id(),
                            ]);
                        }

                        // Append a line item for the approved work
                        $nextSort = CrmInvoiceItem::where('crm_invoice_id', $invoice->id)->max('sort_order') + 1;
                        CrmInvoiceItem::create([
                            'crm_invoice_id' => $invoice->id,
                            'description'    => 'Approved: ' . $approval->title,
                            'quantity'       => 1,
                            'unit_price'     => 0,
                            'total'          => 0,
                            'sort_order'     => $nextSort,
                        ]);

                        // Create commission for the sales rep if not already recorded for this invoice
                        if ($contract->assigned_to) {
                            $alreadyExists = CrmCommission::where('crm_invoice_id', $invoice->id)
                                ->where('user_id', $contract->assigned_to)
                                ->exists();
                            if (!$alreadyExists) {
                                $rate   = 10; // 10% default commission rate
                                $revenue = (float) ($contract->value ?? 0);
                                CrmCommission::create([
                                    'user_id'        => $contract->assigned_to,
                                    'crm_invoice_id' => $invoice->id,
                                    'revenue'        => $revenue,
                                    'rate'           => $rate,
                                    'amount'         => round($revenue * $rate / 100, 2),
                                    'currency'       => $contract->currency ?? 'USD',
                                    'status'         => 'pending',
                                    'period'         => now()->format('Y-m'),
                                    'notes'          => 'Auto-generated on approval of: ' . $approval->title,
                                ]);
                            }
                        }
                    }
                } catch (\Exception $invoiceEx) {
                    Log::warning('GAP5 — invoice/commission creation failed: ' . $invoiceEx->getMessage());
                }
            }
            // ─────────────────────────────────────────────────────────────────

            ActivityLog::record('approved', $approval, $before, $approval->fresh()->toArray());

            try {
                $actor = Auth::user()?->name ?? ('User #' . (string) Auth::id());
                $announcement = "Approval approved\n"
                    . "Title: " . (string) ($approval->title ?? '-') . "\n"
                    . "Client: " . (string) ($approval->client_name ?? '-') . "\n"
                    . "Approved by: " . $actor;

                NotificationController::sendInternalAlertAnnouncement($announcement, [
                    'module' => 'Approvals',
                    'status' => 'Approved',
                    'title' => (string) ($approval->title ?? '-'),
                    'client_name' => (string) ($approval->client_name ?? '-'),
                    'actor' => $actor,
                ]);
            } catch (\Throwable $notifyEx) {
                Log::warning('Approval internal alert (approved) failed: ' . $notifyEx->getMessage());
            }

            return response()->json([
                'success' => true,
                'message' => 'Approval approved successfully',
                'data'    => $approval->load(['submitter:id,name', 'approver:id,name']),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to approve',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    // ─── POST /work/approvals/{id}/reject ────────────────────────────
    public function reject(Request $request, int $id)
    {
        $validator = Validator::make($request->all(), [
            'feedback' => 'nullable|string|max:1000',
        ]);

        try {
            $approval = Approval::findOrFail($id);
            $before = $approval->toArray();

            $approval->update([
                'status'      => 'rejected',
                'approved_by' => Auth::id(),
                'approved_at' => now(),
                'feedback'    => $request->feedback,
            ]);

            // Update linked task status back to 'in-progress'
            if ($approval->task_id) {
                Task::where('id', $approval->task_id)->update(['status' => 'in-progress']);
            }

            // Update linked prod_task status back to 'in_progress'
            if ($approval->prod_task_id) {
                \App\Models\ProdTask::where('id', $approval->prod_task_id)
                    ->update(['status' => 'in_progress']);
            }

            ActivityLog::record('rejected', $approval, $before, $approval->fresh()->toArray());

            try {
                $actor = Auth::user()?->name ?? ('User #' . (string) Auth::id());
                $announcement = "Approval rejected\n"
                    . "Title: " . (string) ($approval->title ?? '-') . "\n"
                    . "Client: " . (string) ($approval->client_name ?? '-') . "\n"
                    . "Rejected by: " . $actor . "\n"
                    . "Reason: " . (string) ($request->feedback ?? '-');

                NotificationController::sendInternalAlertAnnouncement($announcement, [
                    'module' => 'Approvals',
                    'status' => 'Rejected',
                    'title' => (string) ($approval->title ?? '-'),
                    'client_name' => (string) ($approval->client_name ?? '-'),
                    'actor' => $actor,
                    'reason' => (string) ($request->feedback ?? '-'),
                ]);
            } catch (\Throwable $notifyEx) {
                Log::warning('Approval internal alert (rejected) failed: ' . $notifyEx->getMessage());
            }

            return response()->json([
                'success' => true,
                'message' => 'Approval rejected',
                'data'    => $approval->load(['submitter:id,name', 'approver:id,name']),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to reject',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    // ─── POST /work/approvals/{id}/revision ──────────────────────────
    public function requestRevision(Request $request, int $id)
    {
        $validator = Validator::make($request->all(), [
            'feedback' => 'required|string|max:1000',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        try {
            $approval = Approval::findOrFail($id);
            $before = $approval->toArray();

            $approval->update([
                'status'    => 'revision',
                'feedback'  => $request->feedback,
                'revisions' => $approval->revisions + 1,
            ]);

            // Update linked task status back to 'in-progress'
            if ($approval->task_id) {
                Task::where('id', $approval->task_id)->update([
                    'status'    => 'in-progress',
                    'revisions' => \DB::raw('revisions + 1'),
                ]);
            }

            // Update linked prod_task status back to 'in_progress' with revision increment
            if ($approval->prod_task_id) {
                \App\Models\ProdTask::where('id', $approval->prod_task_id)->update([
                    'status'    => 'in_progress',
                    'revisions' => \DB::raw('revisions + 1'),
                ]);
            }

            ActivityLog::record('updated', $approval, $before, $approval->fresh()->toArray());

            return response()->json([
                'success' => true,
                'message' => 'Revision requested',
                'data'    => $approval->fresh(['submitter:id,name']),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to request revision',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    // ─── POST /work/approvals/{id}/resubmit ──────────────────────────
    public function resubmit(Request $request, int $id)
    {
        $validator = Validator::make($request->all(), [
            'files' => 'nullable|array',
            'files.*' => 'nullable|string',
        ]);

        try {
            $approval = Approval::where('id', $id)
                ->where('submitted_by', Auth::id())
                ->firstOrFail();

            $before = $approval->toArray();

            $approval->update([
                'status'  => 'pending',
                'files'   => $request->files ?? $approval->files,
                'feedback'=> null,
            ]);

            // Update linked task status back to 'review'
            if ($approval->task_id) {
                Task::where('id', $approval->task_id)->update(['status' => 'review']);
            }

            // Update linked prod_task status back to 'review'
            if ($approval->prod_task_id) {
                \App\Models\ProdTask::where('id', $approval->prod_task_id)
                    ->update(['status' => 'review']);
            }

            ActivityLog::record('updated', $approval, $before, $approval->fresh()->toArray());

            return response()->json([
                'success' => true,
                'message' => 'Resubmitted for approval',
                'data'    => $approval->fresh(['submitter:id,name']),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to resubmit',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    // ─── DELETE /work/approvals/{id} ─────────────────────────────────
    public function destroy(int $id)
    {
        try {
            $approval = Approval::where('id', $id)
                ->where('submitted_by', Auth::id())
                ->firstOrFail();

            $before = $approval->toArray();

            $approval->delete();

            ActivityLog::record('deleted', $approval, $before);

            return response()->json([
                'success' => true,
                'message' => 'Approval deleted',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete approval',
            ], 500);
        }
    }
}
