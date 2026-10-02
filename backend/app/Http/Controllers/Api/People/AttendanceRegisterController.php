<?php

namespace App\Http\Controllers\Api\People;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\LeaveRequest;
use App\Models\Holiday;
use App\Models\User;
use App\Models\Role;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Auth;

class AttendanceRegisterController extends Controller
{
    /**
     * Generate an attendance register: employee × date matrix for a given month.
     */
    public function register(Request $request)
    {
        $month = (int) $request->get('month', Carbon::now()->month);
        $year  = (int) $request->get('year', Carbon::now()->year);
        $department = $request->get('department');
        $statusFilter = $request->get('status'); // present,late,absent,leave
        $userId = $request->get('user_id'); // filter by specific user

        $periodStart = Carbon::create($year, $month, 1)->startOfMonth();
        $periodEnd   = $periodStart->copy()->endOfMonth();

        // ── Build date columns ────────────────────────────────────────────
        $dates = [];
        $days = [];
        $current = $periodStart->copy();
        while ($current->lte($periodEnd)) {
            $dateStr = $current->format('Y-m-d');
            $isWeekend = $current->isWeekend();
            $dates[] = [
                'date'      => $dateStr,
                'day'       => (int) $current->format('d'),
                'weekday'   => $current->format('D'), // Mon, Tue, ...
                'is_weekend' => $isWeekend,
            ];
            $days[$dateStr] = $current->format('D');
            $current->addDay();
        }

        // ── Build all users list for dropdown (unfiltered) ──────────────
        $allUsers = User::where('is_active', true)
            ->whereDoesntHave('roles', fn($q) => $q->where('slug', 'client'))
            ->orderBy('name')
            ->get(['id', 'name', 'department']);

        // ── Public holidays in this month ─────────────────────────────────
        $holidays = Holiday::whereYear('date', $year)
            ->whereMonth('date', $month)
            ->where('is_active', true)
            ->get()
            ->keyBy(fn($h) => $h->date->format('Y-m-d'));

        // ── Active staff (exclude client roles) ──────────────
        $usersQuery = User::where('is_active', true)
            ->whereDoesntHave('roles', fn($q) => $q->where('slug', 'client'));

        if ($department) {
            $usersQuery->where('department', $department);
        }

        if ($userId) {
            $usersQuery->where('id', (int) $userId);
        }

        $users = $usersQuery->orderBy('department')->orderBy('name')->get(['id', 'name', 'department', 'position']);

        // ── Attendance records for the month ──────────────────────────────
        $attendanceRecords = AttendanceRecord::whereIn('user_id', $users->pluck('id'))
            ->whereBetween('date', [$periodStart->toDateString(), $periodEnd->toDateString()])
            ->get()
            ->groupBy(fn($r) => $r->user_id . '|' . $r->date->format('Y-m-d'));

        // ── Approved leave for the month ──────────────────────────────────
        $leaveRecords = LeaveRequest::whereIn('user_id', $users->pluck('id'))
            ->where('status', 'approved')
            ->where('start_date', '<=', $periodEnd->toDateString())
            ->where('end_date', '>=', $periodStart->toDateString())
            ->get();

        // Build per-user per-date leave map
        $leaveMap = [];
        foreach ($leaveRecords as $leave) {
            $start = Carbon::parse(max($leave->start_date, $periodStart->toDateString()));
            $end   = Carbon::parse(min($leave->end_date, $periodEnd->toDateString()));
            while ($start->lte($end)) {
                $leaveMap[$leave->user_id . '|' . $start->format('Y-m-d')] = [
                    'type' => $leave->type,
                    'reason' => $leave->reason,
                ];
                $start->addDay();
            }
        }

        // ── Build rows ────────────────────────────────────────────────────
        $rows = [];
        $summaryTotals = ['present' => 0, 'late' => 0, 'absent' => 0, 'leave' => 0];

        foreach ($users as $user) {
            $row = [
                'user_id'    => $user->id,
                'name'       => $user->name,
                'department' => $user->department ?? 'N/A',
                'position'   => $user->position ?? '',
                'days'       => [],
                'summary'    => ['present' => 0, 'late' => 0, 'absent' => 0, 'leave' => 0],
            ];

            foreach ($dates as $d) {
                $dateStr = $d['date'];
                $key = $user->id . '|' . $dateStr;

                // Determine status for this date
                if (isset($leaveMap[$key])) {
                    $status = 'leave';
                    $leaveMeta = $leaveMap[$key];
                } elseif (isset($attendanceRecords[$key])) {
                    $rec = $attendanceRecords[$key]->first();
                    $status = $rec->status;
                } elseif ($d['is_weekend']) {
                    $status = 'weekend';
                } elseif (isset($holidays[$dateStr])) {
                    $status = 'holiday';
                } else {
                    $status = 'absent';
                }

                $entry = [
                    'status' => $status,
                    'date'   => $dateStr,
                ];

                if ($status === 'leave' && isset($leaveMeta)) {
                    $entry['leave_type'] = $leaveMeta['type'];
                }

                if (isset($attendanceRecords[$key])) {
                    $rec = $attendanceRecords[$key]->first();
                    $entry['check_in']  = $rec->check_in_at ? $rec->check_in_at->format('H:i') : null;
                    $entry['check_out'] = $rec->check_out_at ? $rec->check_out_at->format('H:i') : null;
                    $entry['hours']     = (float) ($rec->hours ?? 0);
                    $entry['late_minutes'] = (int) ($rec->late_minutes ?? 0);
                }

                // Filter: skip rows that don't match the status filter
                $row['days'][$dateStr] = $entry;

                if (!in_array($status, ['weekend', 'holiday'])) {
                    $row['summary'][$status] = ($row['summary'][$status] ?? 0) + 1;
                    $summaryTotals[$status] = ($summaryTotals[$status] ?? 0) + 1;
                }
            }

            $rows[] = $row;
        }

        // Apply status filter (removes rows that have no matching days)
        if ($statusFilter && in_array($statusFilter, ['present', 'late', 'absent', 'leave', 'present-late'])) {
            if ($statusFilter === 'present-late') {
                $rows = array_filter($rows, fn($r) => ($r['summary']['present'] ?? 0) > 0 || ($r['summary']['late'] ?? 0) > 0);
            } else {
                $rows = array_filter($rows, fn($r) => ($r['summary'][$statusFilter] ?? 0) > 0);
            }
            $rows = array_values($rows);
        }

        // All departments list for filter dropdown
        $departments = User::where('is_active', true)
            ->whereNotNull('department')
            ->where('department', '!=', '')
            ->distinct()
            ->orderBy('department')
            ->pluck('department');

        return response()->json([
            'success' => true,
            'data' => [
                'period' => [
                    'month' => $month,
                    'year'  => $year,
                    'start_date' => $periodStart->format('Y-m-d'),
                    'end_date'   => $periodEnd->format('Y-m-d'),
                ],
                'dates'       => $dates,
                'holidays'    => $holidays->map(fn($h) => ['date' => $h->date->format('Y-m-d'), 'name' => $h->name])->values(),
                'columns'     => count($dates),
                'employees'   => count($users),
                'rows'        => $rows,
                'summary'     => $summaryTotals,
                'departments' => $departments,
            ],
        ]);
    }

