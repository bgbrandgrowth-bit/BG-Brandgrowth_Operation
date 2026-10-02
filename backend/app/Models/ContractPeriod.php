<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ContractPeriod extends Model
{
    use HasFactory;

    protected $table = 'contract_periods';

    protected $fillable = [
        'crm_contract_id',
        'period_month',
        'period_start',
        'period_end',
        'request_cutoff',
        'status',
        'notes',
        'credits_allocated',
        'credits_rolled_over',
        'credits_topup',
        'auto_deducted',
        'auto_deducted_at',
    ];

    protected $casts = [
        'period_start'      => 'date:Y-m-d',
        'period_end'        => 'date:Y-m-d',
        'request_cutoff'    => 'date:Y-m-d',
        'credits_allocated' => 'integer',
        'credits_rolled_over'=> 'integer',
        'credits_topup'     => 'integer',
        'auto_deducted'     => 'boolean',
        'auto_deducted_at'  => 'datetime',
    ];

    // ─── Relationships ─────────────────────────────────────────────────

    public function contract()
    {
        return $this->belongsTo(CrmContract::class, 'crm_contract_id');
    }

    public function quotas()
    {
        return $this->hasMany(ContractPeriodQuota::class, 'contract_period_id');
    }

    public function deliverables()
    {
        return $this->hasMany(ProdDeliverable::class, 'contract_period_id');
    }

    public function topupRequests()
    {
        return $this->hasMany(CreditTopupRequest::class, 'contract_period_id');
    }

    // ─── Credit Wallet Accessors ───────────────────────────────────────

    /** Total credits available = allocated + rolled_over + topup */
    public function getCreditsTotalAttribute(): int
    {
        return ($this->credits_allocated ?? 0)
             + ($this->credits_rolled_over ?? 0)
             + ($this->credits_topup ?? 0);
    }

    /** Credits used = sum of credit_cost on non-soft-deleted deliverables that had credit deducted */
    public function getCreditsUsedAttribute(): int
    {
        return $this->deliverables()
            ->where('credits_deducted', true)
            ->sum('credit_cost');
    }

    /** Credits remaining */
    public function getCreditsRemainingAttribute(): int
    {
        return max(0, $this->credits_total - $this->credits_used);
    }

    /** Full wallet breakdown for API responses */
    public function getWalletSummaryAttribute(): array
    {
        $used  = $this->credits_used;
        $total = $this->credits_total;
        return [
            'allocated'    => $this->credits_allocated ?? 0,
            'rolled_over'  => $this->credits_rolled_over ?? 0,
            'topup'        => $this->credits_topup ?? 0,
            'total'        => $total,
            'used'         => $used,
            'remaining'    => max(0, $total - $used),
            'usage_pct'    => $total > 0 ? round(($used / $total) * 100, 1) : 0,
        ];
    }

    // ─── Accessors ─────────────────────────────────────────────────────

    /**
     * Returns quota summary keyed by type.
     * ["design" => ["allocated"=>8, "used"=>3, "carry_over_in"=>0, "available"=>5], ...]
     */
    public function getQuotaSummaryAttribute(): array
    {
        $summary = [];
        foreach ($this->quotas as $q) {
            $available = ($q->allocated + $q->carry_over_in) - $q->used;
            $summary[$q->quota_type] = [
                'allocated'     => $q->allocated,
                'used'          => $q->used,
                'carry_over_in' => $q->carry_over_in,
                'available'     => max(0, $available),
            ];
        }
        return $summary;
    }

    // ─── Static helpers ────────────────────────────────────────────────

    /**
     * Given a contract + request_date, return the correct ContractPeriod
     * based on the cutoff rule: if request_date > cutoff → next month's period.
     * Auto-creates the period if it doesn't exist.
     *
     * @param  CrmContract  $contract
     * @param  string|null  $requestDate  Y-m-d, defaults to today
     * @param  int          $cutoffDay    day of month (1-28) after which → next period
     * @return self
     */
    public static function resolvePeriodForDate(
        CrmContract $contract,
        ?string $requestDate = null,
        int $cutoffDay = 15,
        bool $useDirectCalendarMonth = false
    ): self {
        $date = Carbon::parse($requestDate ?? today());

        // Determine billing month
        if ($useDirectCalendarMonth) {
            $billingMonth = $date->copy()->startOfMonth();
        } else {
            if ($date->day > $cutoffDay) {
                $billingMonth = $date->copy()->addMonth()->startOfMonth();
            } else {
                $billingMonth = $date->copy()->startOfMonth();
            }
        }

        $monthKey = $billingMonth->format('Y-m');

        // Upsert the period row
        $period = self::firstOrCreate(
            [
                'crm_contract_id' => $contract->id,
                'period_month'    => $monthKey,
            ],
            [
                'period_start'   => $billingMonth->toDateString(),
                'period_end'     => $billingMonth->copy()->endOfMonth()->toDateString(),
                'request_cutoff' => Carbon::parse("{$monthKey}-{$cutoffDay}")->toDateString(),
                'status'         => 'open',
            ]
        );

        // Ensure quota rows exist for every type in the package
        if ($period->wasRecentlyCreated) {
            $quotaConfig = $contract->package?->quota_config ?? [];
            foreach ((array) $quotaConfig as $type => $amount) {
                ContractPeriodQuota::firstOrCreate(
                    ['contract_period_id' => $period->id, 'quota_type' => $type],
                    ['allocated' => (int) $amount, 'used' => 0, 'carry_over_in' => 0]
                );
            }
        }

        return $period;
    }
}
