<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\KnowledgeShareKpiSetting;
use App\Models\User;
use Illuminate\Http\Request;

class KnowledgeShareSettingController extends Controller
{
    // ── List settings for all users ───────────────────────────────────────────

    public function index()
    {
        $globalDefault = KnowledgeShareKpiSetting::whereNull('user_id')->first();

        $users = User::where('is_active', true)
            ->select('id', 'name', 'avatar', 'position', 'department')
            ->orderBy('name')
            ->get()
            ->map(function ($user) use ($globalDefault) {
                $setting = KnowledgeShareKpiSetting::where('user_id', $user->id)->first();
                return [
                    'user'             => $user,
                    'uploads_per_week' => $setting ? $setting->uploads_per_week : null, // null = uses global
                    'is_active'        => $setting ? $setting->is_active : true,
                    'notes'            => $setting ? $setting->notes : null,
                    'setting_id'       => $setting ? $setting->id : null,
                    'uses_default'     => ! $setting,
                ];
            });

        return response()->json([
            'global_default' => $globalDefault,
            'users'          => $users,
        ]);
    }

    // ── Get/create global default ─────────────────────────────────────────────

    public function globalDefault()
    {
        $setting = KnowledgeShareKpiSetting::whereNull('user_id')->firstOrCreate(
            ['user_id' => null],
            ['uploads_per_week' => 1, 'is_active' => true]
        );

        return response()->json($setting);
    }

    // ── Update global default ─────────────────────────────────────────────────

    public function updateGlobalDefault(Request $request)
    {
        $validated = $request->validate([
            'uploads_per_week' => 'required|integer|min:0|max:20',
            'is_active'        => 'boolean',
            'notes'            => 'nullable|string|max:500',
        ]);

        $setting = KnowledgeShareKpiSetting::updateOrCreate(
            ['user_id' => null],
            $validated
        );

        return response()->json($setting);
    }

    // ── Set KPI for a specific user ───────────────────────────────────────────

    public function upsertUser(Request $request, int $userId)
    {
        $user = User::findOrFail($userId);

        $validated = $request->validate([
            'uploads_per_week' => 'required|integer|min:0|max:20',
            'is_active'        => 'boolean',
            'notes'            => 'nullable|string|max:500',
        ]);

        $setting = KnowledgeShareKpiSetting::updateOrCreate(
            ['user_id' => $userId],
            $validated
        );

        return response()->json([
            'message' => "KPI setting updated for {$user->name}.",
            'setting' => $setting,
        ]);
    }

    // ── Reset user to global default (delete per-user override) ──────────────

    public function resetUser(int $userId)
    {
        KnowledgeShareKpiSetting::where('user_id', $userId)->delete();

        return response()->json(['message' => 'User KPI reset to global default.']);
    }

    // ── Bulk update ───────────────────────────────────────────────────────────

    public function bulkUpdate(Request $request)
    {
        $validated = $request->validate([
            'settings'                   => 'required|array',
            'settings.*.user_id'         => 'required|integer|exists:users,id',
            'settings.*.uploads_per_week'=> 'required|integer|min:0|max:20',
            'settings.*.is_active'       => 'boolean',
        ]);

        foreach ($validated['settings'] as $item) {
            KnowledgeShareKpiSetting::updateOrCreate(
                ['user_id' => $item['user_id']],
                array_diff_key($item, ['user_id' => null])
            );
        }

        return response()->json(['message' => 'Bulk update successful.']);
    }
}
