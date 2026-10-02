<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\ActivityLog;
use App\Models\Approval;
use App\Models\CrmClient;
use App\Models\CrmInvoice;
use App\Models\Project;
use App\Models\Task;

class PurgeDeletedRecords extends Command
{
    protected $signature   = 'app:purge-deleted';
    protected $description = 'Permanently purge soft-deleted records older than 30 days';

    public function handle(): int
    {
        $models = [
            'Project'  => Project::class,
            'Task'     => Task::class,
            'Approval' => Approval::class,
            'Invoice'  => CrmInvoice::class,
            'Client'   => CrmClient::class,
        ];

        $cutoff = now()->subDays(30);
        $total  = 0;

        foreach ($models as $label => $modelClass) {
            $items = $modelClass::onlyTrashed()
                ->where('deleted_at', '<', $cutoff)
                ->get();

            foreach ($items as $item) {
                ActivityLog::record(
                    'permanently_deleted',
                    $item,
                    $item->toArray(),
                    [],
                    'system'
                );
                $item->forceDelete();
            }

            $count = $items->count();
            $total += $count;
            $this->line("  {$label}: purged {$count} record(s)");
        }

        $this->info("Done. Total purged: {$total}");
        return self::SUCCESS;
    }
}
