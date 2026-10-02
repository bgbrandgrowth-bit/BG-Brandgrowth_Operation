<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use App\Models\Task;
use App\Models\Event;
use App\Models\ScheduledEvent;
use App\Models\KnowledgeShare;
use App\Models\KnowledgeShareKpiSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Carbon\Carbon;
use App\Http\Controllers\Api\Admin\NotificationController;
use Illuminate\Support\Facades\Log;

class MyDayController extends Controller
{
    /**
     * Get all data for My Day page
     */
    public function index(Request $request)
    {
        try {
            $userId = Auth::id();
            $today = today();
            $weekStart = now()->startOfWeek();
            $weekEnd = now()->endOfWeek();
            
            // Get today's tasks with minimal data
            $tasks = Task::forUser($userId)
                ->today()
                ->select('id', 'user_id', 'title', 'description', 'project', 'priority', 'status', 'estimated_time', 'due_date', 'due_time', 'is_completed', 'completed_at', 'created_at', 'source')
                ->orderBy('priority', 'asc')
                ->orderBy('due_time', 'asc')
                ->get();

            // Get today's manual events (shared with everyone)
            $personalEvents = Event::with('user:id,name')
                ->today()
                ->orderBy('start_time', 'asc')
                ->get()
                ->map(fn($e) => array_merge($e->toArray(), ['source' => $e->source ?? 'manual']));

            // Get today's admin-scheduled events visible to this user
            $user   = Auth::user();
            $deptId = $user->department_id ?? null;
            $adminEvents = $this->getAdminEventsToday($userId, $deptId);

            $events = $personalEvents->concat($adminEvents)
                ->sortBy('start_time')
                ->values();

            // Calculate today's statistics efficiently
            $todayStats = Task::forUser($userId)
                ->today()
                ->selectRaw('
                    COUNT(*) as total_tasks,
                    SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) as completed_tasks,
                    SUM(CASE WHEN priority = "high" THEN 1 ELSE 0 END) as high_priority_count,
                    SUM(COALESCE(estimated_time, 0)) as total_estimated_time
                ')
                ->first();

            // Get weekly statistics efficiently
            $weeklyStats = Task::forUser($userId)
                ->whereBetween('created_at', [$weekStart, $weekEnd])
                ->selectRaw('
                    COUNT(*) as total_tasks,
                    SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) as completed_tasks,
                    SUM(CASE WHEN is_completed = 1 THEN COALESCE(estimated_time, 0) ELSE 0 END) as hours_logged
                ')
                ->first();
            
            $weeklyEvents = Event::whereBetween('event_date', [$weekStart, $weekEnd])
                ->count();

            // Weekly KPI for knowledge sharing (current user)
            $isoWeek = (int) now()->isoWeek();
            $isoYear = (int) now()->isoWeekYear();
            $knowledgeTarget = (int) KnowledgeShareKpiSetting::targetForUser($userId);
            $knowledgeUploaded = (int) KnowledgeShare::where('user_id', $userId)
                ->forWeek($isoWeek, $isoYear)
                ->count();

            // Project deadlines summary - optimized to get only necessary data
            $projectTasks = Task::forUser($userId)
                ->whereNotNull('project')
                ->whereDate('due_date', '>=', $today)
                ->where('is_completed', false)
                ->select('id', 'title', 'project', 'due_date', 'priority', 'status')
                ->orderBy('due_date', 'asc')
                ->get();

            $projectDeadlines = $projectTasks
                ->groupBy('project')
                ->map(function ($tasks, $project) {
                    $deadline = $tasks->min('due_date');
                    $deadlineDate = Carbon::parse($deadline);
                    $tasksDue = $tasks->where('due_date', '<=', $deadline);

                    return [
                        'project' => $project,
                        'deadline' => $deadlineDate->toDateString(),
                        'days_remaining' => now()->startOfDay()->diffInDays($deadlineDate, false),
                        'tasks_due_count' => $tasksDue->count(),
                        'tasks_due' => $tasksDue->take(3)->map(function ($task) {
                            return [
                                'id' => $task->id,
                                'title' => $task->title,
                                'due_date' => $task->due_date,
                                'priority' => $task->priority,
                                'status' => $task->status,
                            ];
                        })->values(),
                    ];
                })
                ->values();

            return response()->json([
                'success' => true,
                'data' => [
                    'tasks' => $tasks,
                    'events' => $events,
                    'stats' => [
                        'today' => [
                            'completed_tasks' => (int)($todayStats->completed_tasks ?? 0),
                            'total_tasks' => (int)($todayStats->total_tasks ?? 0),
                            'high_priority_count' => (int)($todayStats->high_priority_count ?? 0),
                            'total_estimated_time' => round($todayStats->total_estimated_time ?? 0, 1),
                        ],
                        'weekly' => [
                            'completed_tasks' => (int)($weeklyStats->completed_tasks ?? 0),
                            'total_tasks' => (int)($weeklyStats->total_tasks ?? 0),
                            'hours_logged' => round($weeklyStats->hours_logged ?? 0, 1),
                            'meetings' => $weeklyEvents,
                            'KPI_ShareKnowledge' => [
                                'uploaded' => $knowledgeUploaded,
                                'target' => $knowledgeTarget,
                                'met' => $knowledgeTarget > 0 ? $knowledgeUploaded >= $knowledgeTarget : false,
                                'percentage' => $knowledgeTarget > 0 ? min(100, (int) round(($knowledgeUploaded / $knowledgeTarget) * 100)) : 0,
                                'current_week' => $isoWeek,
                                'current_year' => $isoYear,
                            ],
                        ],
                    ],
                    'project_deadlines' => $projectDeadlines,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch My Day data',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get today's tasks
     */
    public function getTasks(Request $request)
    {
        try {
            $userId = Auth::id();
            
            $tasks = Task::forUser($userId)
                ->today()
                ->orderBy('priority', 'asc')
                ->orderBy('due_time', 'asc')
                ->get();

            return response()->json([
                'success' => true,
                'data' => $tasks,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch tasks',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get today's events
     */
    public function getEvents(Request $request)
    {
        try {
            $userId = Auth::id();
            
            $personalEvents = Event::with('user:id,name')
                ->today()
                ->orderBy('start_time', 'asc')
                ->get()
                ->map(fn($ev) => array_merge($ev->toArray(), ['source' => $ev->source ?? 'manual']));

            $user2   = Auth::user();
            $deptId2 = $user2->department_id ?? null;
            $adminEvents = $this->getAdminEventsToday($userId, $deptId2);

            $events = $personalEvents->concat($adminEvents)
                ->sortBy('start_time')
                ->values();

            return response()->json([
                'success' => true,
                'data' => $events,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch events',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Create a new event
     */
    public function createEvent(Request $request)
    {
        try {
            $validator = Validator::make($request->all(), [
                'title' => 'required|string|max:255',
                'description' => 'nullable|string',
                'type' => 'required|string|max:50',
                'event_date' => 'required|date',
                'start_time' => 'required|date_format:H:i',
                'end_time' => 'nullable|date_format:H:i',
                'location' => 'nullable|string|max:255',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 422);
            }

            $event = Event::create([
                'user_id' => Auth::id(),
                'title' => $request->title,
                'description' => $request->description,
                'type' => $request->type,
                'event_date' => $request->event_date,
                'start_time' => $request->start_time,
                'end_time' => $request->end_time,
                'location' => $request->location,
                'source' => 'manual',
            ]);

            // Notify Telegram group
            try {
                $creatorName = Auth::user()->name;
                $dateStr = Carbon::parse($event->event_date)->format('D, d M Y');
                $timeStr = Carbon::parse($event->start_time)->format('g:i A');
                if ($event->end_time) {
                    $timeStr .= ' – ' . Carbon::parse($event->end_time)->format('g:i A');
                }
                $loc = $event->location ?: '—';
                
                $msg = "📅 <b>New Event Scheduled</b>\n"
                    . "━━━━━━━━━━━━━━━━\n"
                    . "📌 <b>{$event->title}</b>\n"
                    . "👤 <b>Scheduled By:</b> {$creatorName}\n"
                    . "🏷️ <b>Type:</b> " . ucfirst($event->type) . "\n"
                    . "📅 <b>Date:</b> {$dateStr}\n"
                    . "🕐 <b>Time:</b> {$timeStr}\n"
                    . "📍 <b>Location:</b> {$loc}";
                
                if ($event->description) {
                    $msg .= "\n📝 <b>Description:</b> {$event->description}";
                }
                
                NotificationController::sendNotification($msg);
            } catch (\Exception $ne) {
                Log::error('Event notification failed: ' . $ne->getMessage());
            }

            return response()->json([
                'success' => true,
                'message' => 'Event created successfully',
                'data' => $event,
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create event',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Toggle task completion
     */
    public function toggleTask(Request $request, $id)
    {
        try {
            $userId = Auth::id();

            if (!is_numeric($id) || (int)$id <= 0) {
                return response()->json([
                    'success' => false,
                    'message' => 'Task not found or invalid ID',
                ], 404);
            }
            
            $task = Task::where('id', $id)->first();

            if (!$task) {
                return response()->json([
                    'success' => false,
                    'message' => 'Task not found',
                ], 404);
            }

            $task->is_completed = true;
            $task->status = 'completed';
            if (!$task->completed_at) {
                $task->completed_at = now();
            }
            $task->save();

            return response()->json([
                'success' => true,
                'data' => $task,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to toggle task',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Create a new task
     */
    public function createTask(Request $request)
    {
        try {
            $validator = Validator::make($request->all(), [
                'title' => 'required|string|max:255',
                'description' => 'nullable|string',
                'project' => 'nullable|string|max:255',
                'client' => 'nullable|string|max:255',
                'priority' => 'required|string|max:20',
                'estimated_time' => 'nullable|numeric|min:0|max:999.99',
                'due_date' => 'nullable|date',
                'due_time' => 'nullable|date_format:H:i',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 422);
            }

            $dueDate = $request->due_date
                ? Carbon::parse($request->due_date)->toDateString()
                : today()->toDateString();
            $dueTime = $request->due_time
                ? Carbon::parse($request->due_time)->format('H:i')
                : null;

            $task = Task::create([
                'user_id' => Auth::id(),
                'title' => $request->title,
                'description' => $request->description,
                'project' => $request->project,
                'client' => $request->client,
                'source' => 'manual',
                'priority' => $request->priority,
                'estimated_time' => $request->estimated_time,
                'due_date' => $dueDate,
                'due_time' => $dueTime,
                'status' => 'pending',
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Task created successfully',
                'data' => $task,
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create task',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Update an event
     */
    public function updateEvent(Request $request, $id)
    {
        try {
            $userId = Auth::id();

            $event = Event::where('id', $id)
                ->where('user_id', $userId)
                ->firstOrFail();

            if ($event->source !== 'manual') {
                return response()->json([
                    'success' => false,
                    'message' => 'This event is locked and cannot be edited',
                ], 403);
            }

            $validator = Validator::make($request->all(), [
                'title' => 'sometimes|required|string|max:255',
                'description' => 'nullable|string',
                'type' => 'sometimes|required|string|max:50',
                'event_date' => 'sometimes|required|date',
                'start_time' => 'sometimes|required|date_format:H:i',
                'end_time' => 'nullable|date_format:H:i',
                'location' => 'nullable|string|max:255',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 422);
            }

            $event->update($request->only([
                'title',
                'description',
                'type',
                'event_date',
                'start_time',
                'end_time',
                'location',
            ]));

            // Notify Telegram group
            try {
                $creatorName = Auth::user()->name;
                $dateStr = Carbon::parse($event->event_date)->format('D, d M Y');
                $timeStr = Carbon::parse($event->start_time)->format('g:i A');
                if ($event->end_time) {
                    $timeStr .= ' – ' . Carbon::parse($event->end_time)->format('g:i A');
                }
                $loc = $event->location ?: '—';
                
                $msg = "🔄 <b>Event Updated</b>\n"
                    . "━━━━━━━━━━━━━━━━\n"
                    . "📌 <b>{$event->title}</b>\n"
                    . "👤 <b>Updated By:</b> {$creatorName}\n"
                    . "🏷️ <b>Type:</b> " . ucfirst($event->type) . "\n"
                    . "📅 <b>Date:</b> {$dateStr}\n"
                    . "🕐 <b>Time:</b> {$timeStr}\n"
                    . "📍 <b>Location:</b> {$loc}";
                
                if ($event->description) {
                    $msg .= "\n📝 <b>Description:</b> {$event->description}";
                }
                
                NotificationController::sendNotification($msg);
            } catch (\Exception $ne) {
                Log::error('Event update notification failed: ' . $ne->getMessage());
            }

            return response()->json([
                'success' => true,
                'message' => 'Event updated successfully',
                'data' => $event,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update event',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Delete an event
     */
    public function deleteEvent(Request $request, $id)
    {
        try {
            $userId = Auth::id();

            $event = Event::where('id', $id)
                ->where('user_id', $userId)
                ->firstOrFail();

            if ($event->source !== 'manual') {
                return response()->json([
                    'success' => false,
                    'message' => 'This event is locked and cannot be deleted',
                ], 403);
            }

            // Prepare info before deleting
            $eventTitle = $event->title;
            $eventDate = $event->event_date;
            $eventStartTime = $event->start_time;

            $event->delete();

            // Notify Telegram group
            try {
                $creatorName = Auth::user()->name;
                $dateStr = Carbon::parse($eventDate)->format('D, d M Y');
                $timeStr = Carbon::parse($eventStartTime)->format('g:i A');
                
                $msg = "❌ <b>Event Cancelled / Deleted</b>\n"
                    . "━━━━━━━━━━━━━━━━\n"
                    . "📌 <b>{$eventTitle}</b>\n"
                    . "👤 <b>Cancelled By:</b> {$creatorName}\n"
                    . "📅 <b>Date:</b> {$dateStr}\n"
                    . "🕐 <b>Time:</b> {$timeStr}";
                
                NotificationController::sendNotification($msg);
            } catch (\Exception $ne) {
                Log::error('Event delete notification failed: ' . $ne->getMessage());
            }

            return response()->json([
                'success' => true,
                'message' => 'Event deleted successfully',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete event',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Update a task
     */
    public function updateTask(Request $request, $id)
    {
        try {
            $userId = Auth::id();

            if (!is_numeric($id) || (int)$id <= 0) {
                return response()->json([
                    'success' => false,
                    'message' => 'Task not found or invalid ID',
                ], 404);
            }
            
            $task = Task::where('id', $id)->first();

            if (!$task) {
                return response()->json([
                    'success' => false,
                    'message' => 'Task not found',
                ], 404);
            }

            if ($task->source !== 'manual') {
                return response()->json([
                    'success' => false,
                    'message' => 'This task is locked and cannot be edited',
                ], 403);
            }

            $validator = Validator::make($request->all(), [
                'title' => 'sometimes|required|string|max:255',
                'description' => 'nullable|string',
                'project' => 'nullable|string|max:255',
                'client' => 'nullable|string|max:255',
                'priority' => 'sometimes|required|string|max:20',
                'status' => 'sometimes|required|string|max:50',
                'estimated_time' => 'nullable|numeric|min:0|max:999.99',
                'due_date' => 'nullable|date',
                'due_time' => 'nullable|date_format:H:i',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 422);
            }

            $updateData = $request->only([
                'title',
                'description',
                'project',
                'client',
                'priority',
                'status',
                'estimated_time',
                'due_date',
                'due_time',
            ]);

            if (array_key_exists('due_date', $updateData)) {
                $updateData['due_date'] = $updateData['due_date']
                    ? Carbon::parse($updateData['due_date'])->toDateString()
                    : null;
            }

            if (array_key_exists('due_time', $updateData)) {
                $updateData['due_time'] = $updateData['due_time']
                    ? Carbon::parse($updateData['due_time'])->format('H:i')
                    : null;
            }

            $task->update($updateData);

            return response()->json([
                'success' => true,
                'message' => 'Task updated successfully',
                'data' => $task,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update task',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Delete a task
     */
    public function deleteTask(Request $request, $id)
    {
        try {
            $userId = Auth::id();

            if (!is_numeric($id) || (int)$id <= 0) {
                return response()->json([
                    'success' => false,
                    'message' => 'Task not found or invalid ID',
                ], 404);
            }
            
            $task = Task::where('id', $id)->first();

            if (!$task) {
                return response()->json([
                    'success' => false,
                    'message' => 'Task not found',
                ], 404);
            }

            if ($task->source !== 'manual') {
                return response()->json([
                    'success' => false,
                    'message' => 'This task is locked and cannot be deleted',
                ], 403);
            }

            $task->delete();

            return response()->json([
                'success' => true,
                'message' => 'Task deleted successfully',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete task',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    private function getAdminEventsToday($userId, $deptId)
    {
        $today     = Carbon::today();
        $dayOfWeek = (int) $today->dayOfWeek; // 0=Sun,1=Mon,...,6=Sat
        $isWeekday = in_array($dayOfWeek, [1, 2, 3, 4, 5]);

        return ScheduledEvent::visibleToUser($userId, $deptId)
            ->with(['rsvps' => fn($q) => $q->where('user_id', $userId)])
            ->where('event_date', '<=', $today)
            ->where(function ($q) use ($today, $dayOfWeek, $isWeekday) {
                // One-time: exactly today
                $q->where(function ($inner) use ($today) {
                    $inner->where('recurrence_type', 'none')
                          ->whereDate('event_date', $today);
                });
                // Daily: every day
                $q->orWhere('recurrence_type', 'daily');
                // Weekdays: Mon–Fri
                if ($isWeekday) {
                    $q->orWhere('recurrence_type', 'weekdays');
                }
                // Weekly: current day is in recurrence_days JSON array
                $q->orWhere(function ($inner) use ($dayOfWeek) {
                    $inner->where('recurrence_type', 'weekly')
                          ->whereJsonContains('recurrence_days', $dayOfWeek);
                });
            })
            ->orderBy('start_time', 'asc')
            ->get()
            ->map(function ($e) {
                $rsvp        = $e->rsvps->first();
                $isRecurring = !in_array($e->recurrence_type, [null, 'none']);

                if (!$rsvp) {
                    $rsvpStatus = 'pending';
                } elseif ($isRecurring) {
                    // For recurring events only today's response counts;
                    // a response from a previous occurrence means pending again.
                    $rsvpStatus = ($rsvp->responded_at && Carbon::parse($rsvp->responded_at)->isToday())
                        ? $rsvp->response
                        : 'pending';
                } else {
                    $rsvpStatus = $rsvp->response;
                }

                return [
                'id'                   => 'admin_' . $e->id,
                'scheduled_event_id'   => $e->id,
                'rsvp_status'          => $rsvpStatus,
                'rsvp_required'        => true,
                'title'                => $e->title,
                'description'          => $e->description,
                'type'                 => $e->type,
                'event_date'           => $e->event_date?->toDateString(),
                'start_time'           => $e->start_time,
                'end_time'             => $e->end_time,
                'formatted_start_time' => $e->formatted_start_time,
                'formatted_end_time'   => $e->formatted_end_time,
                'location'             => $e->location,
                'source'               => 'admin',
                'target_type'          => $e->target_type,
                'recurrence_type'      => $e->recurrence_type ?? 'none',
                'department'           => $e->department
                    ? ['id' => $e->department->id, 'name' => $e->department->name]
                    : null,
                ];
            });
    }
}
