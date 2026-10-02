<?php

namespace App\Http\Controllers\Api\Studio;

use App\Http\Controllers\Controller;
use App\Models\StudioPostMetricDaily;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StudioPerformanceController extends Controller
{
    public function overview(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess();

        $from = $request->string('from_date')->toString();
        $to = $request->string('to_date')->toString();

        $metrics = StudioPostMetricDaily::query()
            ->when($from !== '', fn ($q) => $q->whereDate('metric_date', '>=', $from))
            ->when($to !== '', fn ($q) => $q->whereDate('metric_date', '<=', $to));

        $totals = (clone $metrics)
            ->selectRaw('SUM(impressions) as impressions, SUM(reach) as reach, SUM(views) as views, SUM(likes) as likes, SUM(comments) as comments, SUM(shares) as shares, SUM(clicks) as clicks, AVG(engagement_rate) as engagement_rate')
            ->first();

        $byPlatform = (clone $metrics)
            ->join('studio_content_items', 'studio_post_metrics_daily.studio_content_item_id', '=', 'studio_content_items.id')
            ->select('studio_content_items.platform')
            ->selectRaw('SUM(studio_post_metrics_daily.impressions) as impressions')
            ->selectRaw('SUM(studio_post_metrics_daily.reach) as reach')
            ->selectRaw('SUM(studio_post_metrics_daily.views) as views')
            ->selectRaw('SUM(studio_post_metrics_daily.likes + studio_post_metrics_daily.comments + studio_post_metrics_daily.shares) as engagements')
            ->groupBy('studio_content_items.platform')
            ->orderByDesc('impressions')
            ->get();

        return response()->json([
            'totals' => [
                'impressions' => (int) ($totals->impressions ?? 0),
                'reach' => (int) ($totals->reach ?? 0),
                'views' => (int) ($totals->views ?? 0),
                'likes' => (int) ($totals->likes ?? 0),
                'comments' => (int) ($totals->comments ?? 0),
                'shares' => (int) ($totals->shares ?? 0),
                'clicks' => (int) ($totals->clicks ?? 0),
                'engagement_rate' => round((float) ($totals->engagement_rate ?? 0), 2),
            ],
            'by_platform' => $byPlatform,
        ]);
    }

    public function trends(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess();

        $days = max(7, min(90, $request->integer('days', 30)));
        $fromDate = now()->subDays($days - 1)->toDateString();

        $rows = StudioPostMetricDaily::query()
            ->whereDate('metric_date', '>=', $fromDate)
            ->select('metric_date')
            ->selectRaw('SUM(impressions) as impressions')
            ->selectRaw('SUM(reach) as reach')
            ->selectRaw('SUM(views) as views')
            ->selectRaw('SUM(likes + comments + shares) as engagements')
            ->groupBy('metric_date')
            ->orderBy('metric_date')
            ->get();

        return response()->json(['rows' => $rows]);
    }

    public function topContent(Request $request): JsonResponse
    {
        $this->authorizeStudioAccess();

        $limit = max(5, min(50, $request->integer('limit', 10)));

        $rows = DB::table('studio_post_metrics_daily as m')
            ->join('studio_content_items as c', 'm.studio_content_item_id', '=', 'c.id')
            ->select('c.id', 'c.title', 'c.platform', 'c.content_type', 'c.status')
            ->selectRaw('SUM(m.impressions) as impressions')
            ->selectRaw('SUM(m.views) as views')
            ->selectRaw('SUM(m.likes + m.comments + m.shares) as engagements')
            ->groupBy('c.id', 'c.title', 'c.platform', 'c.content_type', 'c.status')
            ->orderByDesc('engagements')
            ->limit($limit)
            ->get();

        return response()->json(['rows' => $rows]);
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $this->authorizeStudioAccess();

        $days = max(7, min(90, $request->integer('days', 30)));
        $fromDate = now()->subDays($days - 1)->toDateString();

        $rows = StudioPostMetricDaily::query()
            ->whereDate('metric_date', '>=', $fromDate)
            ->select('metric_date')
            ->selectRaw('SUM(impressions) as impressions')
            ->selectRaw('SUM(reach) as reach')
            ->selectRaw('SUM(views) as views')
            ->selectRaw('SUM(likes) as likes')
            ->selectRaw('SUM(comments) as comments')
            ->selectRaw('SUM(shares) as shares')
            ->selectRaw('SUM(clicks) as clicks')
            ->selectRaw('AVG(engagement_rate) as engagement_rate')
            ->groupBy('metric_date')
            ->orderBy('metric_date')
            ->get();

        $filename = 'studio-performance-' . now()->format('Ymd-His') . '.csv';

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Date', 'Impressions', 'Reach', 'Views', 'Likes', 'Comments', 'Shares', 'Clicks', 'Engagement Rate']);
            foreach ($rows as $row) {
                fputcsv($out, [
                    $row->metric_date,
                    (int) $row->impressions,
                    (int) $row->reach,
                    (int) $row->views,
                    (int) $row->likes,
                    (int) $row->comments,
                    (int) $row->shares,
                    (int) $row->clicks,
                    round((float) $row->engagement_rate, 2),
                ]);
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv']);
    }

    private function authorizeStudioAccess(): void
    {
        $user = Auth::user();

        if (! $user) {
            abort(401, 'Unauthenticated.');
        }

        abort_unless(
            $user->hasPermission('studio.view')
            || $user->hasPermission('studio.manage')
            || $user->hasPermission('studio.publish'),
            403,
            'Unauthorized.'
        );
    }
}
