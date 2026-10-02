<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class OpsStrategyDecision extends Model
{
    use HasFactory;

    protected $fillable = [
        'prod_request_inbox_id',
        'crm_contract_id',
        'intake_state',
        'planning_state',
        'capacity_state',
        'decision_state',
        'readiness_state',
        'risk_level',
        'risk_flags',
        'workload_points',
        'estimated_hours',
        'recommended_assignee_id',
        'decision_notes',
        'decided_by',
        'decided_at',
    ];

    protected $casts = [
        'risk_flags' => 'array',
        'decided_at' => 'datetime',
    ];

    public function inbox()
    {
        return $this->belongsTo(ProdRequestInbox::class, 'prod_request_inbox_id');
    }

    public function contract()
    {
        return $this->belongsTo(CrmContract::class, 'crm_contract_id');
    }

    public function recommendedAssignee()
    {
        return $this->belongsTo(User::class, 'recommended_assignee_id');
    }

    public function decidedBy()
    {
        return $this->belongsTo(User::class, 'decided_by');
    }
}
