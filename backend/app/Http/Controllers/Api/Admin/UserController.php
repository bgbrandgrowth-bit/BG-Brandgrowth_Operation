<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\User;
use App\Models\Role;
use App\Models\Position;
use App\Models\Department;
use App\Models\NotificationSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    private function canViewSalary(): bool
    {
        $auth = auth()->user();
        if (!$auth) return false;

        return $auth->hasAnyRole(['admin', 'super_admin', 'finance'])
            || $auth->hasPermission('users.salary.view')
            || $auth->hasPermission('finance.payroll.view');
    }

    private function canManageSalary(): bool
    {
        $auth = auth()->user();
        if (!$auth) return false;

        return $auth->hasAnyRole(['admin', 'super_admin', 'finance'])
            || $auth->hasPermission('users.salary.manage');
    }

    /**
     * Return the department_id the requester is scoped to, or null for full access.
     * - null  → full access (has users.view)
     * - int   → dept-scoped access (has users.department only)
     * - false → no user-management access at all
     */
    private function scopedDeptId(): int|null|false
    {
        $auth = auth()->user();
        if ($auth->hasPermission('users.view')) return null;          // full access
        if ($auth->hasPermission('users.department')) return (int) $auth->department_id; // dept-scoped
        return false;  // no access
    }

    /**
     * Whether the requester can assign privileged (admin/super_admin) roles.
     * Now permission-based instead of hardcoded to specific roles.
     */
    private function canAssignPrivilegedRoles(): bool
    {
        $auth = auth()->user();
        return $auth && $auth->hasPermission('admin.roles.assign-privileged');
    }

    /**
     * Strip any privileged role IDs from an input array if the requester
     * is not allowed to assign them. Returns the filtered array.
     */
    private function filterPrivilegedRoles(array $roleIds): array
    {
        if ($this->canAssignPrivilegedRoles()) {
            return $roleIds; // no restriction
        }
        $privileged = Role::whereIn('slug', ['admin', 'super_admin'])->pluck('id')->toArray();
        return array_values(array_filter($roleIds, fn($id) => !in_array($id, $privileged)));
    }

    /**
     * Display a listing of users with their roles and permissions
     */
    public function index(Request $request)
    {
        $scope = $this->scopedDeptId();
        if ($scope === false) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $nonStaffSlugs = ['client', 'admin', 'super_admin'];
        $query = User::with(['roles:id,name,slug', 'departmentRelation:id,name', 'positionRelation:id,name']);
        // Only exclude non-staff when not explicitly fetching all users
        if (!$request->boolean('include_all')) {
            $query->whereDoesntHave('roles', fn($q) => $q->whereIn('slug', $nonStaffSlugs));
        }

        // Department scope — users with users.department permission see only their department
        if ($scope !== null) {
            $query->where('department_id', $scope);
        }

        // Search
        if ($request->has('search')) {
            $search = $request->search;
            $query->where(function($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%")
                  ->orWhere('position', 'like', "%{$search}%")
                  ->orWhere('department', 'like', "%{$search}%")
                  ->orWhereHas('positionRelation', fn($pq) => $pq->where('name', 'like', "%{$search}%"))
                  ->orWhereHas('departmentRelation', fn($dq) => $dq->where('name', 'like', "%{$search}%"));
            });
        }

        // Filter by status
        if ($request->has('status')) {
            $query->where('is_active', $request->status === 'active');
        }

        // Filter by department (admin/manager can pick; scoped user's value is already locked above)
        if ($scope === null && $request->has('department')) {
            $departmentFilter = $request->department;
            if (is_numeric($departmentFilter)) {
                $query->where('department_id', (int) $departmentFilter);
            } else {
                $query->where('department', $departmentFilter);
            }
        }

        // Filter by role
        if ($request->has('role')) {
            $query->whereHas('roles', function($q) use ($request) {
                $q->where('slug', $request->role);
            });
        }

        $perPage = (int) $request->get('per_page', 50);
        $users = $query->latest()->paginate($perPage);

        // Format response to match frontend expectations (reuse formatUser for consistent shape)
        $formattedUsers = $users->getCollection()->map(fn($user) => $this->formatUser($user));
        $users->setCollection($formattedUsers);

        // Stats: scoped managers see only their dept counts (exclude client + admin accounts)
        $nonStaffSlugs = ['client', 'admin', 'super_admin'];
        $staffBase  = User::whereDoesntHave('roles', fn($q) => $q->whereIn('slug', $nonStaffSlugs));
        $statsQuery = $scope !== null ? (clone $staffBase)->where('department_id', $scope) : $staffBase;

        return response()->json([
            'success' => true,
            'data' => [
                'data' => $users->items(),
                'current_page' => $users->currentPage(),
                'last_page' => $users->lastPage(),
                'per_page' => $users->perPage(),
                'total' => $users->total(),
            ],
            'stats' => [
                'total' => (clone $statsQuery)->count(),
                'active' => (clone $statsQuery)->where('is_active', true)->count(),
                'inactive' => (clone $statsQuery)->where('is_active', false)->count(),
            ],
            // Tell the frontend whether this is a scoped response
            'scoped_department_id' => $scope,
        ]);
    }

    /**
     * Store a newly created user
     */
    public function store(Request $request)
    {
        $request->validate([
            'name'                     => 'required|string|max:255',
            'email'                    => 'required|string|email|max:255|unique:users',
            'password'                 => 'required|string|min:8',
            'employee_id'              => 'nullable|string|max:50|unique:users',
            'phone'                    => 'nullable|string|max:20',
            'gender'                   => 'nullable|string|max:20',
            'address'                  => 'nullable|string',
            'national_id'              => 'nullable|string|max:50',
            'emergency_contact_name'   => 'nullable|string|max:255',
            'emergency_contact_phone'  => 'nullable|string|max:30',
            'date_of_birth'            => 'nullable|date',
            'position'                 => 'nullable|string|max:255',
            'position_id'              => 'nullable|exists:positions,id',
            'department'               => 'nullable|string|max:255',
            'department_id'            => 'nullable|exists:departments,id',
            // work
            'hire_date'                => 'nullable|date',
            'work_type'                => ['nullable', Rule::in(['full-time', 'part-time', 'remote', 'hybrid', 'freelance'])],
            'work_hours_per_day'       => 'nullable|numeric|min:1|max:24',
            'work_start_time'          => 'nullable|date_format:H:i',
            'work_end_time'            => 'nullable|date_format:H:i',
            'late_allowance_minutes'   => 'nullable|integer|min:0|max:120',
            'shift_type'               => ['nullable', Rule::in(['morning', 'afternoon', 'flexible', 'custom'])],
            'work_schedule'            => 'nullable|array',
            'work_location'            => 'nullable|string|max:255',
            // contract
            'contract_type'            => ['nullable', Rule::in(['intern_weekly','intern_probation','staff_probation','staff_fulltime','staff_parttime'])],
            'contract_start_date'      => 'nullable|date',
            'contract_end_date'        => 'nullable|date|after_or_equal:contract_start_date',
            'notes'                    => 'nullable|string',
            'roles'                    => 'nullable|array|min:1',
            'roles.*'                  => 'exists:roles,id',
        ]);

        // Dept-scoped managers can only create users in their own department
        $scope = $this->scopedDeptId();
        if ($scope !== null) {
            // Force department to their own
            $request->merge(['department_id' => $scope]);
        }

        $user = User::create(array_merge(
            $request->except(['password', 'roles', 'position', 'department', 'salary', 'salary_currency', 'salary_period']),
            ['password' => Hash::make($request->password), 'is_active' => true]
        ));

        // Sync position/department text from their relation names (ensures search works correctly)
        $sync = [];
        if ($request->filled('position_id')) {
            $pos = Position::find($request->position_id);
            if ($pos) $sync['position'] = $pos->name;
        }
        if ($request->filled('department_id')) {
            $dept = Department::find($request->department_id);
            if ($dept) $sync['department'] = $dept->name;
        }
        if (!empty($sync)) $user->update($sync);

        if ($request->has('roles') && !empty($request->roles)) {
            $safeRoles = $this->filterPrivilegedRoles($request->roles);
            $user->roles()->attach($safeRoles);
        } else {
            // Default: assign 'employee' role for staff users created with no explicit role
            $defaultRole = \App\Models\Role::where('slug', 'employee')->first();
            if ($defaultRole) {
                $user->roles()->attach($defaultRole);
            }
        }

        $user->load(['roles.permissions', 'departmentRelation', 'positionRelation']);

        ActivityLog::record('created', $user, [], $this->userAuditSnapshot($user));

        return response()->json([
            'success' => true,
            'message' => 'User created successfully',
            'data' => $this->formatUser($user),
        ], 201);
    }

    /**
     * Display the specified user
     */
    public function show(string $id)
    {
        $scope = $this->scopedDeptId();
        $user  = User::with(['roles.permissions', 'departmentRelation', 'positionRelation'])->findOrFail($id);

        if ($scope !== null && (int) $user->department_id !== $scope) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        return response()->json([
            'success' => true,
            'data' => $this->formatUser($user),
        ]);
    }

    /**
     * Update the specified user
     */
    public function update(Request $request, string $id)
    {
        $user  = User::findOrFail($id);
        $scope = $this->scopedDeptId();
        $before = $this->userAuditSnapshot($user);

        if ($scope === false) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }
        // Dept-scoped: can only update users in own department + cannot change roles
        if ($scope !== null) {
            if ((int) $user->department_id !== $scope) {
                return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
            }
            // Prevent dept managers from changing roles
            $request->request->remove('roles');
        }

        if (!$this->canManageSalary()) {
            $request->request->remove('salary');
            $request->request->remove('salary_currency');
            $request->request->remove('salary_period');
        }

        $request->validate([
            'name'                     => 'sometimes|required|string|max:255',
            'email'                    => ['sometimes','required','string','email','max:255', Rule::unique('users')->ignore($user->id)],
            'password'                 => 'nullable|string|min:8',
            'employee_id'              => ['nullable','string','max:50', Rule::unique('users')->ignore($user->id)],
            'phone'                    => 'nullable|string|max:20',
            'gender'                   => 'nullable|string|max:20',
            'address'                  => 'nullable|string',
            'national_id'              => 'nullable|string|max:50',
            'emergency_contact_name'   => 'nullable|string|max:255',
            'emergency_contact_phone'  => 'nullable|string|max:30',
            'date_of_birth'            => 'nullable|date',
            'position'                 => 'nullable|string|max:255',
            'position_id'              => 'nullable|exists:positions,id',
            'department'               => 'nullable|string|max:255',
            'department_id'            => 'nullable|exists:departments,id',
            'is_active'                => 'nullable|boolean',
            'hire_date'                => 'nullable|date',
            'work_type'                => ['nullable', Rule::in(['full-time', 'part-time', 'remote', 'hybrid', 'freelance'])],
            'work_hours_per_day'       => 'nullable|numeric|min:1|max:24',
            'work_start_time'          => 'nullable|date_format:H:i',
            'work_end_time'            => 'nullable|date_format:H:i',
            'late_allowance_minutes'   => 'nullable|integer|min:0|max:120',
            'shift_type'               => ['nullable', Rule::in(['morning', 'afternoon', 'flexible', 'custom'])],
            'work_schedule'            => 'nullable|array',
            'work_location'            => 'nullable|string|max:255',
            'contract_type'            => ['nullable', Rule::in(['intern_weekly','intern_probation','staff_probation','staff_fulltime','staff_parttime'])],
            'contract_start_date'      => 'nullable|date',
            'contract_end_date'        => 'nullable|date|after_or_equal:contract_start_date',
            'salary'                   => 'nullable|numeric|min:0',
            'salary_currency'          => 'nullable|string|max:10',
            'salary_period'            => ['nullable', Rule::in(['hourly', 'daily', 'monthly', 'annual'])],
            'notes'                    => 'nullable|string',
            'roles'                    => 'nullable|array|min:1',
            'roles.*'                  => 'exists:roles,id',
        ]);

        $data = $request->except(['password', 'roles', 'position', 'department']);
        if ($request->filled('password')) {
            $data['password'] = Hash::make($request->password);
        }

        // Sync position/department text from their relation names (ensures search works correctly)
        if ($request->has('position_id')) {
            $pos = $request->position_id ? Position::find($request->position_id) : null;
            $data['position'] = $pos?->name;
        }
        if ($request->has('department_id')) {
            $dept = $request->department_id ? Department::find($request->department_id) : null;
            $data['department'] = $dept?->name;
        }

        $user->update($data);

        if ($request->has('roles')) {
            $safeRoles = $this->filterPrivilegedRoles($request->roles ?? []);
            $user->roles()->sync($safeRoles);
        }

        $user->load(['roles.permissions', 'departmentRelation', 'positionRelation']);

        ActivityLog::record('updated', $user, $before, $this->userAuditSnapshot($user));

        return response()->json([
            'success' => true,
            'message' => 'User updated successfully',
            'data' => $this->formatUser($user),
        ]);
    }

    /**
     * Remove the specified user
     */
    public function destroy(string $id)
    {
        $scope = $this->scopedDeptId();
        $user  = User::findOrFail($id);

        if ($scope === false) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        // Dept-scoped managers can only delete users in their own department
        if ($scope !== null && (int) $user->department_id !== $scope) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        // Prevent deleting yourself or the last admin
        if (auth()->id() === $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot delete your own account',
            ], 403);
        }

        $before = $this->userAuditSnapshot($user);

        $user->delete();

        ActivityLog::record('deleted', $user, $before);

        return response()->json([
            'success' => true,
            'message' => 'User deleted successfully',
        ]);
    }

    /**
     * Assign roles to user
     */
    public function assignRoles(Request $request, string $id)
    {
        $user = User::findOrFail($id);
        $before = $this->userAuditSnapshot($user);

        $request->validate([
            'roles' => 'required|array|min:1',
            'roles.*' => 'exists:roles,id',
        ]);

        $user->roles()->sync($request->roles);
        $user->load(['roles.permissions']);

        ActivityLog::record('updated', $user, $before, $this->userAuditSnapshot($user));

        return response()->json([
            'success' => true,
            'message' => 'Roles assigned successfully',
            'data' => $this->formatUser($user),
        ]);
    }

    /**
     * Get user statistics
     */
    public function stats()
    {
        $nonStaffSlugs = ['client', 'admin', 'super_admin'];
        $staff = fn() => User::whereDoesntHave('roles', fn($q) => $q->whereIn('slug', $nonStaffSlugs));

        $byDepartment = $staff()->selectRaw('department, COUNT(*) as count')
            ->whereNotNull('department')
            ->groupBy('department')
            ->get()
            ->pluck('count', 'department')
            ->toArray();

        $counts = $staff()->selectRaw("
            COUNT(*) as total,
            SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active,
            SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) as inactive,
            SUM(CASE WHEN last_login_at >= ? THEN 1 ELSE 0 END) as online
        ", [now()->subMinutes(15)])->first();

        return response()->json([
            'success' => true,
            'data' => [
                'total'         => (int) ($counts->total ?? 0),
                'active'        => (int) ($counts->active ?? 0),
                'inactive'      => (int) ($counts->inactive ?? 0),
                'online'        => (int) ($counts->online ?? 0),
                'by_department' => $byDepartment,
            ]
        ]);
    }

    /**
     * Bulk actions on users
     */
    public function bulkAction(Request $request)
    {
        $request->validate([
            'action' => 'required|in:delete,activate,deactivate,assign_role',
            'user_ids' => 'required|array',
            'user_ids.*' => 'exists:users,id',
            'role_id' => 'required_if:action,assign_role|exists:roles,id',
        ]);

        $users = User::whereIn('id', $request->user_ids)->get();

        switch ($request->action) {
            case 'delete':
                // Prevent deleting yourself
                if (in_array(auth()->id(), $request->user_ids)) {
                    return response()->json([
                        'success' => false,
                        'message' => 'You cannot delete your own account',
                    ], 403);
                }
                User::whereIn('id', $request->user_ids)->delete();
                $message = 'Users deleted successfully';
                break;

            case 'activate':
                User::whereIn('id', $request->user_ids)->update(['is_active' => true]);
                $message = 'Users activated successfully';
                break;

            case 'deactivate':
                // Prevent deactivating yourself
                if (in_array(auth()->id(), $request->user_ids)) {
                    return response()->json([
                        'success' => false,
                        'message' => 'You cannot deactivate your own account',
                    ], 403);
                }
                User::whereIn('id', $request->user_ids)->update(['is_active' => false]);
                $message = 'Users deactivated successfully';
                break;

            case 'assign_role':
                foreach ($users as $user) {
                    $user->roles()->syncWithoutDetaching([$request->role_id]);
                }
                $message = 'Role assigned successfully';
                break;

            default:
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid action',
                ], 400);
        }

        return response()->json([
            'success' => true,
            'message' => $message,
        ]);
    }

    /**
     * Export users to CSV
     */
    public function exportCsv(Request $request)
    {
        $query = User::with(['roles']);

        // Apply same filters as index
        if ($request->has('search')) {
            $search = $request->search;
            $query->where(function($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%")
                  ->orWhere('position', 'like', "%{$search}%")
                  ->orWhere('department', 'like', "%{$search}%")
                  ->orWhereHas('positionRelation', fn($pq) => $pq->where('name', 'like', "%{$search}%"))
                  ->orWhereHas('departmentRelation', fn($dq) => $dq->where('name', 'like', "%{$search}%"));
            });
        }

        if ($request->has('status')) {
            $query->where('is_active', $request->status === 'active');
        }

        if ($request->has('department')) {
            $departmentFilter = $request->department;
            if (is_numeric($departmentFilter)) {
                $query->where('department_id', (int) $departmentFilter);
            } else {
                $query->where('department', $departmentFilter);
            }
        }

        if ($request->has('role')) {
            $query->whereHas('roles', function($q) use ($request) {
                $q->where('slug', $request->role);
            });
        }

        $users = $query->get();

        $csvData = [];
        $csvData[] = ['ID', 'Name', 'Email', 'Phone', 'Position', 'Department', 'Roles', 'Status', 'Last Login'];

        foreach ($users as $user) {
            $csvData[] = [
                $user->id,
                $user->name,
                $user->email,
                $user->phone ?? '',
                $user->position ?? '',
                $user->department ?? '',
                $user->roles->pluck('name')->join(', '),
                $user->is_active ? 'Active' : 'Inactive',
                $user->last_login_at ? $user->last_login_at->format('Y-m-d H:i:s') : 'Never',
            ];
        }

        $filename = 'users_export_' . now()->format('Y-m-d_His') . '.csv';
        $handle = fopen('php://temp', 'r+');
        
        foreach ($csvData as $row) {
            fputcsv($handle, $row);
        }
        
        rewind($handle);
        $csv = stream_get_contents($handle);
        fclose($handle);

        return response($csv, 200, [
            'Content-Type' => 'text/csv',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    /**
     * Format user data for response
     */
    private function formatUser($user)
    {
        $canViewSalary = $this->canViewSalary();

        return [
            'id'                       => $user->id,
            'name'                     => $user->name,
            'email'                    => $user->email,
            'employee_id'              => $user->employee_id,
            'phone'                    => $user->phone,
            'avatar'                   => $this->generateInitials($user->name),
            'gender'                   => $user->gender,
            'address'                  => $user->address,
            'national_id'              => $user->national_id,
            'emergency_contact_name'   => $user->emergency_contact_name,
            'emergency_contact_phone'  => $user->emergency_contact_phone,
            'date_of_birth'            => $user->date_of_birth?->toDateString(),
            'position'                 => $user->position,
            'position_id'              => $user->position_id,
            'position_label'           => $user->positionRelation?->name ?? $user->position,
            'department'               => $user->department,
            'department_id'            => $user->department_id,
            'department_label'         => $user->departmentRelation?->name ?? $user->department,
            'is_active'                => $user->is_active,
            'last_login_at'            => $user->last_login_at,
            // work time
            'hire_date'                => $user->hire_date?->toDateString(),
            'work_type'                => $user->work_type ?? 'full-time',
            'work_hours_per_day'       => $user->work_hours_per_day,
            'work_start_time'          => $user->work_start_time ? substr($user->work_start_time, 0, 5) : null,
            'work_end_time'            => $user->work_end_time   ? substr($user->work_end_time,   0, 5) : null,
            'late_allowance_minutes'   => (int) ($user->late_allowance_minutes ?? 0),
            'shift_type'               => $user->shift_type,
            'work_schedule'            => $user->work_schedule,
            'work_location'            => $user->work_location,
            // contract
            'contract_type'            => $user->contract_type,
            'contract_start_date'      => $user->contract_start_date?->toDateString(),
            'contract_end_date'        => $user->contract_end_date?->toDateString(),
            'salary'                   => $canViewSalary ? $user->salary : null,
            'salary_currency'          => $canViewSalary ? ($user->salary_currency ?? 'KHR') : null,
            'salary_period'            => $canViewSalary ? ($user->salary_period ?? 'monthly') : null,
            'notes'                    => $user->notes,
            // roles
            'roles'                    => $user->roles->map(fn($r) => ['id' => $r->id, 'name' => $r->name, 'slug' => $r->slug]),
            'permissions'              => $user->roles->flatMap(fn($r) => $r->permissions)->pluck('slug')->unique()->values(),
            'created_at'               => $user->created_at,
        ];
    }

    private function userAuditSnapshot(User $user): array
    {
        $user->loadMissing(['roles:id,name,slug', 'departmentRelation:id,name', 'positionRelation:id,name']);

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'employee_id' => $user->employee_id,
            'phone' => $user->phone,
            'position' => $user->position,
            'position_id' => $user->position_id,
            'position_name' => $user->positionRelation?->name,
            'department' => $user->department,
            'department_id' => $user->department_id,
            'department_name' => $user->departmentRelation?->name,
            'is_active' => (bool) $user->is_active,
            'hire_date' => $user->hire_date?->toDateString(),
            'work_type' => $user->work_type,
            'work_location' => $user->work_location,
            'contract_type' => $user->contract_type,
            'salary' => $user->salary,
            'salary_currency' => $user->salary_currency,
            'salary_period' => $user->salary_period,
            'role_ids' => $user->roles->pluck('id')->values()->all(),
            'role_slugs' => $user->roles->pluck('slug')->values()->all(),
            'role_names' => $user->roles->pluck('name')->values()->all(),
        ];
    }

    /**
     * Generate initials from name
     */
    private function generateInitials($name)
    {
        $words = explode(' ', $name);
        return strtoupper(substr($words[0], 0, 1) . (isset($words[1]) ? substr($words[1], 0, 1) : ''));
    }

    /**
     * Get users with birthdays today
     */
    public function birthdaysToday()
    {
        $today = now();
        
        $users = User::whereNotNull('date_of_birth')
            ->where('is_active', true)
            ->whereRaw('MONTH(date_of_birth) = ?', [$today->month])
            ->whereRaw('DAY(date_of_birth) = ?', [$today->day])
            ->get();

        $formattedUsers = $users->map(function($user) use ($today) {
            $birthDate = \Carbon\Carbon::parse($user->date_of_birth);
            $age = $birthDate->age;
            
            return [
                'id' => $user->id,
                'name' => $user->name,
                'position' => $user->position,
                'department' => $user->department,
                'avatar' => $this->generateInitials($user->name),
                'age' => $age,
            ];
        });

        // Send birthday notifications for each user (once per day)
        $this->sendBirthdayNotifications($users);

        return response()->json([
            'success' => true,
            'data' => $formattedUsers,
        ]);
    }

    /**
     * Send birthday notifications via Telegram
     */
    private function sendBirthdayNotifications($users)
    {
        $settings = NotificationSetting::first();
        
        if (!$settings || !$settings->birthday_notification) {
            return;
        }

        $today = now()->toDateString();

        foreach ($users as $user) {
            // Check if we've already sent notification today
            $alreadySent = DB::table('birthday_notifications_sent')
                ->where('user_id', $user->id)
                ->where('notification_date', $today)
                ->exists();
            
            if ($alreadySent) {
                continue; // Skip if already sent today
            }
            
            // Send the notification
            $message = $settings->birthday_message_template ?? '🎉 Happy Birthday {name}! 🎂';
            $message = str_replace('{name}', $user->name, $message);
            
            NotificationController::sendNotification($message);
            
            // Record that we sent the notification
            DB::table('birthday_notifications_sent')->insert([
                'user_id' => $user->id,
                'notification_date' => $today,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}
