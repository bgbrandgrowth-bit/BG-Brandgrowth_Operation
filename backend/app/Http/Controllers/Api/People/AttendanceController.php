<?php

namespace App\Http\Controllers\Api\People;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Api\Admin\NotificationController;
use App\Models\AttendanceRecord;
use App\Models\LeaveRequest;
use App\Models\ProdDeliverable;
use App\Models\User;
use App\Models\Task;
use App\Models\NotificationSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class AttendanceController extends Controller
{
    public function today()
    {
        $today = now()->startOfDay();
        $currentUserId = auth()->id();

        $attendanceRecords = AttendanceRecord::whereDate('date', $today)
            ->get()
            ->keyBy('user_id');

        $leaveRequests = LeaveRequest::where('status', 'approved')
            ->whereDate('start_date', '<=', $today)
            ->whereDate('end_date', '>=', $today)
            ->get()
            ->keyBy('user_id');

        $users = User::select('id', 'name', 'avatar')
            ->where(function ($q) use ($currentUserId) {
                // Always include the current user (so they see their own status
                // even if they are admin/super_admin) but exclude other non-staff roles.
                $q->whereDoesntHave('roles', fn($r) => $r->whereIn('slug', ['client', 'admin', 'super_admin', 'system']))
                  ->orWhere('id', $currentUserId);
            })
            ->get();

        $data = $users->map(function ($user) use ($attendanceRecords, $leaveRequests, $currentUserId) {
            $attendance = $attendanceRecords->get($user->id);
            $leave = $leaveRequests->get($user->id);

            $status = 'absent';
            $checkIn = null;
            $checkOut = null;
            $hours = 0;
            $leaveType = null;

            if ($leave) {
                $status = 'leave';
                $leaveType = $leave->type;
            } elseif ($attendance) {
                $status = $attendance->status;
                $checkIn = $attendance->check_in_at;
                $checkOut = $attendance->check_out_at;
                $hours = (float) $attendance->hours;
            } elseif ($currentUserId && $user->id === $currentUserId) {
                $status = 'pending';
            }

            return [
                'id' => $user->id,
                'name' => $user->name,
                'check_in_at' => $checkIn,
                'check_out_at' => $checkOut,
                'status' => $status,
                'hours' => $hours,
                'avatar' => $this->generateInitials($user->name),
                'avatar_url' => $user->avatar ? url('storage/avatars/' . basename($user->avatar)) : null,
                'leave_type' => $leaveType,
            ];
        })->values();

        return response()->json([
            'success' => true,
            'data' => $data,
        ]);
    }

    public function checkIn()
    {
        $userId = auth()->id();
        $today = now()->toDateString();

        if (auth()->user()->hasRole('system')) {
            return response()->json([
                'success' => false,
                'message' => 'System accounts do not require attendance check-in.',
            ], 403);
        }

        $leave = LeaveRequest::where('user_id', $userId)
            ->where('status', 'approved')
            ->whereDate('start_date', '<=', $today)
            ->whereDate('end_date', '>=', $today)
            ->exists();

        if ($leave) {
            return response()->json([
                'success' => false,
                'message' => 'You are on approved leave today.',
            ], 422);
        }

        // Check if already checked in today
        $existingRecord = AttendanceRecord::where('user_id', $userId)
            ->whereDate('date', $today)
            ->first();

        if ($existingRecord && $existingRecord->check_in_at) {
            return response()->json([
                'success' => false,
                'message' => 'You have already checked in today at ' . 
                    Carbon::parse($existingRecord->check_in_at)->format('h:i A'),
            ], 422);
        }

        $record = AttendanceRecord::firstOrNew([
            'user_id' => $userId,
            'date' => $today,
        ]);

        $checkInTime = now();
        $user = auth()->user();

        // ── 1. Check if today is a public holiday ──────────────────────────
        $isHoliday = \App\Models\Holiday::whereDate('date', $today)
            ->where('is_active', true)
            ->exists();

        // ── 2. Check if today is a workday per the user's work_schedule ────
        $dayName = strtolower(now()->format('l')); // 'monday', 'saturday', etc.
        $workSchedule = $user->work_schedule; // already cast to array by model
        $isWorkday = true;
        if (is_array($workSchedule) && isset($workSchedule[$dayName])) {
            $isWorkday = (bool) ($workSchedule[$dayName]['enabled'] ?? true);
        }

        // ── 3. Determine status ────────────────────────────────────────────
        $lateMinutes = 0;
        if ($isHoliday) {
            $status = 'holiday';
        } elseif (!$isWorkday) {
            $status = 'overtime';
        } else {
            // Normal workday — check against work_start_time + late_allowance_minutes
            $workStartRaw         = $user->work_start_time ?? '09:00:00';
            $lateAllowanceMinutes = (int) ($user->late_allowance_minutes ?? 10);
            [$startH, $startM]    = array_map('intval', explode(':', $workStartRaw));
            $lateThreshold = Carbon::today()->setTime($startH, $startM, 0)
                                            ->addMinutes($lateAllowanceMinutes);
            $status      = $checkInTime->greaterThan($lateThreshold) ? 'late' : 'present';
            $lateMinutes = $status === 'late' ? (int) $lateThreshold->diffInMinutes($checkInTime) : 0;
        }

        $record->check_in_at = $checkInTime;
        $record->check_out_at = null;
        $record->status = $status;
        $record->hours = 0;
        $record->save();

        // Send Telegram notification
        $this->sendCheckInNotification($userId, $checkInTime, $status, $lateMinutes);

        $messageMap = [
            'present'  => 'Checked in successfully.',
            'late'     => "Checked in — you are {$lateMinutes} minute(s) late.",
            'holiday'  => 'Checked in on a public holiday. This has been recorded.',
            'overtime' => 'Checked in on a non-working day. This has been recorded as overtime.',
        ];

        return response()->json([
            'success' => true,
            'message' => $messageMap[$status] ?? 'Checked in successfully',
        ]);
    }

    public function checkOut()
    {
        $userId = auth()->id();
        $today = now()->toDateString();

        if (auth()->user()->hasRole('system')) {
            return response()->json([
                'success' => false,
                'message' => 'System accounts do not require attendance check-out.',
            ], 403);
        }

        $record = AttendanceRecord::where('user_id', $userId)
            ->whereDate('date', $today)
            ->first();

        if (!$record || !$record->check_in_at) {
            return response()->json([
                'success' => false,
                'message' => 'You have not checked in today.',
            ], 422);
        }

        if ($record->check_out_at) {
            return response()->json([
                'success' => false,
                'message' => 'You have already checked out today at ' . 
                    Carbon::parse($record->check_out_at)->format('h:i A'),
            ], 422);
        }

        $record->check_out_at = now();
        $checkInTime = Carbon::parse($record->check_in_at);
        $checkOutTime = Carbon::parse($record->check_out_at);
        $hours = abs($checkOutTime->diffInMinutes($checkInTime)) / 60;
        $record->hours = round($hours, 1);
        $record->save();

        // Send Telegram notification with task report
        $this->sendCheckOutNotification($userId, $checkOutTime);

        return response()->json([
            'success' => true,
            'message' => 'Checked out successfully',
        ]);
    }

    public function mySchedule()
    {
        $user = auth()->user();
        $today = now()->toDateString();
        $holiday = \App\Models\Holiday::whereDate('date', $today)->where('is_active', true)->first();

        $dayName = strtolower(now()->format('l')); // monday, tuesday, ...
        $workSchedule = $user->work_schedule ?? [];
        $isWorkday = !is_null($holiday) ? false : (bool) ($workSchedule[$dayName]['enabled'] ?? true);

        return response()->json([
            'success' => true,
            'data' => [
                'work_start_time'        => $user->work_start_time ?? '09:00:00',
                'work_end_time'          => $user->work_end_time ?? '18:00:00',
                'late_allowance_minutes' => (int) ($user->late_allowance_minutes ?? 10),
                'shift_type'             => $user->shift_type ?? 'morning',
                'is_holiday'             => !is_null($holiday),
                'holiday_name'           => $holiday?->name,
                'is_workday'             => $isWorkday,
                'today_date'             => $today,
            ],
        ]);
    }

    public function myMonthlyStats()
    {
        $user = auth()->user();
        $start = now()->startOfMonth()->toDateString();
        $end   = now()->toDateString(); // up to today

        $records = \App\Models\AttendanceRecord::where('user_id', $user->id)
            ->whereBetween('date', [$start, $end])
            ->get();

        $present  = $records->whereIn('status', ['present'])->count();
        $late     = $records->where('status', 'late')->count();
        $holiday  = $records->where('status', 'holiday')->count();
        $overtime = $records->where('status', 'overtime')->count();
        $leave    = $records->where('status', 'leave')->count();
        $totalHours = round($records->sum('hours'), 1);
        $avgHours   = $records->count() > 0
            ? round($records->avg('hours'), 1)
            : 0;

        return response()->json([
            'success' => true,
            'data' => [
                'month'        => now()->format('F Y'),
                'present'      => $present,
                'late'         => $late,
                'holiday'      => $holiday,
                'overtime'     => $overtime,
                'leave'        => $leave,
                'total_hours'  => $totalHours,
                'avg_hours'    => $avgHours,
                'days_recorded'=> $records->count(),
            ],
        ]);
    }

    private function generateInitials(string $name): string
    {
        $parts = preg_split('/\s+/', trim($name));
        $initials = collect($parts)
            ->filter()
            ->map(fn ($part) => strtoupper(substr($part, 0, 1)))
            ->take(2)
            ->implode('');

        return $initials ?: 'NA';
    }

    private function sendCheckInNotification($userId, $checkInTime, string $status = 'present', int $lateMinutes = 0)
    {
        $settings = NotificationSetting::first();
        
        if (!$settings || !$settings->checkin_notification) {
            return;
        }

        $user = User::find($userId);
        if (!$user) return;

        $statusLabel = match($status) {
            'late'     => "⚠️ <b>Status: Late by {$lateMinutes} min</b>",
            'holiday'  => '🎉 <b>Status: Holiday Check-in</b>',
            'overtime' => '💼 <b>Status: Overtime (Non-working day)</b>',
            default    => '✅ <b>Status: On Time</b>',
        };

        $activeDeliveries = ProdDeliverable::query()
            ->where('assigned_to', $user->id)
            ->whereNotIn('status', ['completed', 'cancelled', 'rejected'])
            ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END')
            ->orderBy('due_date')
            ->limit(5)
            ->get(['name', 'status', 'due_date']);

        $activeDeliveriesLabel = $activeDeliveries->isEmpty()
            ? 'No active deliveries.'
            : $activeDeliveries->values()->map(function ($d, $idx) {
                $name = trim(strip_tags((string) ($d->name ?? 'Deliverable')));
                $deliveryStatus = ucwords(str_replace(['-', '_'], ' ', (string) ($d->status ?? 'pending')));
                $dueDate = $d->due_date ? Carbon::parse($d->due_date)->format('Y-m-d') : '-';
                return ($idx + 1) . ". {$name} ({$deliveryStatus}, Due: {$dueDate})";
            })->implode("\n");

        $message = $settings->checkin_message_template ?? '✅ {name} has checked in at {time} — {status}';
        $message = str_replace('{name}',   $user->name,              $message);
        $message = str_replace('{time}',   $checkInTime->format('h:i A'), $message);
        $message = str_replace('{status}', $statusLabel,             $message);
        $message = str_replace('{active_deliveries}', $activeDeliveriesLabel, $message);
        $message = str_replace('[active_deliveries]', $activeDeliveriesLabel, $message);

        NotificationController::sendNotification($message);
    }

    private function sendCheckOutNotification($userId, $checkOutTime)
    {
        $settings = NotificationSetting::first();
        
        if (!$settings || !$settings->checkout_notification) {
            return;
        }

        $user = User::find($userId);
        if (!$user) return;

        // Get task statistics for today
        $today = now()->toDateString();
        
        // Get all tasks for today
        $allTasks = Task::where('user_id', $userId)
            ->whereDate('due_date', $today)
            ->get();
        
        $totalTasks = $allTasks->count();
        
        // Separate completed and pending tasks
        $completedTasksList = $allTasks->where('is_completed', true);
        $pendingTasksList = $allTasks->where('is_completed', false);
        
        $completedTasks = $completedTasksList->count();
        $pendingTasks = $pendingTasksList->count();
        
        // Helper to extract reference type and ID from task description
        $parseRef = function ($task) {
            if (!$task->description) return '';
            if (preg_match('/^\[Ref:\s*(deliverable|task):(\d+)(?:\|([^\]]+))?\]/', $task->description, $m)) {
                $type = $m[1] === 'deliverable' ? 'Deliverable' : 'Task';
                return " [{$type} #{$m[2]}]";
            }
            return '';
        };

        // Format task titles as bullet lists (with request type and ID if linked)
        $completedTaskTitles = $completedTasksList->isEmpty()
            ? "   No completed tasks"
            : $completedTasksList->values()->map(function ($task, $index) use ($parseRef) {
                return ($index + 1) . ". ✅ " . $task->title . $parseRef($task);
            })->join("\n");

        $pendingTaskTitles = $pendingTasksList->isEmpty()
            ? "   No pending tasks"
            : $pendingTasksList->values()->map(function ($task, $index) use ($parseRef) {
                return ($index + 1) . ". ⏳ " . $task->title . $parseRef($task);
            })->join("\n");

        // Get attendance record for hours worked
        $record = AttendanceRecord::where('user_id', $userId)
            ->whereDate('date', $today)
            ->first();
        
        $hoursWorked = $record ? round($record->hours, 1) : 0;

        $message = $settings->checkout_message_template ?? 
            "👋 {name} just clocked out! 🏁\n\n" .
            "⏰ Time: {time}\n" .
            "⌛ Hours worked: {hours}\n\n" .
            "📊 Daily Task Report:\n" .
            "━━━━━━━━━━━━━━━━\n" .
            "📝 Total: {total_tasks}\n" .
            "✅ Completed: {completed_tasks}\n" .
            "⏳ Pending: {pending_tasks}\n\n" .
            "🎯 Completion Rate: {completion_rate}%\n\n" .
            "Great work today! 💪";
        
        // Calculate completion rate
        $completionRate = $totalTasks > 0 ? round(($completedTasks / $totalTasks) * 100) : 0;
        
        // Replace placeholders
        $message = str_replace('{name}', $user->name, $message);
        $message = str_replace('{time}', $checkOutTime->format('h:i A'), $message);
        $message = str_replace('{hours}', $hoursWorked . 'h', $message);
        $message = str_replace('{total_tasks}', $totalTasks, $message);
        $message = str_replace('{completed_tasks}', $completedTasks, $message);
        $message = str_replace('{pending_tasks}', $pendingTasks, $message);
        $message = str_replace('{completion_rate}', $completionRate, $message);
        $message = str_replace('{completed_task_list}', $completedTaskTitles, $message);
        $message = str_replace('{pending_task_list}', $pendingTaskTitles, $message);

        NotificationController::sendNotification($message);
    }
}
