<?php

namespace App\Http\Controllers\Api\People;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AttendanceReportController extends Controller
{
    /**
     * Get attendance dashboard analytics
     */
    public function dashboard(Request $request)
    {
        $month = $request->get('month', now()->month);
        $year = $request->get('year', now()->year);
        $startDate = Carbon::createFromDate($year, $month, 1)->startOfMonth();
        $endDate = $startDate->copy()->endOfMonth();

        $records = AttendanceRecord::whereBetween('check_in_at', [$startDate, $endDate])->get();
        $allUsers = User::where('is_active', true)
            ->whereDoesntHave('roles', fn($q) => $q->whereIn('slug', ['client', 'admin', 'super_admin', 'system']))
            ->get();
        
        // Calculate metrics
        $totalWorkDays = $this->getWorkdaysInMonth($startDate, $endDate);
        $presentUsers = $records->groupBy('user_id')->count();
        $avgHours = $records->avg('hours') ?? 0;
        $lateArrivals = $records->where('status', 'late')->count();
        
        // Department breakdown
        $departmentStats = $records->groupBy('user.department')
            ->map(function($group) use ($totalWorkDays) {
                return [
                    'total' => $group->count(),
                    'average_hours' => round($group->avg('hours') ?? 0, 2),
                    'attendance_rate' => round(($group->count() / ($group->groupBy('user_id')->count() * $totalWorkDays ?? 1)) * 100, 1),
                ];
            });

        // Daily average trend
        $dailyTrend = $records->groupBy(function($record) {
            return $record->check_in_at->format('Y-m-d');
        })->map(function($group) {
            return [
                'date' => $group->first()->check_in_at->format('M d'),
                'present' => $group->groupBy('user_id')->count(),
                'average_hours' => round($group->avg('hours') ?? 0, 1),
            ];
        })->values();

        // Status distribution
        $statusDistr = $records->groupBy('status')
            ->map(fn($group) => $group->count())
            ->toArray();

        return response()->json([
            'success' => true,
            'data' => [
                'period' => ['month' => $month, 'year' => $year],
                'summary' => [
                    'total_work_days' => $totalWorkDays,
                    'employees_present' => $presentUsers,
                    'attendance_records' => $records->count(),
                    'average_hours' => round($avgHours, 1),
                    'late_arrivals' => $lateArrivals,
                    'total_employees' => $allUsers->count(),
                    'attendance_rate' => round(($records->count() / (max($allUsers->count(), 1) * $totalWorkDays)) * 100, 1),
                ],
                'department_stats' => $departmentStats,
                'daily_trend' => $dailyTrend,
                'status_distribution' => $statusDistr,
            ],
        ]);
    }

    /**
     * Get individual employee report
     */
    public function employeeReport(Request $request)
    {
        $employeeId = $request->get('employee_id');
        $startDate = Carbon::parse($request->get('start_date', now()->startOfMonth()));
        $endDate = Carbon::parse($request->get('end_date', now()->endOfMonth()));

        $employee = User::findOrFail($employeeId);
        $records = AttendanceRecord::where('user_id', $employeeId)
            ->whereBetween('check_in_at', [$startDate, $endDate])
            ->orderBy('check_in_at')
            ->get();

        $workDays = $this->getWorkdaysInRange($startDate, $endDate);
        $presentDays = $records->groupBy(fn($r) => $r->check_in_at->format('Y-m-d'))->count();
        
        // Calculate statistics
        $totalHours = $records->sum('hours');
        $avgHours = $records->avg('hours') ?? 0;
        $maxHours = $records->max('hours') ?? 0;
        $minHours = $records->where('hours', '>', 0)->min('hours') ?? 0;
        $lateCount = $records->where('status', 'late')->count();
        $absentCount = $workDays - $presentDays;

        return response()->json([
            'success' => true,
            'data' => [
                'employee' => [
                    'id' => $employee->id,
                    'name' => $employee->name,
                    'position' => $employee->position,
                    'department' => $employee->department,
                ],
                'period' => [
                    'start_date' => $startDate->format('Y-m-d'),
                    'end_date' => $endDate->format('Y-m-d'),
                ],
                'statistics' => [
                    'work_days' => $workDays,
                    'present_days' => $presentDays,
                    'absent_days' => $absentCount,
                    'attendance_rate' => round(($presentDays / $workDays) * 100, 1),
                    'late_arrivals' => $lateCount,
                    'total_hours' => round($totalHours, 2),
                    'average_hours_per_day' => round($avgHours, 2),
                    'max_hours' => round($maxHours, 2),
                    'min_hours' => round($minHours, 2),
                ],
                'daily_records' => $records->map(function($record) {
                    return [
                        'date' => $record->check_in_at->format('Y-m-d'),
                        'check_in' => $record->check_in_at->format('H:i'),
                        'check_out' => $record->check_out_at?->format('H:i') ?? 'N/A',
                        'hours' => round($record->hours, 2),
                        'status' => $record->status,
                    ];
                })->values(),
            ],
        ]);
    }

