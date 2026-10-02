<?php

namespace App\Console\Commands;

use App\Models\ActivityLog;
use App\Models\Approval;
use App\Models\CrmClient;
use App\Models\CrmContract;
use App\Models\CrmLead;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Model;

class SeedAuditSampleData extends Command
{
    protected $signature = 'audit:seed-sample {--count=24 : Number of sample audit rows to create} {--fresh : Delete existing audit rows first}';

    protected $description = 'Generate sample audit log rows from database records so the audit page has live test data';

    public function handle(): int
    {
        $count = max(1, (int) $this->option('count'));

        if ($this->option('fresh')) {
            ActivityLog::query()->delete();
            $this->line('Existing activity logs deleted.');
        }

        $users = User::query()->select(['id', 'name'])->get();
        $models = $this->candidateModels();

        if ($users->isEmpty()) {
            $this->error('No users found. Create at least one user before seeding audit data.');
            return self::FAILURE;
        }

        if ($models->isEmpty()) {
            $this->warn('No project/task/approval/CRM records found. Creating generic audit rows linked to existing users.');
        }

        $actions = ['created', 'updated', 'approved', 'rejected', 'deleted', 'restored'];
        $sources = ['staff_dashboard', 'client_portal', 'system'];

        for ($index = 0; $index < $count; $index++) {
            $user = $users[$index % $users->count()];
            $model = $models->isNotEmpty() ? $models[$index % $models->count()] : null;
            $action = $actions[$index % count($actions)];
            $source = $sources[$index % count($sources)];
            $snapshot = $model ? $this->snapshotFor($model) : $this->genericSnapshot($index + 1);
            [$before, $after] = $this->payloadForAction($action, $snapshot, $index + 1);
            $timestamp = now()->subMinutes(($count - $index) * 17);

            ActivityLog::create([
                'user_id' => $source === 'system' ? null : $user->id,
                'user_name' => $source === 'system' ? 'System' : $user->name,
                'user_role' => $source === 'client_portal' ? 'client' : 'admin',
                'action' => $action,
                'model_type' => $model ? class_basename($model) : 'AuditSeed',
                'model_id' => $model?->getKey() ?? (1000 + $index + 1),
                'model_label' => $model ? $this->labelFor($model) : 'Sample Audit Record ' . ($index + 1),
                'before' => $before ?: null,
                'after' => $after ?: null,
                'source' => $source,
                'ip_address' => $source === 'client_portal' ? '203.0.113.' . (($index % 50) + 10) : '10.0.0.' . (($index % 50) + 10),
                'created_at' => $timestamp,
                'updated_at' => $timestamp,
            ]);
        }

        $this->info("Created {$count} audit log row(s).");

        return self::SUCCESS;
    }

    private function candidateModels()
    {
        return collect()
            ->concat(Project::query()->latest()->take(6)->get())
            ->concat(Task::query()->latest()->take(8)->get())
            ->concat(Approval::query()->latest()->take(6)->get())
            ->concat(CrmClient::query()->latest()->take(6)->get())
            ->concat(CrmContract::query()->latest()->take(6)->get())
            ->concat(CrmLead::query()->latest()->take(6)->get())
            ->values();
    }

    private function snapshotFor(Model $model): array
    {
        return collect($model->toArray())
            ->except(['created_at', 'updated_at', 'deleted_at', 'password', 'remember_token'])
            ->take(10)
            ->all();
    }

    private function genericSnapshot(int $index): array
    {
        return [
            'status' => 'draft',
            'title' => 'Sample Audit Seed ' . $index,
            'reference' => 'AUD-' . str_pad((string) $index, 4, '0', STR_PAD_LEFT),
            'priority' => ['low', 'medium', 'high'][$index % 3],
        ];
    }

    private function payloadForAction(string $action, array $snapshot, int $index): array
    {
        $mutated = $snapshot;
        $mutated['audit_seed_version'] = $index;

        if (array_key_exists('status', $mutated)) {
            $mutated['status'] = match ($action) {
                'approved' => 'approved',
                'rejected' => 'rejected',
                'restored' => 'active',
                'deleted' => 'deleted',
                default => $mutated['status'],
            };
        }

        return match ($action) {
            'created' => [[], $mutated],
            'deleted' => [$snapshot, []],
            'restored' => [array_merge($snapshot, ['status' => 'archived']), $mutated],
            default => [$snapshot, $mutated],
        };
    }

    private function labelFor(Model $model): string
    {
        return $model->name
            ?? $model->title
            ?? $model->company_name
            ?? $model->company
            ?? $model->invoice_number
            ?? ('#' . $model->getKey());
    }
}