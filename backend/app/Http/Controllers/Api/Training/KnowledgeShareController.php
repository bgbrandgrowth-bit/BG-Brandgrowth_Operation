<?php

namespace App\Http\Controllers\Api\Training;

use App\Http\Controllers\Controller;
use App\Models\KnowledgeShare;
use App\Models\KnowledgeShareKpiSetting;
use App\Services\TelegramService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;

class KnowledgeShareController extends Controller
{
    // ── List all knowledge shares ─────────────────────────────────────────────

    public function index(Request $request)
    {
        $query = KnowledgeShare::with('user:id,name,avatar,position,department')
            ->orderByDesc('created_at');

        if ($request->filled('category') && $request->category !== 'All') {
            $query->where('category', $request->category);
        }

        if ($request->filled('search')) {
            $q = $request->search;
            $query->where(function ($sub) use ($q) {
                $sub->where('title', 'like', "%{$q}%")
                    ->orWhere('summary', 'like', "%{$q}%")
                    ->orWhere('key_takeaways', 'like', "%{$q}%");
            });
        }

        if ($request->filled('week') && $request->filled('year')) {
            $query->forWeek((int) $request->week, (int) $request->year);
        }

        if ($request->filled('month') && $request->filled('year')) {
            $query->whereMonth('created_at', (int) $request->month)
                  ->whereYear('created_at', (int) $request->year);
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->date_from);
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->date_to);
        }

        $shares = $query->get();

        return response()->json($shares);
    }

    // ── Show single share ─────────────────────────────────────────────────────

    public function show(KnowledgeShare $knowledgeShare)
    {
        $knowledgeShare->increment('views');
        $knowledgeShare->load('user:id,name,avatar,position,department');
        return response()->json($knowledgeShare);
    }

    // ── Upload new knowledge share ────────────────────────────────────────────

    public function store(Request $request)
    {
        $validated = $request->validate([
            'title'          => 'required|string|max:255',
            'summary'        => 'required|string|min:10|max:2000',
            'key_takeaways'  => 'required|string|max:5000',
            'category'       => 'nullable|string|max:100',
            'tags'           => 'nullable|array',
            'tags.*'         => 'string|max:50',
            'external_url'   => 'nullable|url|max:500',
            'file'           => 'nullable|file|max:51200', // 50 MB
        ]);

        $userId      = Auth::id();
        $now         = Carbon::now();
        $weekNumber  = (int) $now->isoWeek();
        $year        = (int) $now->isoWeekYear();

        // Handle file upload
        $filePath = null;
        $fileName = null;
        $fileSize = null;
        $fileType = null;

        if ($request->hasFile('file')) {
            $file     = $request->file('file');
            $fileName = $file->getClientOriginalName();
            $fileSize = $this->formatFileSize($file->getSize());
            $ext      = strtolower($file->getClientOriginalExtension());
            $fileType = $this->resolveFileType($ext);
            $filePath = $file->store("knowledge-shares/{$userId}", 'public');
        }

        $share = KnowledgeShare::create([
            'user_id'        => $userId,
            'title'          => $validated['title'],
            'summary'        => $validated['summary'] ?? null,
            'key_takeaways'  => $validated['key_takeaways'] ?? null,
            'category'       => $validated['category'] ?? 'General',
            'file_path'      => $filePath,
            'file_name'      => $fileName,
            'file_size'      => $fileSize,
            'file_type'      => $fileType,
            'external_url'   => $validated['external_url'] ?? null,
            'tags'           => $validated['tags'] ?? [],
            'week_number'    => $weekNumber,
            'year'           => $year,
        ]);

        $share->load('user:id,name,avatar,position,department');

        // Notify Telegram group
        try {
            (new TelegramService())->notifyKnowledgeShare(
                $share->user->name ?? 'Someone',
                $share->title,
                $share->category ?? 'General',
                $share->external_url ?? 'No link provided'
            );
        } catch (\Throwable $e) {
            // Non-blocking — log and continue
            \Illuminate\Support\Facades\Log::error('Telegram notification failed: ' . $e->getMessage());
        }

        return response()->json([
            'message' => 'Knowledge share uploaded successfully.',
            'share'   => $share,
        ], 201);
    }

    // ── Update own knowledge share ────────────────────────────────────────────

    public function update(Request $request, KnowledgeShare $knowledgeShare)
    {
        $user = Auth::user();
        $canModerate = $user && method_exists($user, 'hasRole') && ($user->hasRole('admin') || $user->hasRole('super_admin') || $user->hasRole('manager') || (method_exists($user, 'hasPermission') && $user->hasPermission('training.manage')));
        if ($knowledgeShare->user_id !== Auth::id() && !$canModerate) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $validated = $request->validate([
            'title'         => 'sometimes|required|string|max:255',
            'summary'       => 'sometimes|required|string|min:10|max:2000',
            'key_takeaways' => 'sometimes|required|string|max:5000',
            'category'      => 'nullable|string|max:100',
            'tags'          => 'nullable|array',
            'tags.*'        => 'string|max:50',
            'external_url'  => 'nullable|url|max:500',
        ]);

        $knowledgeShare->update($validated);
        $knowledgeShare->load('user:id,name,avatar,position,department');

        return response()->json($knowledgeShare);
    }

    // ── Delete own knowledge share ────────────────────────────────────────────

    public function destroy(KnowledgeShare $knowledgeShare)
    {
        $user = Auth::user();
        $canModerate = $user && method_exists($user, 'hasRole') && ($user->hasRole('admin') || $user->hasRole('super_admin') || $user->hasRole('manager') || (method_exists($user, 'hasPermission') && $user->hasPermission('training.manage')));
        if ($knowledgeShare->user_id !== Auth::id() && !$canModerate) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        if ($knowledgeShare->file_path) {
            Storage::disk('public')->delete($knowledgeShare->file_path);
        }

        $knowledgeShare->delete();

        return response()->json(['message' => 'Deleted successfully.']);
    }

    // ── KPI: current user's upload progress for a given week ─────────────────

    public function myKpi(Request $request)
    {
        $userId     = Auth::id();
        $now        = Carbon::now();
        $weekNumber = (int) ($request->week ?? $now->isoWeek());
        $year       = (int) ($request->year ?? $now->isoWeekYear());
        $target     = KnowledgeShareKpiSetting::targetForUser($userId);
        $uploaded   = KnowledgeShare::where('user_id', $userId)
            ->forWeek($weekNumber, $year)
            ->count();

        // Weekly breakdown for the last 8 weeks
        $history = [];
        for ($i = 7; $i >= 0; $i--) {
            $date   = Carbon::now()->subWeeks($i);
            $wn     = (int) $date->isoWeek();
            $yr     = (int) $date->isoWeekYear();
            $cnt    = KnowledgeShare::where('user_id', $userId)->forWeek($wn, $yr)->count();
            $history[] = [
                'week'      => "W{$wn}",
                'week_num'  => $wn,
                'year'      => $yr,
                'count'     => $cnt,
                'target'    => $target,
                'met'       => $cnt >= $target,
            ];
        }

        return response()->json([
            'current_week'  => $weekNumber,
            'current_year'  => $year,
            'uploaded'      => $uploaded,
            'target'        => $target,
            'met'           => $uploaded >= $target,
            'percentage'    => $target > 0 ? min(100, round(($uploaded / $target) * 100)) : 0,
            'history'       => $history,
        ]);
    }

    // ── KPI overview: all users (admin use) ───────────────────────────────────

    public function kpiOverview(Request $request)
    {
        $now        = Carbon::now();
        $weekNumber = (int) ($request->week ?? $now->isoWeek());
        $year       = (int) ($request->year ?? $now->isoWeekYear());

        $users = \App\Models\User::where('is_active', true)
            ->select('id', 'name', 'avatar', 'position', 'department')
            ->get()
            ->map(function ($user) use ($weekNumber, $year) {
                $target   = KnowledgeShareKpiSetting::targetForUser($user->id);
                $uploaded = KnowledgeShare::where('user_id', $user->id)
                    ->forWeek($weekNumber, $year)
                    ->count();
                return [
                    'user'     => $user,
                    'uploaded' => $uploaded,
                    'target'   => $target,
                    'met'      => $uploaded >= $target,
                    'percent'  => $target > 0 ? min(100, round(($uploaded / $target) * 100)) : 0,
                ];
            });

        return response()->json([
            'week'  => $weekNumber,
            'year'  => $year,
            'users' => $users,
        ]);
    }

    // ── Toggle like ───────────────────────────────────────────────────────────

    public function toggleLike(KnowledgeShare $knowledgeShare)
    {
        $userId   = Auth::id();
        $existing = $knowledgeShare->likes()->where('user_id', $userId)->first();

        if ($existing) {
            $existing->delete();
            $liked = false;
        } else {
            $knowledgeShare->likes()->create(['user_id' => $userId]);
            $liked = true;
        }

        return response()->json([
            'liked'       => $liked,
            'likes_count' => $knowledgeShare->likes()->count(),
        ]);
    }

    // ── Increment download counter ────────────────────────────────────────────

    public function download(KnowledgeShare $knowledgeShare)
    {
        if (! $knowledgeShare->file_path) {
            return response()->json(['message' => 'No file attached.'], 404);
        }

        $knowledgeShare->increment('downloads');

        $url = Storage::disk('public')->url($knowledgeShare->file_path);

        return response()->json(['url' => $url, 'file_name' => $knowledgeShare->file_name]);
    }

    // ── Categories list ───────────────────────────────────────────────────────

    public function categories(Request $request)
    {
        $query = KnowledgeShare::query();

        if ($request->filled('search')) {
            $q = $request->search;
            $query->where(function ($sub) use ($q) {
                $sub->where('title', 'like', "%{$q}%")
                    ->orWhere('summary', 'like', "%{$q}%")
                    ->orWhere('key_takeaways', 'like', "%{$q}%");
            });
        }

        if ($request->filled('week') && $request->filled('year')) {
            $query->forWeek((int) $request->week, (int) $request->year);
        }

        if ($request->filled('month') && $request->filled('year')) {
            $query->whereMonth('created_at', (int) $request->month)
                  ->whereYear('created_at', (int) $request->year);
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->date_from);
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->date_to);
        }

        $cats = $query->selectRaw('category, count(*) as count')
            ->groupBy('category')
            ->orderByDesc('count')
            ->get();

        return response()->json($cats);
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    private function formatFileSize(int $bytes): string
    {
        if ($bytes >= 1073741824) return round($bytes / 1073741824, 1) . ' GB';
        if ($bytes >= 1048576)    return round($bytes / 1048576, 1) . ' MB';
        if ($bytes >= 1024)       return round($bytes / 1024, 0) . ' KB';
        return $bytes . ' B';
    }

    private function resolveFileType(string $ext): string
    {
        return match ($ext) {
            'pdf'                   => 'PDF',
            'mp4', 'mov', 'avi', 'webm' => 'Video',
            'xlsx', 'xls', 'csv'   => 'Excel',
            'docx', 'doc'          => 'Word',
            'pptx', 'ppt'          => 'PowerPoint',
            'jpg', 'jpeg', 'png', 'gif', 'webp' => 'Image',
            default                => strtoupper($ext) ?: 'File',
        };
    }
}