    /**
     * Get department report
     */
    public function departmentReport(Request $request)
    {
        $department = $request->get('department');
        $startDate = Carbon::parse($request->get('start_date', now()->startOfMonth()));
        $endDate = Carbon::parse($request->get('end_date', now()->endOfMonth()));

        $employees = User::where('department', $department)
            ->where('is_active', true)
            ->get();

        $records = AttendanceRecord::whereHas('user', function($q) use ($department) {
            $q->where('department', $department);
        })
            ->whereBetween('check_in_at', [$startDate, $endDate])
            ->get();

        $workDays = $this->getWorkdaysInRange($startDate, $endDate);

        // Employee-wise breakdown
        $employeeStats = $employees->map(function($employee) use ($records, $workDays) {
            $empRecords = $records->where('user_id', $employee->id);
            $presentDays = $empRecords->groupBy(fn($r) => $r->check_in_at->format('Y-m-d'))->count();
            
            return [
                'id' => $employee->id,
                'name' => $employee->name,
                'position' => $employee->position,
                'present_days' => $presentDays,
                'absent_days' => $workDays - $presentDays,
                'attendance_rate' => round(($presentDays / $workDays) * 100, 1),
                'total_hours' => round($empRecords->sum('hours'), 2),
                'average_hours' => round($empRecords->avg('hours') ?? 0, 2),
                'late_arrivals' => $empRecords->where('status', 'late')->count(),
            ];
        })->sortByDesc('attendance_rate');

        $deptAvgAttendance = round(($records->count() / (max($employees->count(), 1) * $workDays)) * 100, 1);

        return response()->json([
            'success' => true,
            'data' => [
                'department' => $department,
                'period' => [
                    'start_date' => $startDate->format('Y-m-d'),
                    'end_date' => $endDate->format('Y-m-d'),
                ],
                'summary' => [
                    'total_employees' => $employees->count(),
                    'work_days' => $workDays,
                    'total_attendance_records' => $records->count(),
                    'average_attendance_rate' => $deptAvgAttendance,
                    'average_hours_per_employee' => round($records->avg('hours') ?? 0, 2),
                    'late_arrivals_total' => $records->where('status', 'late')->count(),
                ],
                'employee_breakdown' => $employeeStats->values(),
            ],
        ]);
    }

    /**
     * Get attendance trends over time
     */
    public function trends(Request $request)
    {
        $months = $request->get('months', 6); // Last 6 months
        $departmentFilter = $request->get('department');

        $trends = [];
        $baseAtt = now()->startOfMonth();
        for ($i = $months - 1; $i >= 0; $i--) {
            $date = $baseAtt->copy()->subMonthsNoOverflow($i);
            $startDate = $date->copy()->startOfMonth();
            $endDate = $date->copy()->endOfMonth();

            $query = AttendanceRecord::whereBetween('check_in_at', [$startDate, $endDate]);
            
            if ($departmentFilter) {
                $query->whereHas('user', function($q) use ($departmentFilter) {
                    $q->where('department', $departmentFilter);
                });
            }

            $records = $query->get();
            $totalUsers = User::when($departmentFilter, function($q) use ($departmentFilter) {
                return $q->where('department', $departmentFilter);
            })->where('is_active', true)
              ->whereDoesntHave('roles', fn($q) => $q->whereIn('slug', ['client', 'admin', 'super_admin', 'system']))
              ->count();

            $workDays = $this->getWorkdaysInMonth($startDate, $endDate);
            $attendanceRate = $totalUsers > 0 && $workDays > 0
                ? round(($records->count() / ($totalUsers * $workDays)) * 100, 1)
                : 0;

            $trends[] = [
                'month' => $date->format('M Y'),
                'attendance_rate' => $attendanceRate,
                'total_hours' => round($records->sum('hours'), 1),
                'average_hours' => round($records->avg('hours') ?? 0, 1),
                'records' => $records->count(),
            ];
        }

        return response()->json([
            'success' => true,
            'data' => $trends,
        ]);
    }

    /**
     * Get attendance rate statistics
     */
    public function attendanceRates(Request $request)
    {
        $startDate = Carbon::parse($request->get('start_date', now()->startOfMonth()));
        $endDate = Carbon::parse($request->get('end_date', now()->endOfMonth()));

        $employees = User::where('is_active', true)
            ->whereDoesntHave('roles', fn($q) => $q->whereIn('slug', ['client', 'admin', 'super_admin', 'system']))
            ->get();
        $workDays = $this->getWorkdaysInRange($startDate, $endDate);

        $rates = $employees->map(function($employee) use ($startDate, $endDate, $workDays) {
            $records = AttendanceRecord::where('user_id', $employee->id)
                ->whereBetween('check_in_at', [$startDate, $endDate])
                ->get();

            $presentDays = $records->groupBy(fn($r) => $r->check_in_at->format('Y-m-d'))->count();
            $rate = round(($presentDays / $workDays) * 100, 1);

            return [
                'id' => $employee->id,
                'name' => $employee->name,
                'position' => $employee->position,
                'department' => $employee->department,
                'attendance_rate' => $rate,
                'present_days' => $presentDays,
                'absent_days' => $workDays - $presentDays,
                'status' => $rate >= 90 ? 'excellent' : ($rate >= 80 ? 'good' : ($rate >= 70 ? 'fair' : 'poor')),
            ];
        })->sortByDesc('attendance_rate');

        return response()->json([
            'success' => true,
            'data' => $rates->values(),
        ]);
    }