    /**
     * Export attendance register as CSV
     */
    public function exportCsv(Request $request)
    {
        $month = (int) $request->get('month', Carbon::now()->month);
        $year  = (int) $request->get('year', Carbon::now()->year);
        $department = $request->get('department');

        $periodStart = Carbon::create($year, $month, 1)->startOfMonth();
        $periodEnd   = $periodStart->copy()->endOfMonth();

        // Fetch the register data
        $registerData = $this->getRegisterData($periodStart, $periodEnd, $department);

        $fileName = "attendance-register-{$month}-{$year}.csv";
        $headers = [
            'Content-Type'        => 'text/csv; charset=utf-8',
            'Content-Disposition' => "attachment; filename=\"$fileName\"",
        ];

        $callback = function () use ($registerData) {
            $file = fopen('php://output', 'w');

            // BOM for Excel UTF-8
            fprintf($file, chr(0xEF).chr(0xBB).chr(0xBF));

            // Header row
            $headerRow = ['#', 'Employee', 'Department', 'Position'];
            foreach ($registerData['dates'] as $d) {
                $headerRow[] = $d['day'] . "\n" . $d['weekday'];
            }
            $headerRow = array_merge($headerRow, ['Present', 'Late', 'Absent', 'Leave', 'Total']);
            fputcsv($file, $headerRow);

            // Data rows
            $idx = 1;
            foreach ($registerData['rows'] as $row) {
                $dataRow = [
                    $idx,
                    $row['name'],
                    $row['department'],
                    $row['position'],
                ];
                foreach ($registerData['dates'] as $d) {
                    $entry = $row['days'][$d['date']] ?? ['status' => 'absent'];
                    $dataRow[] = $this->statusLabel($entry['status']);
                }
                $dataRow = array_merge($dataRow, [
                    $row['summary']['present'] ?? 0,
                    $row['summary']['late'] ?? 0,
                    $row['summary']['absent'] ?? 0,
                    $row['summary']['leave'] ?? 0,
                    ($row['summary']['present'] ?? 0) + ($row['summary']['late'] ?? 0) + ($row['summary']['absent'] ?? 0) + ($row['summary']['leave'] ?? 0),
                ]);
                fputcsv($file, $dataRow);
                $idx++;
            }

            fclose($file);
        };

        return response()->stream($callback, 200, $headers);
    }

