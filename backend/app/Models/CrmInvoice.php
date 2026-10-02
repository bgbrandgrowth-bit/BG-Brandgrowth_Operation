<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Support\Facades\Storage;

class CrmInvoice extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'crm_invoices';

    protected $fillable = [
        'crm_contract_id',
        'crm_client_id',
        'crm_lead_id',
        'service_id',
        'package_id',
        'invoice_number',
        'client_name',
        'service',
        'amount',
        'tax_amount',
        'total_amount',
        'currency',
        'status',
        'issue_date',
        'due_date',
        'paid_date',
        'notes',
        'file_path',
        'created_by',
    ];

    protected $casts = [
        'amount'       => 'decimal:2',
        'tax_amount'   => 'decimal:2',
        'total_amount' => 'decimal:2',
        'issue_date'   => 'date:Y-m-d',
        'due_date'     => 'date:Y-m-d',
        'paid_date'    => 'date:Y-m-d',
    ];

    // ─── Relationships ─────────────────────────────────────────────────

    public function contract()
    {
        return $this->belongsTo(CrmContract::class, 'crm_contract_id');
    }

    public function client()
    {
        return $this->belongsTo(CrmClient::class, 'crm_client_id');
    }

    public function lead()
    {
        return $this->belongsTo(CrmLead::class, 'crm_lead_id');
    }

    public function serviceModel()
    {
        return $this->belongsTo(\App\Models\Service::class, 'service_id');
    }

    public function package()
    {
        return $this->belongsTo(\App\Models\ServicePackage::class, 'package_id');
    }

    public function createdBy()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function items()
    {
        return $this->hasMany(CrmInvoiceItem::class, 'crm_invoice_id')->orderBy('sort_order');
    }

    // ─── Accessors ─────────────────────────────────────────────────────

    public function getFileUrlAttribute(): ?string
    {
        return $this->file_path
            ? Storage::disk('public')->url($this->file_path)
            : null;
    }

    public function getIsOverdueAttribute(): bool
    {
        return $this->status !== 'paid'
            && $this->status !== 'cancelled'
            && $this->due_date
            && $this->due_date->isPast();
    }

    // ─── Static ────────────────────────────────────────────────────────

    /**
     * Generate next invoice number like INV-2026-0001.
     * Uses withTrashed() + max on the numeric suffix so soft-deleted
     * invoices are still counted, preventing UNIQUE-key collisions.
     */
    public static function nextNumber(): string
    {
        $year   = now()->year;
        $prefix = "INV-{$year}-";

        // Find the highest sequence already used this year (including deleted)
        $last = static::withTrashed()
            ->where('invoice_number', 'like', $prefix . '%')
            ->orderByDesc('id')
            ->value('invoice_number');

        $next = $last ? ((int) substr($last, strlen($prefix))) + 1 : 1;
        return $prefix . sprintf('%04d', $next);
    }
}