    /**
     * Export report as CSV
     */
    public function exportCsv(Request $request)
    {
        $reportType = $request->get('type', 'all'); // employee, department, all
        $startDate = Carbon::parse($request->get('start_date', now()->startOfMonth()));
        $endDate = Carbon::parse($request->get('end_date', now()->endOfMonth()));

        $fileName = "attendance-report-{$reportType}-" . now()->format('Y-m-d') . ".csv";
        $headers = [
            'Content-Type' => 'text/csv; charset=utf-8',
            'Content-Disposition' => "attachment; filename=\"$fileName\"",
        ];

        $callback = function() use ($reportType, $startDate, $endDate) {
            $file = fopen('php://output', 'w');
            
            if ($reportType === 'all' || $reportType === 'employee') {
                fputcsv($file, ['Attendance Report', '', '', '', '', '', '']);
                fputcsv($file, ['Date', 'Employee', 'Department', 'Position', 'Check-in', 'Check-out', 'Hours', 'Status']);
                
                $records = AttendanceRecord::whereBetween('date', [$startDate->format('Y-m-d'), $endDate->format('Y-m-d')])
                    ->with('user')
                    ->orderBy('date', 'desc')
                    ->orderBy('check_in_at', 'asc')
                    ->get();

                foreach ($records as $record) {
                    fputcsv($file, [
                        $record->date,
                        $record->user->name ?? 'N/A',
                        $record->user->department ?? 'N/A',
                        $record->user->position ?? 'N/A',
                        $record->check_in_at ? Carbon::parse($record->check_in_at)->format('H:i') : 'N/A',
                        $record->check_out_at ? Carbon::parse($record->check_out_at)->format('H:i') : 'In Progress',
                        $record->hours ?? '0',
                        $record->status ?? 'N/A',
                    ]);
                }
            } elseif ($reportType === 'department') {
                fputcsv($file, ['Department Report', '', '', '', '', '']);
                fputcsv($file, ['Department', 'Employee', 'Present Days', 'Absent Days', 'Attendance Rate %', 'Total Hours']);
                
                $records = AttendanceRecord::whereBetween('date', [$startDate->format('Y-m-d'), $endDate->format('Y-m-d')])
                    ->with('user')
                    ->get();

                foreach ($records->groupBy('user.department') as $department => $deptRecords) {
                    foreach ($deptRecords->groupBy('user_id') as $empRecords) {
                        $user = $empRecords->first()->user;
                        $workDays = $this->getWorkdaysInRange($startDate, $endDate);
                        $presentDays = $empRecords->groupBy(fn($r) => $r->date)->count();
                        
                        fputcsv($file, [
                            $department ?? 'N/A',
                            $user->name ?? 'N/A',
                            $presentDays,
                            $workDays - $presentDays,
                            round(($presentDays / $workDays) * 100, 1),
                            round($empRecords->sum('hours'), 2),
                        ]);
                    }
                }
            }
            
            fclose($file);
        };

        return response()->stream($callback, 200, $headers);
    }

    /**
     * Get detailed attendance records
     */
    public function getRecords(Request $request)
    {
        $startDate = Carbon::parse($request->get('start_date', now()->startOfMonth()));
        $endDate = Carbon::parse($request->get('end_date', now()->endOfMonth()));

        $records = AttendanceRecord::with(['user:id,name,email,department,position'])
            ->whereBetween('date', [$startDate->format('Y-m-d'), $endDate->format('Y-m-d')])
            ->orderBy('date', 'desc')
            ->orderBy('check_in_at', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $records,
            'meta' => [
                'total' => $records->count(),
                'start_date' => $startDate->format('Y-m-d'),
                'end_date' => $endDate->format('Y-m-d'),
            ],
        ]);
    }

    /**
     * Helper: Get working days in month (excluding weekends)
     */
    private function getWorkdaysInMonth($startDate, $endDate)
    {
        $days = 0;
        while ($startDate->lte($endDate)) {
            if ($startDate->isWeekday()) {
                $days++;
            }
            $startDate->addDay();
        }
        return $days;
    }

    /**
     * Helper: Get working days in date range
     */
    private function getWorkdaysInRange($startDate, $endDate)
    {
        $days = 0;
        $current = $startDate->copy();
        while ($current->lte($endDate)) {
            if ($current->isWeekday()) {
                $days++;
            }
            $current->addDay();
        }
        return $days;
    }
}
