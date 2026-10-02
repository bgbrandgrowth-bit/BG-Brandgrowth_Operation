<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Contract;
use App\Models\Department;
use App\Models\Position;
use App\Models\Role;
use App\Models\Service;
use App\Models\ServicePackage;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        if ($request->boolean('refresh')) {
            Cache::store('file')->forget('admin_dashboard_data');
            Cache::forget('admin_dashboard_data');
        }

        $data = Cache::store('file')->remember('admin_dashboard_data', 120, function () {
            $now   = Carbon::now();
            $today = $now->toDateString();

            // ── Staff-only base scope (excludes client + admin/super_admin accounts) ─
            $nonStaffSlugs = ['client', 'admin', 'super_admin'];
            $staff = fn() => User::whereDoesntHave('roles', fn($q) => $q->whereIn('slug', $nonStaffSlugs));

            // ── Consolidated Headcount KPIs in optimized single query ────────────────
            $headcountStats = DB::table('users')
                ->selectRaw("
                    COUNT(*) as total_users,
                    SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as total_active,
                    SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) as total_inactive,
                    SUM(CASE WHEN last_login_at >= ? THEN 1 ELSE 0 END) as total_online,
                    SUM(CASE WHEN YEAR(hire_date) = ? AND MONTH(hire_date) = ? THEN 1 ELSE 0 END) as new_this_month
                ", [$now->copy()->subMinutes(15), $now->year, $now->month])
                ->first();

            $totalStaff = $staff()->count();
            $activeStaff = $staff()->where('is_active', true)->count();
            $inactiveStaff = $staff()->where('is_active', false)->count();

            // ── System Component Counts ──────────────────────────────────────────
            $systemCounts = [
                'total_users'      => (int) ($headcountStats->total_users ?? 0),
                'staff_count'      => $totalStaff,
                'departments'      => Department::where('is_active', true)->count(),
                'positions'        => Position::where('is_active', true)->count(),
                'roles'            => Role::where('is_active', true)->count(),
                'services'         => Service::where('is_active', true)->count(),
                'service_packages' => ServicePackage::where('is_active', true)->count(),
            ];

            // ── Headcount by Department ───────────────────────────────────────────
            $byDepartment = $staff()->where('is_active', true)
                ->whereNotNull('department')
                ->select('department', DB::raw('COUNT(*) as count'))
                ->groupBy('department')
                ->orderByDesc('count')
                ->limit(10)
                ->get()
                ->map(fn($r) => ['name' => $r->department, 'count' => (int) $r->count])
                ->values();

            // ── Headcount by Position (top 8) ─────────────────────────────────────
            $byPosition = $staff()->where('is_active', true)
                ->whereNotNull('position')
                ->select('position', DB::raw('COUNT(*) as count'))
                ->groupBy('position')
                ->orderByDesc('count')
                ->limit(8)
                ->get()
                ->map(fn($r) => ['name' => $r->position, 'count' => (int) $r->count])
                ->values();

            // ── Contract KPIs ─────────────────────────────────────────────────────
            $contractStats = [
                'total'         => Contract::whereNull('deleted_at')->count(),
                'active'        => Contract::where('status', 'active')->whereNull('deleted_at')->count(),
                'expiring_soon' => Contract::where('status', 'active')
                    ->whereNotNull('end_date')
                    ->whereRaw('end_date <= DATE_ADD(CURDATE(), INTERVAL notice_days DAY)')
                    ->where('end_date', '>=', $today)
                    ->whereNull('deleted_at')
                    ->count(),
                'expired'       => Contract::where('status', 'expired')->whereNull('deleted_at')->count(),
            ];

            // ── Expiring contracts (top 6) ────────────────────────────────────────
            $expiringContracts = Contract::with('user:id,name,employee_id,avatar,department,position')
                ->where('status', 'active')
                ->whereNotNull('end_date')
                ->whereRaw('end_date <= DATE_ADD(CURDATE(), INTERVAL notice_days DAY)')
                ->where('end_date', '>=', $today)
                ->whereNull('deleted_at')
                ->orderBy('end_date')
                ->limit(6)
                ->get()
                ->map(fn($c) => [
                    'id'          => $c->id,
                    'user_id'     => $c->user_id,
                    'user_name'   => $c->user?->name ?? 'Unknown',
                    'employee_id' => $c->user?->employee_id ?? 'N/A',
                    'avatar'      => $c->user?->avatar,
                    'department'  => $c->user?->department,
                    'position'    => $c->user?->position,
                    'end_date'    => $c->end_date,
                    'days_left'   => $c->days_until_expiration,
                    'is_critical' => $c->is_critical_expiration,
                ]);

            // ── Recent activity log (last 8 actions) ──────────────────────────────
            $recentActivity = ActivityLog::with('user:id,name')
                ->latest()
                ->limit(8)
                ->get()
                ->map(fn($log) => [
                    'id'          => $log->id,
                    'user_name'   => $log->user?->name ?? 'System',
                    'user_role'   => $log->user_role ?? 'Staff',
                    'action'      => $log->action,
                    'model_type'  => $log->model_type,
                    'model_label' => $log->model_label,
                    'created_at'  => $log->created_at?->diffForHumans(),
                ]);

            // ── Birthdays today ───────────────────────────────────────────────────
            $birthdaysToday = $staff()->where('is_active', true)
                ->whereNotNull('date_of_birth')
                ->whereRaw('MONTH(date_of_birth) = ?', [$now->month])
                ->whereRaw('DAY(date_of_birth) = ?', [$now->day])
                ->get(['id', 'name', 'avatar', 'department', 'position'])
                ->map(fn($u) => [
                    'id'         => $u->id,
                    'name'       => $u->name,
                    'avatar'     => $u->avatar,
                    'department' => $u->department,
                    'position'   => $u->position,
                ]);

            return [
                'kpis' => [
                    'total'          => $totalStaff,
                    'active'         => $activeStaff,
                    'inactive'       => $inactiveStaff,
                    'online'         => (int) ($headcountStats->total_online ?? 0),
                    'new_this_month' => (int) ($headcountStats->new_this_month ?? 0),
                ],
                'system_counts'      => $systemCounts,
                'contracts'          => $contractStats,
                'by_department'      => $byDepartment,
                'by_position'        => $byPosition,
                'expiring_contracts' => $expiringContracts,
                'recent_activity'    => $recentActivity,
                'birthdays_today'    => $birthdaysToday,
            ];
        });

        return response()->json([
            'success' => true,
            'data'    => $data,
        ]);
    }
}