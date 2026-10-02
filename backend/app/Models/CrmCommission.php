<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class CrmCommission extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'crm_commissions';

    protected $fillable = [
        'user_id',
        'crm_lead_id',
        'crm_invoice_id',
        'revenue',
        'rate',
        'amount',
        'currency',
        'status',
        'period',
        'notes',
        'paid_date',
        'approved_by',
    ];

    protected $casts = [
        'revenue'   => 'decimal:2',
        'rate'      => 'decimal:2',
        'amount'    => 'decimal:2',
        'paid_date' => 'date:Y-m-d',
    ];

    // ─── Relationships ─────────────────────────────────────────────────

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function lead()
    {
        return $this->belongsTo(CrmLead::class, 'crm_lead_id');
    }

    public function invoice()
    {
        return $this->belongsTo(CrmInvoice::class, 'crm_invoice_id');
    }

    public function approvedBy()
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
