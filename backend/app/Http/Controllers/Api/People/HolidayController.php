<?php

namespace App\Http\Controllers\Api\People;

use App\Http\Controllers\Controller;
use App\Models\Holiday;
use Illuminate\Http\Request;

class HolidayController extends Controller
{
    public function index(Request $request)
    {
        $year = $request->query('year', now()->year);
        
        $holidays = Holiday::where('is_active', true)
            ->whereYear('date', $year)
            ->orderBy('date')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $holidays->map(function ($holiday) {
                return [
                    'id' => $holiday->id,
                    'name' => $holiday->name,
                    'date' => $holiday->date->format('Y-m-d'),
                    'type' => $holiday->type,
                    'description' => $holiday->description,
                    'is_recurring' => $holiday->is_recurring ?? false,
                ];
            }),
        ]);
    }

    public function upcoming()
    {
        $holidays = Holiday::where('is_active', true)
            ->whereDate('date', '>=', now()->startOfDay())
            ->orderBy('date')
            ->limit(10)
            ->get();

        return response()->json([
            'success' => true,
            'data' => $holidays->map(function ($holiday) {
                return [
                    'id' => $holiday->id,
                    'name' => $holiday->name,
                    'date' => $holiday->date->format('Y-m-d'),
                    'type' => $holiday->type,
                    'description' => $holiday->description,
                ];
            }),
        ]);
    }

    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'date' => 'required|date',
            'type' => 'required|string|max:100',
            'description' => 'nullable|string',
            'is_recurring' => 'boolean',
        ]);

        $holiday = Holiday::create([
            'name' => $request->name,
            'date' => $request->date,
            'type' => $request->type,
            'description' => $request->description,
            'is_recurring' => $request->is_recurring ?? false,
            'is_active' => true,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Holiday created successfully',
            'data' => [
                'id' => $holiday->id,
                'name' => $holiday->name,
                'date' => $holiday->date->format('Y-m-d'),
                'type' => $holiday->type,
                'description' => $holiday->description,
                'is_recurring' => $holiday->is_recurring ?? false,
            ],
        ]);
    }

    public function update(Request $request, $id)
    {
        $holiday = Holiday::findOrFail($id);

        $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'date' => 'sometimes|required|date',
            'type' => 'sometimes|required|string|max:100',
            'description' => 'nullable|string',
            'is_recurring' => 'sometimes|boolean',
        ]);

        $holiday->update($request->only(['name', 'date', 'type', 'description', 'is_recurring']));

        return response()->json([
            'success' => true,
            'message' => 'Holiday updated successfully',
            'data' => [
                'id' => $holiday->id,
                'name' => $holiday->name,
                'date' => $holiday->date->format('Y-m-d'),
                'type' => $holiday->type,
                'description' => $holiday->description,
                'is_recurring' => $holiday->is_recurring ?? false,
            ],
        ]);
    }

    public function destroy($id)
    {
        $holiday = Holiday::findOrFail($id);
        $holiday->delete();

        return response()->json([
            'success' => true,
            'message' => 'Holiday deleted successfully',
        ]);
    }
}
