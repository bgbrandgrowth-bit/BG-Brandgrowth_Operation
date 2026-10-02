<?php

namespace App\Console\Commands;

use App\Models\ContractPeriod;
use App\Services\CreditService;
use Carbon\Carbon;
use Illuminate\Console\Command;

class AutoDeductMonthlyCredits extends Command
{
    protected $signature   = 'credits:auto-deduct {--month= : YYYY-MM, defaults to current month}';
    protected $description = 'Auto-deduct credits for all active contract periods (runs on 1st of each month)';

    public function handle(CreditService $creditService): int
    {
        $month = $this->option('month') ?? Carbon::now()->format('Y-m');

        $this->info("Auto-deducting credits for period: {$month}");

        $periods = ContractPeriod::where('period_month', $month)
            ->where('status', 'open')
            ->where('auto_deducted', false)
            ->with(['contract.package'])
            ->get();

        if ($periods->isEmpty()) {
            $this->warn("No open periods found for {$month}.");
            return self::SUCCESS;
        }

        $successCount = 0;
        $skipCount    = 0;

        foreach ($periods as $period) {
            $result = $creditService->autoDeductForPeriod($period);

            if ($result['skipped']) {
                $this->line("  SKIP period #{$period->id}: " . $result['reason']);
                $skipCount++;
            } else {
                $count = count($result['deliverables']);
                $this->line("  OK   period #{$period->id}: {$count} deliverables | {$result['total_cost']} credits");
                $successCount++;
            }
        }

        $this->info("Done. Processed: {$successCount} | Skipped: {$skipCount}");
        return self::SUCCESS;
    }
}
