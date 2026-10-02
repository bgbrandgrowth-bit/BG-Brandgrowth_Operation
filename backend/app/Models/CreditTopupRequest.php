<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class CreditTopupRequest extends Model
{
    use HasFactory;

    protected $table = 'credit_topup_requests';

    protected $fillable = [
        'contract_period_id',
        'deliverable_id',
        'requested_by',
        'approved_by',
        'credits_requested',
        'amount_rm',
        'status',
        'reason',
        'rejection_note',
        'approved_at',
    ];

    protected $casts = [
        'credits_requested' => 'integer',
        'amount_rm'         => 'decimal:2',
        'approved_at'       => 'datetime',
    ];

    // ─── Relationships ─────────────────────────────────────────────────

    public function period()
    {
        return $this->belongsTo(ContractPeriod::class, 'contract_period_id');
    }

    public function deliverable()
    {
        return $this->belongsTo(ProdDeliverable::class, 'deliverable_id');
    }

    public function requestedByUser()
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function approvedByUser()
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    // ─── Scopes ────────────────────────────────────────────────────────

    public function scopePending($query)
    {
        return $query->where('status', 'pending');
    }

    public function scopeApproved($query)
    {
        return $query->where('status', 'approved');
    }
}
