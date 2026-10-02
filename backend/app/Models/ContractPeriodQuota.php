<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ContractPeriodQuota extends Model
{
    use HasFactory;

    protected $table = 'contract_period_quotas';

    protected $fillable = [
        'contract_period_id',
        'quota_type',
        'allocated',
        'used',
        'carry_over_in',
    ];

    protected $casts = [
        'allocated'     => 'integer',
        'used'          => 'integer',
        'carry_over_in' => 'integer',
    ];

    // ─── Relationships ─────────────────────────────────────────────────

    public function period()
    {
        return $this->belongsTo(ContractPeriod::class, 'contract_period_id');
    }

    // ─── Accessors ─────────────────────────────────────────────────────

    public function getAvailableAttribute(): int
    {
        return max(0, ($this->allocated + $this->carry_over_in) - $this->used);
    }

    public function getPctAttribute(): int
    {
        $total = $this->allocated + $this->carry_over_in;
        if ($total === 0) return 0;
        return (int) round(($this->used / $total) * 100);
    }
}
