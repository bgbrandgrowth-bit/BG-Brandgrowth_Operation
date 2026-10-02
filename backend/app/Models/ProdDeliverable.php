<?php

namespace App\Models;

use App\Support\WorkStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ProdDeliverable extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'prod_deliverables';

    protected $fillable = [
        'crm_contract_id',
        'contract_period_id',
        'name',
        'type',
        'status',
        'due_date',
        'assigned_team',
        'notes',
        'quota_consumed',
        'sort_order',
        'request_date',
        'requested_by',
        'requested_by_user_id',
        'is_extra',
        'extra_charge',
        'is_carry_over',
        'carry_over_note',
        'deliverable_template_id',
        'catalogue_id',
        'credit_cost',
        'deduct_type',
        'credits_deducted',
        'is_topup',
        'topup_amount',
        'override_by',
        'override_reason',
        'assigned_to',
        'assigned_at',
        'assigned_by',
        'service_id',
        'completed_at',
        'completed_by',
        'qa_status',
        'reviewed_by',
        'reviewed_at',
        'revision_count',
        'root_cause_category',
        'blocked_flag',
        'blocker_reason',
    ];

    protected $casts = [
        'due_date'           => 'date:Y-m-d',
        'completed_at'       => 'datetime',
        'reviewed_at'        => 'datetime',
        'revision_count'     => 'integer',
        'blocked_flag'       => 'boolean',
        'request_date'     => 'date:Y-m-d',
        'assigned_at'      => 'datetime',
        'quota_consumed'   => 'integer',
        'sort_order'       => 'integer',
        'is_extra'         => 'boolean',
        'is_carry_over'    => 'boolean',
        'extra_charge'     => 'decimal:2',
        'credit_cost'      => 'integer',
        'credits_deducted' => 'boolean',
        'is_topup'         => 'boolean',
        'topup_amount'     => 'decimal:2',
    ];

    public function setStatusAttribute($value): void
    {
        $this->attributes['status'] = WorkStatus::normalizeDeliverable($value);
    }

    public function getStatusAttribute($value): ?string
    {
        return WorkStatus::normalizeDeliverable($value);
    }

    // ─── Relationships ─────────────────────────────────────────────────

    public function assignedTo()
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function assignedBy()
    {
        return $this->belongsTo(User::class, 'assigned_by');
    }

    public function contract()
    {
        return $this->belongsTo(CrmContract::class, 'crm_contract_id');
    }

    public function period()
    {
        return $this->belongsTo(ContractPeriod::class, 'contract_period_id');
    }

    public function requestedByUser()
    {
        return $this->belongsTo(User::class, 'requested_by_user_id');
    }

    public function template()
    {
        return $this->belongsTo(DeliverableTemplate::class, 'deliverable_template_id');
    }

    public function catalogue()
    {
        return $this->belongsTo(CreditCatalogue::class, 'catalogue_id');
    }

    public function overrideBy()
    {
        return $this->belongsTo(User::class, 'override_by');
    }

    public function topupRequests()
    {
        return $this->hasMany(CreditTopupRequest::class, 'deliverable_id');
    }

    public function tasks()
    {
        return $this->hasMany(ProdTask::class, 'prod_deliverable_id');
    }

    public function inboxItems()
    {
        return $this->hasMany(ProdRequestInbox::class, 'converted_deliverable_id');
    }

    public function taskGroups()
    {
        return $this->hasMany(ProdTaskGroup::class, 'prod_deliverable_id')->orderBy('order_index');
    }

    public function attachments()
    {
        return $this->hasMany(ProdTaskAttachment::class, 'prod_deliverable_id');
    }

    public function completedBy()
    {
        return $this->belongsTo(User::class, 'completed_by');
    }

    public bool $isSyncingFromTasks = false;

    public function syncStatusFromTasks(?int $actorId = null): void
    {
        $this->isSyncingFromTasks = true;
        $nextStatus = WorkStatus::deriveDeliverableFromTaskStatuses(
            $this->tasks()->whereNull('deleted_at')->pluck('status')
        );

        if ($nextStatus !== null && (string) $this->status !== $nextStatus) {
            $isNowDone = in_array($nextStatus, ['done', 'completed'], true);
            $wasDone   = in_array((string) $this->status, ['done', 'completed'], true);
            $extra = [];
            if ($isNowDone && !$wasDone) {
                $isDeliverableOwner = empty($this->assigned_to)
                    || (int) $this->assigned_to === (int) $actorId
                    || (int) $this->requested_by_user_id === (int) $actorId
                    || (int) $this->assigned_by === (int) $actorId;
                if (!$isDeliverableOwner) {
                    return;
                }
                $extra['completed_at'] = now();
                $extra['completed_by'] = $actorId ?: \Illuminate\Support\Facades\Auth::id();
            } elseif (!$isNowDone && $wasDone) {
                $extra['completed_at'] = null;
                $extra['completed_by'] = null;
            }
            $this->update(array_merge(['status' => $nextStatus], $extra));
        }
    }
}
