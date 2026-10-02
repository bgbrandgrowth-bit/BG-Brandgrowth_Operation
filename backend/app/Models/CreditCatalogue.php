<?php

namespace App\Models;

use App\Constants\CreditFlow;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class CreditCatalogue extends Model
{
    use HasFactory;

    protected $table = 'credit_catalogue';

    protected $fillable = [
        'service_id',
        'name',
        'category',
        'credit_cost',
        'deduct_type',
        'auto_deduct_day',
        'creates_deliverable',
        'description',
        'is_active',
        'allow_overdraft',
        'order_index',
    ];

    protected $casts = [
        'service_id'          => 'integer',
        'credit_cost'         => 'integer',
        'auto_deduct_day'     => 'integer',
        'creates_deliverable' => 'boolean',
        'is_active'           => 'boolean',
        'allow_overdraft'     => 'boolean',
        'order_index'         => 'integer',
    ];

    // ─── Scopes ────────────────────────────────────────────────────────

    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }

    public function scopeAutoMonthly($query)
    {
        return $query->where('deduct_type', CreditFlow::DEDUCT_AUTO_MONTHLY);
    }

    public function scopeAutoOnDeliveryCreate($query)
    {
        return $query->where('deduct_type', CreditFlow::DEDUCT_AUTO_ON_DELIVERY_CREATE);
    }

    public function scopeOnRequest($query)
    {
        return $query->where('deduct_type', CreditFlow::DEDUCT_ON_REQUEST);
    }

    // ─── Relationships ─────────────────────────────────────────────────

    public function service()
    {
        return $this->belongsTo(Service::class);
    }

    public function deliverables()
    {
        return $this->hasMany(ProdDeliverable::class, 'catalogue_id');
    }
}
