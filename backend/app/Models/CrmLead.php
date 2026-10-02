<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class CrmLead extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'crm_leads';

    protected $fillable = [
        'crm_client_id',
        'company',
        'contact_name',
        'email',
        'phone',
        'stage',
        'value',
        'currency',
        'source',
        'service_type',
        'service_id',
        'package_id',
        'priority',
        'tags',
        'assigned_to',
        'expected_close_date',
        'notes',
    ];

    protected $casts = [
        'tags'                => 'array',
        'value'               => 'decimal:2',
        'expected_close_date' => 'date:Y-m-d',
    ];

    // ─── Relationships ────────────────────────────────────────────────

    public function client()
    {
        return $this->belongsTo(CrmClient::class, 'crm_client_id');
    }

    public function assignedUser()
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function contracts()
    {
        return $this->hasMany(CrmContract::class, 'crm_lead_id');
    }

    public function invoices()
    {
        return $this->hasMany(CrmInvoice::class, 'crm_lead_id');
    }

    public function commissions()
    {
        return $this->hasMany(CrmCommission::class, 'crm_lead_id');
    }

    // ─── Scopes ───────────────────────────────────────────────────────

    public function scopeByStage($query, string $stage)
    {
        return $query->where('stage', $stage);
    }
}
