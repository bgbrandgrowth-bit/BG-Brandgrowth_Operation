<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Support\Facades\Storage;

class CrmContract extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'crm_contracts';

    protected $fillable = [
        'crm_client_id',
        'crm_lead_id',
        'service_id',
        'package_id',
        'assigned_to',
        'title',
        'service',
        'client_name',
        'value',
        'currency',
        'contract_type',
        'status',
        'start_date',
        'end_date',
        'signed',
        'signed_by',
        'signed_at',
        'current_milestone',
        'progress',
        'file_path',
        'notes',
    ];

    protected $casts = [
        'start_date' => 'date:Y-m-d',
        'end_date'   => 'date:Y-m-d',
        'signed_at'  => 'datetime',
        'value'      => 'decimal:2',
        'progress'   => 'integer',
        'signed'     => 'boolean',
    ];

    // ─── Relationships ─────────────────────────────────────────────────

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

    public function assignedUser()
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function invoices()
    {
        return $this->hasMany(CrmInvoice::class, 'crm_contract_id');
    }

    public function prodDeliverables()
    {
        return $this->hasMany(\App\Models\ProdDeliverable::class, 'crm_contract_id');
    }

    public function prodTasks()
    {
        return $this->hasMany(\App\Models\ProdTask::class, 'crm_contract_id');
    }

    public function prodRequestInbox()
    {
        return $this->hasMany(\App\Models\ProdRequestInbox::class, 'crm_contract_id');
    }

    // ─── Accessors ─────────────────────────────────────────────────────

    public function periods()
    {
        return $this->hasMany(\App\Models\ContractPeriod::class, 'crm_contract_id')
                    ->orderBy('period_month');
    }

    public function currentPeriod(): ?\App\Models\ContractPeriod
    {
        $monthKey = now()->format('Y-m');
        return $this->periods()->where('period_month', $monthKey)->first();
    }

    /**
     * Auto-generate ContractPeriod rows for every calendar month from
     * start_date to end_date (or +12 months if open-ended), seeding
     * ContractPeriodQuota rows from the attached package's quota_config.
     * Skips months that already have a period row.
     */
    public function generatePeriods(int $cutoffDay = 15): void
    {
        if (! $this->start_date) return;

        $start     = $this->start_date->copy()->startOfMonth();
        $end       = $this->end_date
            ? $this->end_date->copy()->endOfMonth()
            : $start->copy()->addMonths(11)->endOfMonth();

        $quotaConfig = $this->package?->quota_config ?? [];
        $monthlyCredits = (int) ($this->package?->monthly_credits ?? 0);
        $cursor      = $start->copy();

        while ($cursor->lte($end)) {
            $monthKey = $cursor->format('Y-m');

            $period = \App\Models\ContractPeriod::firstOrCreate(
                ['crm_contract_id' => $this->id, 'period_month' => $monthKey],
                [
                    'period_start'   => $cursor->copy()->startOfMonth()->toDateString(),
                    'period_end'     => $cursor->copy()->endOfMonth()->toDateString(),
                    'request_cutoff' => \Carbon\Carbon::parse("{$monthKey}-{$cutoffDay}")->toDateString(),
                    'status'         => 'open',
                    'credits_allocated' => $monthlyCredits,
                    'credits_rolled_over' => 0,
                    'credits_topup' => 0,
                    'credits_used' => 0,
                ]
            );

            foreach ((array) $quotaConfig as $type => $amount) {
                \App\Models\ContractPeriodQuota::firstOrCreate(
                    ['contract_period_id' => $period->id, 'quota_type' => $type],
                    ['allocated' => (int) $amount, 'used' => 0, 'carry_over_in' => 0]
                );
            }

            $cursor->addMonth();
        }
    }

    // ─── Accessors ─────────────────────────────────────────────────────

    public function getFileUrlAttribute(): ?string
    {
        return $this->file_path
            ? Storage::disk('public')->url($this->file_path)
            : null;
    }

    public function getDaysRemainingAttribute(): ?int
    {
        if (! $this->end_date) return null;
        return (int) now()->startOfDay()->diffInDays($this->end_date->startOfDay(), false);
    }
}
