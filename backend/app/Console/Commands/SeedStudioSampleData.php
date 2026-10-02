<?php

namespace App\Console\Commands;

use App\Models\CrmClient;
use App\Models\StudioAsset;
use App\Models\StudioContentItem;
use App\Models\StudioPostMetricDaily;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class SeedStudioSampleData extends Command
{
    protected $signature = 'studio:seed-sample
        {--fresh : Delete existing studio sample data first}
        {--items=24 : Number of studio content items}
        {--assets=18 : Number of studio assets}
        {--days=30 : Number of metric days per content item}';

    protected $description = 'Generate realistic studio calendar, asset, publishing, and performance sample data.';

    public function handle(): int
    {
        $items = max(1, (int) $this->option('items'));
        $assets = max(1, (int) $this->option('assets'));
        $days = max(7, (int) $this->option('days'));

        if ($this->option('fresh')) {
            StudioPostMetricDaily::query()->delete();
            StudioContentItem::query()->delete();
            StudioAsset::query()->delete();
            $this->info('Existing studio data deleted.');
        }

        $users = User::query()->where('is_active', true)->whereDoesntHave('roles', fn ($q) => $q->where('slug', 'client'))->get();
        $clients = CrmClient::query()->limit(100)->get();

        if ($users->isEmpty()) {
            $this->error('No active non-client users found.');
            return self::FAILURE;
        }
        if ($clients->isEmpty()) {
            $this->error('No CRM clients found.');
            return self::FAILURE;
        }

        $titles = [
            'Product launch teaser', 'Client success spotlight', 'Feature update announcement',
            'Weekly marketing roundup', 'Behind the scenes reel', 'Campaign kickoff post',
            'Case study highlight', 'Audience Q&A story', 'Seasonal promotion banner',
            'Thought leadership carousel', 'Tutorial short video', 'Event recap highlights',
        ];

        $platforms = ['Instagram', 'Facebook', 'Twitter', 'LinkedIn', 'YouTube', 'Website', 'TikTok'];
        $contentTypes = ['post', 'image', 'video', 'story', 'carousel'];
        $statuses = ['draft', 'in_review', 'approved', 'scheduled', 'published', 'failed'];
        $assetTypes = ['image', 'video', 'document', 'template', 'other'];
        $categories = ['Marketing', 'Brand Assets', 'Video Content', 'Templates', 'Campaign', 'Social'];

        DB::transaction(function () use ($assets, $items, $days, $users, $clients, $titles, $platforms, $contentTypes, $statuses, $assetTypes, $categories) {
            for ($i = 1; $i <= $assets; $i++) {
                $uploader = $users->random();
                $client = $clients->random();
                $type = $assetTypes[array_rand($assetTypes)];

                StudioAsset::create([
                    'name' => "studio_asset_{$i}." . ($type === 'video' ? 'mp4' : ($type === 'document' ? 'pdf' : 'jpg')),
                    'asset_type' => $type,
                    'category' => $categories[array_rand($categories)],
                    'path' => "studio_assets/sample/studio_asset_{$i}.bin",
                    'mime_type' => $type === 'video' ? 'video/mp4' : ($type === 'document' ? 'application/pdf' : 'image/jpeg'),
                    'size' => random_int(80_000, 20_000_000),
                    'tags' => ['sample', strtolower($type), 'studio'],
                    'crm_client_id' => $client->id,
                    'uploaded_by' => $uploader->id,
                    'used_count' => random_int(0, 35),
                    'last_used_at' => now()->subDays(random_int(0, 25)),
                ]);
            }

            for ($i = 1; $i <= $items; $i++) {
                $client = $clients->random();
                $assignee = $users->random();
                $creator = $users->random();
                $status = $statuses[array_rand($statuses)];

                $scheduledAt = now()->subDays(random_int(0, 15))->addDays(random_int(0, 35))->setTime(random_int(8, 20), [0, 15, 30, 45][array_rand([0, 1, 2, 3])]);
                $publishedAt = in_array($status, ['published', 'failed'], true)
                    ? (clone $scheduledAt)->subHours(random_int(0, 12))
                    : null;

                $item = StudioContentItem::create([
                    'title' => $titles[array_rand($titles)] . " #{$i}",
                    'caption' => 'Auto-generated sample studio content item for dashboard previews and QA checks.',
                    'content_type' => $contentTypes[array_rand($contentTypes)],
                    'platform' => $platforms[array_rand($platforms)],
                    'status' => $status,
                    'crm_client_id' => $client->id,
                    'assigned_to' => $assignee->id,
                    'created_by' => $creator->id,
                    'scheduled_at' => $scheduledAt,
                    'published_at' => $publishedAt,
                    'external_post_id' => $publishedAt ? 'ext_' . random_int(100000, 999999) : null,
                    'external_url' => $publishedAt ? 'https://example.com/posts/' . random_int(100000, 999999) : null,
                    'error_message' => $status === 'failed' ? 'Simulated API timeout from external platform.' : null,
                    'payload' => [
                        'hashtags' => ['marketing', 'growth', 'studio'],
                        'campaign' => 'Q2 Growth',
                    ],
                ]);

                for ($d = 0; $d < $days; $d++) {
                    $date = now()->subDays($d)->toDateString();
                    $impressions = random_int(200, 12000);
                    $reach = max(0, $impressions - random_int(0, 800));
                    $views = random_int(100, $impressions);
                    $likes = random_int(10, 1200);
                    $comments = random_int(1, 160);
                    $shares = random_int(0, 90);
                    $clicks = random_int(0, 280);
                    $engagementRate = $impressions > 0 ? round((($likes + $comments + $shares) / $impressions) * 100, 2) : 0;

                    StudioPostMetricDaily::create([
                        'studio_content_item_id' => $item->id,
                        'metric_date' => $date,
                        'impressions' => $impressions,
                        'reach' => $reach,
                        'views' => $views,
                        'likes' => $likes,
                        'comments' => $comments,
                        'shares' => $shares,
                        'clicks' => $clicks,
                        'engagement_rate' => $engagementRate,
                    ]);
                }
            }
        });

        $this->info("Created {$assets} studio assets, {$items} content items, and {$items} x {$days} daily metric rows.");

        return self::SUCCESS;
    }
}
