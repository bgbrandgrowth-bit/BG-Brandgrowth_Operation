<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use App\Models\EventRsvp;
use App\Models\ScheduledEvent;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;

class ScheduledEventController extends Controller
{
    // ──────────────────────────────────────────────
    //  ADMIN: full CRUD
    // ──────────────────────────────────────────────

    /** GET /admin/scheduled-events */
    public function adminIndex(Request $request)
    {
        $events = ScheduledEvent::with(['department:id,name', 'creator:id,name', 'targetUser:id,name'])
            ->withCount([
                'rsvps as rsvp_accepted' => fn($q) => $q->where('response', 'accepted'),
                'rsvps as rsvp_declined' => fn($q) => $q->where('response', 'declined'),
                'rsvps as rsvp_pending'  => fn($q) => $q->where('response', 'pending'),
            ])
            ->orderBy('event_date', 'asc')
            ->orderBy('start_time', 'asc')
            ->get()
            ->map(fn($e) => $this->format($e));

        return response()->json(['success' => true, 'data' => $events]);
    }

    /** POST /admin/scheduled-events */
    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'title'           => 'required|string|max:255',
            'description'     => 'nullable|string',
            'type'            => 'nullable|string|max:50',
            'event_date'      => 'required|date',
            'start_time'      => 'required|date_format:H:i,H:i:s',
            'end_time'        => 'nullable|date_format:H:i,H:i:s|after:start_time',
            'location'        => 'nullable|string|max:255',
            'target_type'     => 'required|string|max:50',
            'department_id'   => 'nullable|integer|exists:departments,id',
            'target_user_id'  => 'nullable|integer|exists:users,id',
            'is_active'       => 'boolean',
            'recurrence_type' => 'nullable|string|max:50',
            'recurrence_days' => 'nullable|array',
            'recurrence_days.*' => 'integer|between:0,6',
        ]);

        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => $v->errors()->first()], 422);
        }

        $recurrenceType = $request->recurrence_type ?? 'none';

        $event = ScheduledEvent::create([
            'title'           => $request->title,
            'description'     => $request->description,
            'type'            => $request->type ?? 'meeting',
            'event_date'      => $request->event_date,
            'start_time'      => $request->start_time,
            'end_time'        => $request->end_time,
            'location'        => $request->location,
            'target_type'     => $request->target_type,
            'department_id'   => $request->target_type === 'department' ? $request->department_id : null,
            'target_user_id'  => $request->target_type === 'user' ? $request->target_user_id : null,
            'created_by'      => Auth::id(),
            'is_active'       => $request->boolean('is_active', true),
            'recurrence_type' => $recurrenceType,
            'recurrence_days' => $recurrenceType === 'weekly' ? $request->recurrence_days : null,
        ]);

        $event->load(['department:id,name', 'creator:id,name', 'targetUser:id,name']);

        return response()->json(['success' => true, 'data' => $this->format($event)], 201);
    }

    /** PUT /admin/scheduled-events/{id} */
    public function update(Request $request, $id)
    {
        $event = ScheduledEvent::findOrFail($id);

        $v = Validator::make($request->all(), [
            'title'           => 'sometimes|required|string|max:255',
            'description'     => 'nullable|string',
            'type'            => 'nullable|string|max:50',
            'event_date'      => 'nullable|date',
            'start_time'      => 'nullable|date_format:H:i,H:i:s',
            'end_time'        => 'nullable|date_format:H:i,H:i:s',
            'location'        => 'nullable|string|max:255',
            'target_type'     => 'nullable|string|max:50',
            'department_id'   => 'nullable|integer|exists:departments,id',
            'target_user_id'  => 'nullable|integer|exists:users,id',
            'is_active'       => 'boolean',
            'recurrence_type' => 'nullable|string|max:50',
            'recurrence_days' => 'nullable|array',
            'recurrence_days.*' => 'integer|between:0,6',
        ]);

        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => $v->errors()->first()], 422);
        }

        $targetType     = $request->target_type ?? $event->target_type;
        $recurrenceType = $request->recurrence_type ?? $event->recurrence_type ?? 'none';

        $event->update([
            'title'           => $request->title          ?? $event->title,
            'description'     => $request->has('description') ? $request->description : $event->description,
            'type'            => $request->type           ?? $event->type,
            'event_date'      => $request->event_date     ?? $event->event_date,
            'start_time'      => $request->start_time     ?? $event->start_time,
            'end_time'        => $request->has('end_time') ? $request->end_time : $event->end_time,
            'location'        => $request->has('location') ? $request->location : $event->location,
            'target_type'     => $targetType,
            'department_id'   => $targetType === 'department' ? ($request->department_id ?? $event->department_id) : null,
            'target_user_id'  => $targetType === 'user' ? ($request->target_user_id ?? $event->target_user_id) : null,
            'is_active'       => $request->has('is_active') ? $request->boolean('is_active') : $event->is_active,
            'recurrence_type' => $recurrenceType,
            'recurrence_days' => $recurrenceType === 'weekly'
                ? ($request->has('recurrence_days') ? $request->recurrence_days : $event->recurrence_days)
                : null,
        ]);

        $event->load(['department:id,name', 'creator:id,name', 'targetUser:id,name']);

        return response()->json(['success' => true, 'data' => $this->format($event)]);
    }

    /** DELETE /admin/scheduled-events/{id} */
    public function destroy($id)
    {
        ScheduledEvent::findOrFail($id)->delete();
        return response()->json(['success' => true, 'message' => 'Event deleted']);
    }

    // ──────────────────────────────────────────────
    //  Helpers
    // ──────────────────────────────────────────────

    // ──────────────────────────────────────────────
    //  USER: RSVP
    // ──────────────────────────────────────────────

    /** GET /work/events/pending-rsvps */
    public function pendingRsvps(Request $request)
    {
        $userId    = Auth::id();
        $user      = Auth::user();
        $deptId    = $user->department_id ?? null;
        $today     = Carbon::today();
        $dayOfWeek = (int) $today->dayOfWeek; // 0=Sun … 6=Sat
        $isWeekday = in_array($dayOfWeek, [1, 2, 3, 4, 5]);

        // Fetch all active events visible to this user that occur today
        // (either today's one-time, a recurring occurrence today, or a future one-time)
        $candidates = ScheduledEvent::visibleToUser($userId, $deptId)
            ->where('is_active', true)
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
                // Weekly: today's day-of-week is in recurrence_days
                $q->orWhere(function ($inner) use ($dayOfWeek) {
                    $inner->where('recurrence_type', 'weekly')
                          ->whereJsonContains('recurrence_days', $dayOfWeek);
                });
            })
            ->with(['rsvps' => fn($q) => $q->where('user_id', $userId)])
            ->orderBy('event_date', 'asc')
            ->orderBy('start_time', 'asc')
            ->get();

        // Also include future one-time events that haven't been answered yet
        $futureOneTime = ScheduledEvent::visibleToUser($userId, $deptId)
            ->where('is_active', true)
            ->where('recurrence_type', 'none')
            ->where('event_date', '>', $today)
            ->whereDoesntHave('rsvps', fn($q) =>
                $q->where('user_id', $userId)->whereIn('response', ['accepted', 'declined'])
            )
            ->orderBy('event_date', 'asc')
            ->orderBy('start_time', 'asc')
            ->get();

        // For today's occurrences, only keep those not yet answered *today*
        // (for recurring events a past week's RSVP does not count)
        $pending = $candidates->filter(function ($e) {
            $rsvp       = $e->rsvps->first();
            $isRecurring = !in_array($e->recurrence_type, [null, 'none']);

            if (!$rsvp) {
                return true; // Never answered
            }
            if ($isRecurring) {
                // Recurring: only counts as answered if responded_at is today
                return !($rsvp->responded_at
                    && Carbon::parse($rsvp->responded_at)->isToday()
                    && in_array($rsvp->response, ['accepted', 'declined']));
            }
            // One-time: answered = not pending
            return !in_array($rsvp->response, ['accepted', 'declined']);
        });

        $all = $pending->concat($futureOneTime)->unique('id')->sortBy('event_date')->values();

        $result = $all->map(fn($e) => [
            'id'                   => $e->id,
            'title'                => $e->title,
            'description'          => $e->description,
            'type'                 => $e->type,
            'event_date'           => $e->event_date?->toDateString(),
            'start_time'           => $e->start_time,
            'end_time'             => $e->end_time,
            'formatted_start_time' => $e->formatted_start_time,
            'formatted_end_time'   => $e->formatted_end_time,
            'location'             => $e->location,
        ]);

        return response()->json(['success' => true, 'data' => $result]);
    }

    /** POST /work/events/{id}/rsvp */
    public function rsvp(Request $request, $id)
    {
        $v = Validator::make($request->all(), [
            'response' => 'required|in:accepted,declined',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => $v->errors()->first()], 422);
        }

        $userId = Auth::id();
        ScheduledEvent::findOrFail($id);

        EventRsvp::updateOrCreate(
            ['scheduled_event_id' => $id, 'user_id' => $userId],
            ['response' => $request->response, 'responded_at' => now()]
        );

        return response()->json(['success' => true, 'message' => 'Response recorded']);
    }

    private function format(ScheduledEvent $e): array
    {
        return [
            'id'              => $e->id,
            'title'           => $e->title,
            'description'     => $e->description,
            'type'            => $e->type,
            'event_date'      => $e->event_date?->toDateString(),
            'start_time'      => $e->start_time,
            'end_time'        => $e->end_time,
            'formatted_start_time' => $e->formatted_start_time,
            'formatted_end_time'   => $e->formatted_end_time,
            'location'        => $e->location,
            'target_type'     => $e->target_type,
            'department_id'   => $e->department_id,
            'department'      => $e->department ? ['id' => $e->department->id, 'name' => $e->department->name] : null,
            'target_user_id'  => $e->target_user_id,
            'target_user'     => $e->targetUser ? ['id' => $e->targetUser->id, 'name' => $e->targetUser->name] : null,
            'created_by'      => $e->created_by,
            'creator'         => $e->creator ? ['id' => $e->creator->id, 'name' => $e->creator->name] : null,
            'is_active'       => $e->is_active,
            'recurrence_type' => $e->recurrence_type ?? 'none',
            'recurrence_days' => $e->recurrence_days ?? [],
            'created_at'      => $e->created_at?->toDateTimeString(),
            'rsvp_accepted'   => $e->rsvp_accepted ?? 0,
            'rsvp_declined'   => $e->rsvp_declined ?? 0,
            'rsvp_pending'    => $e->rsvp_pending ?? 0,
        ];
    }

    /** GET /admin/scheduled-events/{id}/rsvps */
    public function adminRsvps(Request $request, $id)
    {
        $event = ScheduledEvent::findOrFail($id);

        $usersQuery = User::select('id', 'name', 'email', 'department_id')
            ->where('is_active', true);

        if ($event->target_type === 'department') {
            $usersQuery->where('department_id', $event->department_id);
        } elseif ($event->target_type === 'user') {
            $usersQuery->where('id', $event->target_user_id);
        }

        $users = $usersQuery->get();

        $rsvps = EventRsvp::where('scheduled_event_id', $id)
            ->get()
            ->keyBy('user_id');

        $result = $users->map(fn($u) => [
            'id'           => $u->id,
            'name'         => $u->name,
            'email'        => $u->email,
            'response'     => $rsvps->get($u->id)?->response ?? 'pending',
            'responded_at' => $rsvps->get($u->id)?->responded_at?->toDateTimeString(),
        ])->sortBy('name')->values();

        $summary = [
            'accepted' => $result->where('response', 'accepted')->count(),
            'declined' => $result->where('response', 'declined')->count(),
            'pending'  => $result->where('response', 'pending')->count(),
            'total'    => $result->count(),
        ];

        return response()->json(['success' => true, 'data' => $result, 'summary' => $summary]);
    }
}
