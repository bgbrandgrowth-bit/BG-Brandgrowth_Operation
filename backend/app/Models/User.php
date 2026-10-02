<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasFactory, Notifiable, HasApiTokens;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'employee_id',
        'phone',
        'avatar',
        'gender',
        'address',
        'national_id',
        'emergency_contact_name',
        'emergency_contact_phone',
        'position',
        'position_id',
        'department',
        'department_id',
        'date_of_birth',
        'hire_date',
        'work_type',
        'work_hours_per_day',
        'work_start_time',
        'work_end_time',
        'late_allowance_minutes',
        'shift_type',
        'work_schedule',
        'work_location',
        'contract_type',
        'contract_start_date',
        'contract_end_date',
        'salary',
        'salary_currency',
        'salary_period',
        'notes',
        'is_active',
        'last_login_at',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'date_of_birth' => 'date',
            'hire_date' => 'date',
            'contract_start_date' => 'date',
            'contract_end_date' => 'date',
            'work_hours_per_day' => 'decimal:1',
            'work_schedule'      => 'array',
            'salary'             => 'decimal:2',
            'is_active' => 'boolean',
            'password' => 'hashed',
        ];
    }

    /**
     * Get the department that the user belongs to
     */
    public function departmentRelation()
    {
        return $this->belongsTo(Department::class, 'department_id');
    }

    public function department()
    {
        return $this->departmentRelation();
    }

    /**
     * Get the position that the user belongs to
     */
    public function positionRelation()
    {
        return $this->belongsTo(Position::class, 'position_id');
    }

    /**
     * Get roles assigned to user
     */
    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class, 'role_user')
            ->withTimestamps();
    }

    /**
     * Get attendance records for user
     */
    public function attendanceRecords()
    {
        return $this->hasMany(AttendanceRecord::class);
    }

    /**
     * Get leave requests for user
     */
    public function leaveRequests()
    {
        return $this->hasMany(LeaveRequest::class);
    }

    /**
     * All contracts for this user
     */
    public function contracts()
    {
        return $this->hasMany(Contract::class);
    }

    /**
     * Most recent active contract
     */
    public function activeContract()
    {
        return $this->hasOne(Contract::class)->where('status', 'active')->latestOfMany('start_date');
    }

    /**
     * Production tasks assigned to this user
     */
    public function prodTasks()
    {
        return $this->hasMany(\App\Models\ProdTask::class, 'assignee_id');
    }

    /**
     * CRM leads assigned to this user
     */
    public function assignedLeads()
    {
        return $this->hasMany(\App\Models\CrmLead::class, 'assigned_to');
    }

    /**
     * Sales commissions for this user
     */
    public function commissions()
    {
        return $this->hasMany(\App\Models\CrmCommission::class, 'user_id');
    }

    /**
     * Client portal access records (multi-user portal)
     */
    public function clientPortalAccess()
    {
        return $this->hasMany(\App\Models\ClientPortalUser::class, 'user_id');
    }

    /**
     * Per-user AI provider setting (bring your own API key).
     */
    public function aiProviderSetting()
    {
        return $this->hasOne(\App\Models\UserAiProviderSetting::class, 'user_id');
    }

    /**
     * Check if user has a specific role
     */
    public function hasRole(string $role): bool
    {
        $normalized = strtolower(trim($role));
        if ($normalized === '') {
            return false;
        }

        if ($normalized === 'manager') {
            return $this->roles()
                ->where(function ($q) {
                    $q->where('slug', 'manager')
                      ->orWhere('slug', 'like', '%_manager');
                })
                ->exists();
        }

        return $this->roles()->where('slug', $normalized)->exists();
    }

    /**
     * Check if user has any of the given roles
     */
    public function hasAnyRole(array $roles): bool
    {
        $normalized = array_values(array_unique(array_filter(array_map(
            static fn ($role) => strtolower(trim((string) $role)),
            $roles
        ))));

        if (empty($normalized)) {
            return false;
        }

        $query = $this->roles()->whereIn('slug', $normalized);

        // Manager-level alias support:
        // when code checks for "manager", allow domain manager roles such as
        // "production_manager" and "crm_manager".
        if (in_array('manager', $normalized, true)) {
            $query->orWhere('slug', 'like', '%_manager');
        }

        return $query->exists();
    }

    /**
     * Check if user has all given roles
     */
    public function hasAllRoles(array $roles): bool
    {
        return $this->roles()->whereIn('slug', $roles)->count() === count($roles);
    }

    /**
     * Check if user has a specific permission
     */
    public function hasPermission(string $permission): bool
    {
        if ($this->hasAnyRole(['admin', 'super_admin'])) {
            return true;
        }

        return $this->roles()
            ->whereHas('permissions', function ($query) use ($permission) {
                $query->where('slug', $permission);
            })->exists();
    }

    /**
     * Assign role to user
     */
    public function assignRole(Role $role): void
    {
        $this->roles()->syncWithoutDetaching([$role->id]);
    }

    /**
     * Remove role from user
     */
    public function removeRole(Role $role): void
    {
        $this->roles()->detach($role->id);
    }

    /**
     * Get all permissions through roles
     */
    public function getAllPermissions()
    {
        return Permission::whereHas('roles', function ($query) {
            $query->whereIn('roles.id', $this->roles()->pluck('roles.id'));
        })->get();
    }

    /**
     * Check if user is admin
     */
    public function isAdmin(): bool
    {
        return $this->hasAnyRole(['admin', 'administrator', 'super_admin']);
    }

    /**
     * Check if user is manager
     */
    public function isManager(): bool
    {
        return $this->hasAnyRole(['manager', 'production_manager', 'crm_manager']);
    }
}
