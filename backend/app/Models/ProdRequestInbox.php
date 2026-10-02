<?php

namespace App\Models;

use App\Support\WorkStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ProdRequestInbox extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'prod_request_inbox';

    protected $fillable = [
        'crm_contract_id',
        'crm_invoice_id',
        'service_id',
        'title',
        'type',
        'description',
        'status',
        'priority',
        'due_date',
        'source',
        'requested_by',
        'notes',
        'converted_deliverable_id',
    ];

    protected $casts = [
        'due_date' => 'date',
    ];

    public function setStatusAttribute($value): void
    {
        $this->attributes['status'] = WorkStatus::normalizeRequest($value);
    }

    public function getStatusAttribute($value): ?string
    {
        return WorkStatus::normalizeRequest($value);
    }

    // ─── Relationships ─────────────────────────────────────────────────

    public function contract()
    {
        return $this->belongsTo(CrmContract::class, 'crm_contract_id');
    }

    public function service()
    {
        return $this->belongsTo(\App\Models\Service::class);
    }

    public function convertedDeliverable()
    {
        return $this->belongsTo(ProdDeliverable::class, 'converted_deliverable_id');
    }

    public function invoice()
    {
        return $this->belongsTo(\App\Models\CrmInvoice::class, 'crm_invoice_id');
    }

    public function strategyDecision()
    {
        return $this->hasOne(OpsStrategyDecision::class, 'prod_request_inbox_id');
    }
}