    /**
     * Get raw register data array (shared between register and export)
     */
    private function getRegisterData(Carbon $periodStart, Carbon $periodEnd, ?string $department): array
    {
        $month = $periodStart->month;
        $year  = $periodStart->year;

        $dates = [];
        $current = $periodStart->copy();
        while ($current->lte($periodEnd)) {
            $dates[] = [
                'date'  => $current->format('Y-m-d'),
                'day'   => (int) $current->format('d'),
                'weekday' => $current->format('D'),
                'is_weekend' => $current->isWeekend(),
            ];
            $current->addDay();
        }

        $holidays = Holiday::whereYear('date', $year)
            ->whereMonth('date', $month)
            ->where('is_active', true)
            ->get()
            ->keyBy(fn($h) => $h->date->format('Y-m-d'));

        $usersQuery = User::where('is_active', true)
            ->whereDoesntHave('roles', fn($q) => $q->where('slug', 'client'));

        if ($department) {
            $usersQuery->where('department', $department);
        }

        $users = $usersQuery->orderBy('department')->orderBy('name')->get(['id', 'name', 'department', 'position']);

        $attendanceRecords = AttendanceRecord::whereIn('user_id', $users->pluck('id'))
            ->whereBetween('date', [$periodStart->toDateString(), $periodEnd->toDateString()])
            ->get()
            ->groupBy(fn($r) => $r->user_id . '|' . $r->date->format('Y-m-d'));

        $leaveRecords = LeaveRequest::whereIn('user_id', $users->pluck('id'))
            ->where('status', 'approved')
            ->where('start_date', '<=', $periodEnd->toDateString())
            ->where('end_date', '>=', $periodStart->toDateString())
            ->get();

        $leaveMap = [];
        foreach ($leaveRecords as $leave) {
            $start = Carbon::parse(max($leave->start_date, $periodStart->toDateString()));
            $end   = Carbon::parse(min($leave->end_date, $periodEnd->toDateString()));
            while ($start->lte($end)) {
                $leaveMap[$leave->user_id . '|' . $start->format('Y-m-d')] = ['type' => $leave->type];
                $start->addDay();
            }
        }

        $rows = [];
        foreach ($users as $user) {
            $row = [
                'user_id'    => $user->id,
                'name'       => $user->name,
                'department' => $user->department ?? 'N/A',
                'position'   => $user->position ?? '',
                'days'       => [],
                'summary'    => ['present' => 0, 'late' => 0, 'absent' => 0, 'leave' => 0],
            ];

            foreach ($dates as $d) {
                $dateStr = $d['date'];
                $key = $user->id . '|' . $dateStr;

                if (isset($leaveMap[$key])) {
                    $status = 'leave';
                } elseif (isset($attendanceRecords[$key])) {
                    $status = $attendanceRecords[$key]->first()->status;
                } elseif ($d['is_weekend']) {
                    $status = 'weekend';
                } elseif (isset($holidays[$dateStr])) {
                    $status = 'holiday';
                } else {
                    $status = 'absent';
                }

                $entry = ['status' => $status, 'date' => $dateStr];
                if (isset($attendanceRecords[$key])) {
                    $rec = $attendanceRecords[$key]->first();
                    $entry['check_in']  = $rec->check_in_at?->format('H:i');
                    $entry['check_out'] = $rec->check_out_at?->format('H:i');
                    $entry['hours']     = (float) ($rec->hours ?? 0);
                }
                $row['days'][$dateStr] = $entry;

                if (!in_array($status, ['weekend', 'holiday'])) {
                    $row['summary'][$status] = ($row['summary'][$status] ?? 0) + 1;
                }
            }
            $rows[] = $row;
        }

        return [
            'dates' => $dates,
            'rows'  => $rows,
            'users' => $users,
        ];
    }

    private function statusLabel(string $status): string
    {
        return match ($status) {
            'present' => '✓',
            'late'    => '★', // Late
            'absent'  => '✗',
            'leave'   => 'L',
            'weekend' => '-',
            'holiday' => 'H',
            default   => '?',
        };
    }
}
