<?php

namespace App\Http\Controllers\Api\People;

use App\Http\Controllers\Controller;
use App\Models\LeaveRequest;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class LeaveRequestController extends Controller
{
    public function index()
    {
        $requests = LeaveRequest::with('user')
            ->latest()
            ->get();

        return response()->json([
            'success' => true,
            'data' => $requests->map(function ($request) {
                return $this->formatRequest($request);
            }),
        ]);
    }

    public function store(Request $request)
    {
        $request->validate([
            'type' => 'required|string|max:255',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'reason' => 'nullable|string',
        ]);

        $start = now()->parse($request->start_date)->startOfDay();
        $end = now()->parse($request->end_date)->startOfDay();
        $days = $start->diffInDays($end) + 1;

        $leave = LeaveRequest::create([
            'user_id' => auth()->id(),
            'type' => $request->type,
            'start_date' => $start,
            'end_date' => $end,
            'days' => $days,
            'status' => 'pending',
            'reason' => $request->reason,
        ]);

        $leave->load('user');

        return response()->json([
            'success' => true,
            'message' => 'Leave request submitted',
            'data' => $this->formatRequest($leave),
        ], 201);
    }

    public function update(Request $request, string $id)
    {
        $leave = LeaveRequest::with('user')->findOrFail($id);

        $currentUser = auth()->user();
        $isManager = $currentUser && $currentUser->hasPermission('leave.approve');
        $isOwner = $leave->user_id === auth()->id();

        if (!$isOwner && !$isManager) {
            return response()->json([
                'success' => false,
                'message' => 'You do not have permission to update this leave request.',
            ], 403);
        }

        $request->validate([
            'type' => 'sometimes|required|string|max:255',
            'start_date' => 'sometimes|required|date',
            'end_date' => 'sometimes|required|date|after_or_equal:start_date',
            'status' => ['sometimes', 'required', Rule::in(['pending', 'approved', 'rejected'])],
            'reason' => 'nullable|string',
        ]);

        if (!$isManager && $leave->status !== 'pending') {
            return response()->json([
                'success' => false,
                'message' => 'Only managers can modify approved or rejected requests.',
            ], 403);
        }

        if ($request->has('status') && !$isManager) {
            return response()->json([
                'success' => false,
                'message' => 'Only managers can approve or reject leave requests.',
            ], 403);
        }

        $data = $request->only(['type', 'start_date', 'end_date', 'status', 'reason']);

        if ($request->has('start_date') || $request->has('end_date')) {
            $start = now()->parse($data['start_date'] ?? $leave->start_date)->startOfDay();
            $end = now()->parse($data['end_date'] ?? $leave->end_date)->startOfDay();
            $data['days'] = $start->diffInDays($end) + 1;
        }

        $leave->update($data);
        $leave->refresh();
        $leave->load('user');

        return response()->json([
            'success' => true,
            'message' => 'Leave request updated',
            'data' => $this->formatRequest($leave),
        ]);
    }

    private function formatRequest(LeaveRequest $request)
    {
        return [
            'id' => $request->id,
            'employee_id' => $request->user_id,
            'name' => $request->user?->name,
            'avatar' => $this->generateInitials($request->user?->name ?? ''),
            'avatar_url' => $request->user?->avatar ? url('storage/avatars/' . basename($request->user->avatar)) : null,
            'type' => $request->type,
            'start_date' => $request->start_date,
            'end_date' => $request->end_date,
            'days' => $request->days,
            'status' => $request->status,
            'reason' => $request->reason,
            'created_at' => $request->created_at,
        ];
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
}
