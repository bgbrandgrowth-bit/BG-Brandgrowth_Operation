<?php

namespace App\Console\Commands;

use App\Models\Role;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class NormalizeStaffOrgData extends Command
{
    protected $signature = 'org:normalize-staff {--dry-run : Preview changes without saving}';

    protected $description = 'Normalize staff org data: rerole/rename legacy roles, sync user text labels from FK, and map legacy contract types';

    private array $canonicalRoleNames = [
        'admin' => 'Administrator',
        'super_admin' => 'Super Administrator',
        'manager' => 'Manager',
        'employee' => 'Employee',
        'client' => 'Client',
        'crm_staff' => 'CRM Staff',
        'crm_manager' => 'CRM Manager',
        'production_staff' => 'Production Staff',
        'production_manager' => 'Production Manager',
    ];

    private array $legacyRoleMap = [
        'administrator' => 'admin',
        'system' => 'admin',
    ];

    private array $contractTypeMap = [
        'permanent' => 'staff_fulltime',
        'fixed-term' => 'staff_parttime',
        'internship' => 'intern_probation',
        'freelance' => 'staff_parttime',
        'probation' => 'staff_probation',
    ];

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');

        $this->info($dryRun ? 'DRY RUN: org normalization preview' : 'Running org normalization...');

        DB::beginTransaction();

        try {
            $stats = [
                'roles_renamed' => 0,
                'users_rerole_migrated' => 0,
                'legacy_roles_removed' => 0,
                'users_defaulted_employee_role' => 0,
                'users_department_synced' => 0,
                'users_position_synced' => 0,
                'users_contract_type_mapped' => 0,
            ];

            // 1) Keep canonical role display names consistent by slug
            foreach ($this->canonicalRoleNames as $slug => $name) {
                $role = Role::where('slug', $slug)->first();
                if ($role && $role->name !== $name) {
                    $this->line("Rename role: {$role->slug} => {$name}");
                    if (! $dryRun) {
                        $role->update(['name' => $name]);
                    }
                    $stats['roles_renamed']++;
                }
            }

            // 2) Migrate legacy roles onto canonical roles (rerole users)
            foreach ($this->legacyRoleMap as $legacySlug => $targetSlug) {
                $legacy = Role::where('slug', $legacySlug)->first();
                $target = Role::where('slug', $targetSlug)->first();

                if (! $legacy || ! $target) {
                    continue;
                }

                $userIds = $legacy->users()->pluck('users.id');
                $migrated = $userIds->count();

                if ($migrated > 0) {
                    $this->line("Rerole users: {$legacySlug} -> {$targetSlug} ({$migrated} users)");
                    if (! $dryRun) {
                        foreach ($userIds as $uid) {
                            $user = User::find($uid);
                            if (! $user) continue;
                            $user->roles()->syncWithoutDetaching([$target->id]);
                            $user->roles()->detach($legacy->id);
                        }
                    }
                    $stats['users_rerole_migrated'] += $migrated;
                }

                // Drop legacy role if no users attached
                $remaining = $legacy->users()->count();
                if ($remaining === 0) {
                    $this->line("Remove legacy role: {$legacySlug}");
                    if (! $dryRun) {
                        $legacy->permissions()->detach();
                        $legacy->delete();
                    }
                    $stats['legacy_roles_removed']++;
                }
            }

            // 3) Ensure every non-client user has at least one role
            $employeeRole = Role::where('slug', 'employee')->first();
            if ($employeeRole) {
                $usersWithoutRoles = User::doesntHave('roles')->get();
                foreach ($usersWithoutRoles as $user) {
                    $this->line("Assign default employee role to user #{$user->id} {$user->email}");
                    if (! $dryRun) {
                        $user->roles()->syncWithoutDetaching([$employeeRole->id]);
                    }
                    $stats['users_defaulted_employee_role']++;
                }
            }

            // 4) Normalize denormalized department/position labels from FK values
            $users = User::with(['departmentRelation:id,name', 'positionRelation:id,name'])->get();
            foreach ($users as $user) {
                $patch = [];

                if ($user->department_id && $user->departmentRelation && $user->department !== $user->departmentRelation->name) {
                    $patch['department'] = $user->departmentRelation->name;
                    $stats['users_department_synced']++;
                }

                if ($user->position_id && $user->positionRelation && $user->position !== $user->positionRelation->name) {
                    $patch['position'] = $user->positionRelation->name;
                    $stats['users_position_synced']++;
                }

                // 5) Map legacy users.contract_type values to current staff taxonomy
                if ($user->contract_type && isset($this->contractTypeMap[$user->contract_type])) {
                    $patch['contract_type'] = $this->contractTypeMap[$user->contract_type];
                    $stats['users_contract_type_mapped']++;
                }

                if (! empty($patch)) {
                    $this->line("Normalize user #{$user->id}: " . json_encode($patch));
                    if (! $dryRun) {
                        $user->update($patch);
                    }
                }
            }

            if ($dryRun) {
                DB::rollBack();
                $this->warn('Dry run complete. No changes were written.');
            } else {
                DB::commit();
                $this->info('Normalization complete.');
            }

            $this->table(
                ['Metric', 'Count'],
                collect($stats)->map(fn($count, $metric) => [$metric, $count])->values()->all()
            );

            return Command::SUCCESS;
        } catch (\Throwable $e) {
            DB::rollBack();
            $this->error('Normalization failed: ' . $e->getMessage());
            return Command::FAILURE;
        }
    }
}
