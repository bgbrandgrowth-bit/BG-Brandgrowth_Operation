<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ServiceCategorySeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            [
                'name'        => 'Design',
                'description' => 'Logo, brand identity, posters, artwork and visual design',
                'colour'      => '#ec4899',
                'icon'        => 'Palette',
                'sort_order'  => 1,
            ],
            [
                'name'        => 'Content Creation',
                'description' => 'Copywriting, captions, scripts, hashtags and creative content',
                'colour'      => '#8b5cf6',
                'icon'        => 'PenTool',
                'sort_order'  => 2,
            ],
            [
                'name'        => 'Production',
                'description' => 'Photo shooting, video production, studio filming and editing',
                'colour'      => '#f59e0b',
                'icon'        => 'Video',
                'sort_order'  => 3,
            ],
            [
                'name'        => 'Social Media',
                'description' => 'Social media management, scheduling and community growth',
                'colour'      => '#3b82f6',
                'icon'        => 'Share2',
                'sort_order'  => 4,
            ],
            [
                'name'        => 'Digital Marketing',
                'description' => 'Facebook, Instagram and TikTok ads management',
                'colour'      => '#10b981',
                'icon'        => 'TrendingUp',
                'sort_order'  => 5,
            ],
            [
                'name'        => 'Performance Marketing',
                'description' => 'KPI-driven campaigns, retargeting and conversion optimisation',
                'colour'      => '#ef4444',
                'icon'        => 'Target',
                'sort_order'  => 6,
            ],
        ];

        foreach ($categories as $cat) {
            DB::table('service_categories')->updateOrInsert(
                ['name' => $cat['name']],
                array_merge($cat, [
                    'slug'       => Str::slug($cat['name']),
                    'is_active'  => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ])
            );
        }

        $this->command->info('Seeded ' . count($categories) . ' service categories.');
    }
}
