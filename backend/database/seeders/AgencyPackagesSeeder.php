<?php

namespace Database\Seeders;

use App\Models\Service;
use App\Models\ServiceDeliverable;
use App\Models\ServicePackage;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AgencyPackagesSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            // Replace catalog completely: clear old package/service data first.
            DB::table('service_package_service')->delete();
            DB::table('service_deliverables')->delete();
            DB::table('service_clients')->delete();
            DB::table('service_packages')->delete();
            DB::table('services')->delete();

            $serviceData = [
                [
                    'key' => 'smm',
                    'name' => 'Social Media Page Management',
                    'category' => 'Monthly Management',
                    'pricing_type' => 'monthly',
                    'pricing_amount' => 79.00,
                    'description' => 'Professional management of Facebook and Instagram pages including content scheduling, publishing, and basic community handling for consistent brand presence.',
                    'deliverables' => [
                        'Monthly page management and publishing workflow',
                        'Basic community handling and response support',
                    ],
                ],
                [
                    'key' => 'tiktok',
                    'name' => 'TikTok Account Management',
                    'category' => 'Monthly Management',
                    'pricing_type' => 'monthly',
                    'pricing_amount' => 49.00,
                    'description' => 'Ongoing TikTok account handling including upload scheduling, caption support, hashtag structure, and publishing workflow.',
                    'deliverables' => [
                        'TikTok upload scheduling and publishing support',
                        'Caption and hashtag structure optimization',
                    ],
                ],
                [
                    'key' => 'ads',
                    'name' => 'Ads & Boost Management',
                    'category' => 'Monthly Management',
                    'pricing_type' => 'monthly',
                    'pricing_amount' => 89.00,
                    'description' => 'Setup, monitoring, and optimisation of Facebook and Instagram ad campaigns. Client ad budget is paid separately.',
                    'deliverables' => [
                        'Ad campaign setup and audience configuration',
                        'Monitoring and optimization with budget safeguards',
                    ],
                ],
                [
                    'key' => 'report',
                    'name' => 'Monthly Performance Report',
                    'category' => 'Monthly Management',
                    'pricing_type' => 'add-on',
                    'pricing_amount' => 25.00,
                    'description' => 'Monthly reporting summary covering reach, engagement, ad results, and practical recommendations for the next cycle.',
                    'deliverables' => [
                        'Monthly KPI and channel performance summary',
                        'Action recommendations for next-cycle planning',
                    ],
                ],
                [
                    'key' => 'content',
                    'name' => 'Content Creation',
                    'category' => 'Creative Deliverable',
                    'pricing_type' => 'per unit',
                    'pricing_amount' => 45.00,
                    'description' => 'Creation of written social content including caption writing, message structure, and platform-ready copy for one approved content unit.',
                    'deliverables' => [
                        'One approved social content unit with caption',
                        'Platform-ready copy and message structure',
                    ],
                ],
                [
                    'key' => 'scriptwriting',
                    'name' => 'Video Scriptwriting',
                    'category' => 'Creative Deliverable',
                    'pricing_type' => 'per script',
                    'pricing_amount' => 25.00,
                    'description' => 'Scriptwriting for one short marketing video including message flow, CTA direction, dialogue or presenter wording, and brand tone alignment.',
                    'deliverables' => [
                        'One approved video script draft',
                        'CTA flow and brand tone alignment pass',
                    ],
                ],
                [
                    'key' => 'poster',
                    'name' => 'Poster & Artwork Design',
                    'category' => 'Creative Deliverable',
                    'pricing_type' => 'per design',
                    'pricing_amount' => 25.00,
                    'description' => 'Design of one promotional poster or branded artwork in approved visual style for social media, digital promotion, or print-ready use.',
                    'deliverables' => [
                        'One promotional poster or artwork design',
                        'Export set for digital and print-ready usage',
                    ],
                ],
                [
                    'key' => 'video_short',
                    'name' => 'Short-Form Video Production (≤30 Seconds)',
                    'category' => 'Production',
                    'pricing_type' => 'per video',
                    'pricing_amount' => 45.00,
                    'description' => 'Production and editing of short promotional videos up to 30 seconds for reels, product highlights, quick offers, and social engagement content.',
                    'deliverables' => [
                        'One edited short-form video up to 30 seconds',
                        'Format optimization for reels and social use',
                    ],
                ],
                [
                    'key' => 'video_medium',
                    'name' => 'Standard Video Production (≤1 Minute)',
                    'category' => 'Production',
                    'pricing_type' => 'per video',
                    'pricing_amount' => 75.00,
                    'description' => 'Professional production and editing of videos up to 1 minute for service promotion, product presentation, social ads, and branded marketing content.',
                    'deliverables' => [
                        'One produced and edited video up to 1 minute',
                        'Brand-aligned delivery for campaign use',
                    ],
                ],
                [
                    'key' => 'video_long',
                    'name' => 'Extended Video Production (1-2 Minutes)',
                    'category' => 'Production',
                    'pricing_type' => 'per video',
                    'pricing_amount' => 135.00,
                    'description' => 'End-to-end branded video production for 1-2 minute campaign videos, storytelling content, service explainers, and stronger promotional communication.',
                    'deliverables' => [
                        'One branded video delivered in 1-2 minute range',
                        'Story-driven edit and promotional cutdown',
                    ],
                ],
                [
                    'key' => 'photo',
                    'name' => 'Professional Photography Session',
                    'category' => 'Production',
                    'pricing_type' => 'per session',
                    'pricing_amount' => 55.00,
                    'description' => 'Professional product or lifestyle photography session with basic setup, image selection, and standard retouching for social media and promotional use.',
                    'deliverables' => [
                        'One photography session with basic setup',
                        'Image selection and standard retouching output',
                    ],
                ],
                [
                    'key' => 'studio',
                    'name' => 'Studio Filming Session',
                    'category' => 'Production',
                    'pricing_type' => 'per session',
                    'pricing_amount' => 35.00,
                    'description' => 'Indoor studio filming session with controlled background and basic lighting support for interviews, reviews, tutorials, and promotional recording.',
                    'deliverables' => [
                        'One indoor studio filming session slot',
                        'Controlled background and basic lighting support',
                    ],
                ],
                [
                    'key' => 'revision',
                    'name' => 'Content Revision',
                    'category' => 'Production',
                    'pricing_type' => 'per request',
                    'pricing_amount' => 15.00,
                    'description' => 'Revision of one existing content item through re-editing, caption update, simple visual refresh, or formatting correction.',
                    'deliverables' => [
                        'One revision request cycle for existing content',
                        'Re-editing/caption/formatting correction update',
                    ],
                ],
                [
                    'key' => 'group_share',
                    'name' => 'Group Sharing & Scheduling Add-On',
                    'category' => 'Support Add-On',
                    'pricing_type' => 'add-on',
                    'pricing_amount' => 18.00,
                    'description' => 'Optional support task for Facebook group sharing and scheduling coordination; recommended as an add-on, not a headline service.',
                    'deliverables' => [
                        'Group sharing execution and schedule coordination',
                        'Add-on posting support for campaign amplification',
                    ],
                ],
            ];

            $svcMap = [];
            foreach ($serviceData as $svc) {
                $key = $svc['key'];
                $deliverables = $svc['deliverables'];
                unset($svc['key'], $svc['deliverables']);

                $model = Service::create(array_merge($svc, [
                    'slug' => Str::slug($svc['name']),
                    'is_active' => true,
                ]));

                foreach ($deliverables as $i => $label) {
                    ServiceDeliverable::create([
                        'service_id' => $model->id,
                        'label' => $label,
                        'sort_order' => $i,
                    ]);
                }

                $svcMap[$key] = $model->id;
            }

            $packages = [
                [
                    'name' => 'Starter Package',
                    'description' => 'Basic monthly support for very small businesses that need simple online presence and consistent posting.',
                    'price' => 149.00,
                    'duration' => 'monthly',
                    'discount' => 15,
                    'is_popular' => false,
                    'is_active' => true,
                    'quota_config' => [
                        'post' => 4,
                        'video' => 1,
                        'design' => 1,
                    ],
                    'services' => [
                        ['key' => 'smm', 'qty' => 1],
                        ['key' => 'content', 'qty' => 2],
                        ['key' => 'poster', 'qty' => 1],
                        ['key' => 'video_short', 'qty' => 1],
                    ],
                ],
                [
                    'name' => 'Launch Package',
                    'description' => 'Professional starting package for businesses that need stronger content support, visual branding, and entry-level video production.',
                    'price' => 249.00,
                    'duration' => 'monthly',
                    'discount' => 18,
                    'is_popular' => false,
                    'is_active' => true,
                    'quota_config' => [
                        'post' => 6,
                        'video' => 2,
                        'design' => 2,
                        'ads' => 1,
                    ],
                    'services' => [
                        ['key' => 'smm', 'qty' => 1],
                        ['key' => 'tiktok', 'qty' => 1],
                        ['key' => 'ads', 'qty' => 1],
                        ['key' => 'content', 'qty' => 3],
                        ['key' => 'video_short', 'qty' => 1],
                        ['key' => 'video_medium', 'qty' => 1],
                        ['key' => 'poster', 'qty' => 2],
                    ],
                ],
                [
                    'name' => 'Growth Package',
                    'description' => 'Balanced monthly marketing package for growing businesses that need more content, multi-platform support, and stronger visibility.',
                    'price' => 399.00,
                    'duration' => 'monthly',
                    'discount' => 20,
                    'is_popular' => true,
                    'is_active' => true,
                    'quota_config' => [
                        'post' => 8,
                        'video' => 3,
                        'design' => 3,
                        'ads' => 1,
                        'photo' => 1,
                        'copy' => 1,
                    ],
                    'services' => [
                        ['key' => 'smm', 'qty' => 1],
                        ['key' => 'tiktok', 'qty' => 1],
                        ['key' => 'ads', 'qty' => 1],
                        ['key' => 'report', 'qty' => 1],
                        ['key' => 'content', 'qty' => 4],
                        ['key' => 'scriptwriting', 'qty' => 1],
                        ['key' => 'video_medium', 'qty' => 2],
                        ['key' => 'photo', 'qty' => 1],
                        ['key' => 'poster', 'qty' => 2],
                        ['key' => 'revision', 'qty' => 1],
                        ['key' => 'group_share', 'qty' => 1],
                    ],
                ],
                [
                    'name' => 'Scale Package',
                    'description' => 'Advanced monthly package for brands that need more content volume, ad support, and more structured marketing execution.',
                    'price' => 649.00,
                    'duration' => 'monthly',
                    'discount' => 22,
                    'is_popular' => false,
                    'is_active' => true,
                    'quota_config' => [
                        'post' => 12,
                        'video' => 5,
                        'design' => 4,
                        'ads' => 1,
                        'photo' => 1,
                        'copy' => 1,
                    ],
                    'services' => [
                        ['key' => 'smm', 'qty' => 1],
                        ['key' => 'tiktok', 'qty' => 1],
                        ['key' => 'ads', 'qty' => 1],
                        ['key' => 'report', 'qty' => 1],
                        ['key' => 'content', 'qty' => 6],
                        ['key' => 'scriptwriting', 'qty' => 2],
                        ['key' => 'video_medium', 'qty' => 2],
                        ['key' => 'video_long', 'qty' => 2],
                        ['key' => 'photo', 'qty' => 1],
                        ['key' => 'poster', 'qty' => 3],
                        ['key' => 'studio', 'qty' => 1],
                        ['key' => 'revision', 'qty' => 1],
                        ['key' => 'group_share', 'qty' => 1],
                    ],
                ],
                [
                    'name' => 'Elite Package',
                    'description' => 'Premium monthly package for brands that need high-output content production, campaign support, and priority execution.',
                    'price' => 899.00,
                    'duration' => 'monthly',
                    'discount' => 24,
                    'is_popular' => false,
                    'is_active' => true,
                    'quota_config' => [
                        'post' => 16,
                        'video' => 7,
                        'design' => 6,
                        'ads' => 1,
                        'photo' => 2,
                        'copy' => 1,
                    ],
                    'services' => [
                        ['key' => 'smm', 'qty' => 1],
                        ['key' => 'tiktok', 'qty' => 1],
                        ['key' => 'ads', 'qty' => 1],
                        ['key' => 'report', 'qty' => 1],
                        ['key' => 'content', 'qty' => 8],
                        ['key' => 'scriptwriting', 'qty' => 3],
                        ['key' => 'video_short', 'qty' => 2],
                        ['key' => 'video_medium', 'qty' => 3],
                        ['key' => 'video_long', 'qty' => 2],
                        ['key' => 'photo', 'qty' => 2],
                        ['key' => 'poster', 'qty' => 4],
                        ['key' => 'studio', 'qty' => 1],
                        ['key' => 'revision', 'qty' => 2],
                        ['key' => 'group_share', 'qty' => 1],
                    ],
                ],
            ];

            foreach ($packages as $pkg) {
                $services = $pkg['services'];
                $quotaConfig = $pkg['quota_config'];
                unset($pkg['services'], $pkg['quota_config']);

                $packageModel = ServicePackage::create(array_merge($pkg, [
                    'slug' => Str::slug($pkg['name']),
                    'quota_config' => $quotaConfig,
                ]));

                $syncData = [];
                foreach ($services as $row) {
                    $id = $svcMap[$row['key']] ?? null;
                    if ($id) {
                        $syncData[$id] = ['qty' => $row['qty']];
                    }
                }
                $packageModel->services()->sync($syncData);
            }
        });
    }
}
