<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class CrmInvoiceItem extends Model
{
    use HasFactory;

    protected $table = 'crm_invoice_items';

    protected $fillable = [
        'crm_invoice_id',
        'description',
        'quantity',
        'unit_price',
        'total',
        'sort_order',
    ];

    protected $casts = [
        'quantity'   => 'decimal:2',
        'unit_price' => 'decimal:2',
        'total'      => 'decimal:2',
    ];

    public function invoice()
    {
        return $this->belongsTo(CrmInvoice::class, 'crm_invoice_id');
    }
}
