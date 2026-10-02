<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Quotation extends Model
{
    use HasFactory;

    protected $fillable = [
        'quote_number',
        'crm_client_id',
        'client_name',
        'client_company',
        'client_email',
        'client_phone',
        'client_address',
        'service_package_id',
        'package_name',
        'status',
        'subtotal',
        'discount_amount',
        'tax_percent',
        'tax_amount',
        'total_amount',
        'currency',
        'total_monthly_credits',
        'total_savings',
        'valid_until',
        'payment_terms',
        'notes',
        'terms',
        'items',
        'created_by',
    ];

    protected $casts = [
        'subtotal' => 'float',
        'discount_amount' => 'float',
        'tax_percent' => 'float',
        'tax_amount' => 'float',
        'total_amount' => 'float',
        'total_savings' => 'float',
        'total_monthly_credits' => 'integer',
        'items' => 'array',
        'valid_until' => 'date:Y-m-d',
    ];

    public function crmClient()
    {
        return $this->belongsTo(CrmClient::class, 'crm_client_id');
    }

    public function servicePackage()
    {
        return $this->belongsTo(ServicePackage::class, 'service_package_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
