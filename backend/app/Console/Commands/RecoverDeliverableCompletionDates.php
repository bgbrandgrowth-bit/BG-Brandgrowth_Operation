<?php

namespace App\Console\Commands;

use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

class RecoverDeliverableCompletionDates extends Command
{
    protected $signature = 'deliverables:recover-completion-dates {--dry-run : Preview recovered dates without updating records}';

    protected $description = 'Recover deliverable completion dates from logged Telegram Done notifications.';

    public function handle(): int
    {
        $logPath = storage_path('logs/laravel.log');
        if (! File::exists($logPath)) {
            $this->error('Laravel log file was not found.');
            return self::FAILURE;
        }

        $completionDates = [];
        $pattern = '/^\[(?<timestamp>\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\].*ProdDeliverableObserver notification sent .*"deliverable_id":(?<id>\d+).*"to_status":"(?:done|completed)"/m';
        preg_match_all($pattern, File::get($logPath), $matches, PREG_SET_ORDER);

        foreach ($matches as $match) {
            $completionDates[(int) $match['id']] = Carbon::createFromFormat('Y-m-d H:i:s', $match['timestamp']);
        }

        if (empty($completionDates)) {
            $this->warn('No logged Done notifications were found.');
            return self::SUCCESS;
        }

        $currentDoneIds = DB::table('prod_deliverables')
            ->whereIn('status', ['done', 'completed'])
            ->whereIn('id', array_keys($completionDates))
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $recovered = 0;
        foreach ($currentDoneIds as $deliverableId) {
            $completedAt = $completionDates[$deliverableId];
            if ($this->option('dry-run')) {
                $this->line("#{$deliverableId}: {$completedAt->toDateTimeString()}");
                $recovered++;
                continue;
            }

            DB::table('prod_deliverables')
                ->where('id', $deliverableId)
                ->update(['completed_at' => $completedAt]);
            $recovered++;
        }

        $this->info("Recovered {$recovered} completion date(s) from Telegram notification logs.");
        return self::SUCCESS;
    }
}