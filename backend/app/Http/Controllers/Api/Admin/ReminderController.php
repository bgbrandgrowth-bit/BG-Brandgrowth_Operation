<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Reminder;
use Illuminate\Http\Request;

class ReminderController extends Controller
{
    /**
     * List all reminders (admin: all, user: published & active & targeted).
     */
    public function index(Request $request)
    {
        $user = $request->user();
        $isAdmin = $user->hasRole('admin') || $user->hasRole('super-admin');

        $query = Reminder::with('creator:id,name,avatar');

        if (!$isAdmin) {
            $userRoles = $user->roles->pluck('slug')->toArray();

            $query->where('is_published', true)
                  ->where('is_active', true)
                  ->where(function ($q) use ($user, $userRoles) {
                      $q->where('target', 'all')
                        ->orWhere(function ($q2) use ($user) {
                            $q2->where('target', 'user')
                               ->where('target_value', (string) $user->id);
                        })
                        ->orWhere(function ($q2) use ($userRoles) {
                            $q2->where('target', 'role')
                               ->whereIn('target_value', $userRoles);
                        });
                  });
        }

        $reminders = $query->orderBy('created_at', 'desc')->get();

        return response()->json([
            'success' => true,
            'data'    => $reminders,
        ]);
    }

    /**
     * Create a new reminder.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'title'        => 'required|string|max:255',
            'body'         => 'required|string',
            'type'         => 'nullable|string|in:checkin,birthday,custom,public,urgent',
            'target'       => 'nullable|string|in:all,role,user',
            'target_value' => 'nullable|string|max:100',
            'scheduled_at' => 'nullable|date',
            'is_active'    => 'nullable|boolean',
            'is_published' => 'nullable|boolean',
        ]);

        $reminder = Reminder::create(array_merge($validated, [
            'type'         => $validated['type'] ?? 'custom',
            'target'       => $validated['target'] ?? 'all',
            'is_active'    => $validated['is_active'] ?? true,
            'is_published' => $validated['is_published'] ?? false,
            'created_by'   => $request->user()->id,
        ]));

        $reminder->load('creator:id,name,avatar');

        return response()->json([
            'success' => true,
            'message' => 'Reminder created successfully.',
            'data'    => $reminder,
        ], 201);
    }

    /**
     * Show a single reminder.
     */
    public function show(Request $request, int $id)
    {
        $reminder = Reminder::with('creator:id,name,avatar')->findOrFail($id);

        return response()->json([
            'success' => true,
            'data'    => $reminder,
        ]);
    }

    /**
     * Update a reminder.
     */
    public function update(Request $request, int $id)
    {
        $reminder = Reminder::findOrFail($id);

        $validated = $request->validate([
            'title'        => 'sometimes|required|string|max:255',
            'body'         => 'sometimes|required|string',
            'type'         => 'nullable|string|in:checkin,birthday,custom,public,urgent',
            'target'       => 'nullable|string|in:all,role,user',
            'target_value' => 'nullable|string|max:100',
            'scheduled_at' => 'nullable|date',
            'is_active'    => 'nullable|boolean',
            'is_published' => 'nullable|boolean',
        ]);

        $reminder->update($validated);
        $reminder->load('creator:id,name,avatar');

        return response()->json([
            'success' => true,
            'message' => 'Reminder updated successfully.',
            'data'    => $reminder,
        ]);
    }

    /**
     * Toggle publish status.
     */
    public function publish(Request $request, int $id)
    {
        $reminder = Reminder::findOrFail($id);
        $reminder->update(['is_published' => !$reminder->is_published]);

        return response()->json([
            'success' => true,
            'message' => $reminder->is_published ? 'Reminder published.' : 'Reminder unpublished.',
            'data'    => $reminder,
        ]);
    }

    /**
     * Delete a reminder.
     */
    public function destroy(int $id)
    {
        $reminder = Reminder::findOrFail($id);
        $reminder->delete();

        return response()->json([
            'success' => true,
            'message' => 'Reminder deleted.',
        ]);
    }
}
