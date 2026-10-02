<?php

namespace Database\Seeders;

use App\Constants\CreditFlow;
use App\Models\Service;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CreditCatalogueSeeder extends Seeder
{
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('credit_catalogue')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        // Each entry mirrors the real service exactly:
        //   - name        = service name (exact match for auto-linking)
        //   - credit_cost = service pricing_amount (1 credit = 1 RM)
        //   - service_id  = resolved from the services table by name
        $definitions = [
            // â”€â”€ Monthly management (auto-deducted on 1st of each month) â”€â”€â”€â”€â”€â”€
            [
                'name'        => 'Social Media Page Management',
                'deduct_type' => CreditFlow::DEDUCT_AUTO_MONTHLY,
                'order_index' => 1,
            ],
            [
                'name'        => 'TikTok Account Management',
                'deduct_type' => CreditFlow::DEDUCT_AUTO_MONTHLY,
                'order_index' => 2,
            ],
            [
                'name'        => 'Ads & Boost Management',
                'deduct_type' => CreditFlow::DEDUCT_AUTO_MONTHLY,
                'order_index' => 3,
            ],
            [
                'name'        => 'Monthly Performance Report',
                'deduct_type' => CreditFlow::DEDUCT_AUTO_MONTHLY,
                'order_index' => 4,
            ],
            [
                'name'        => 'Group Sharing & Scheduling Add-On',
                'deduct_type' => CreditFlow::DEDUCT_AUTO_MONTHLY,
                'order_index' => 5,
            ],

            // â”€â”€ Per-request creative & production services â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
            [
                'name'        => 'Content Creation',
                'deduct_type' => CreditFlow::DEDUCT_ON_REQUEST,
                'order_index' => 10,
            ],
            [
                'name'        => 'Video Scriptwriting',
                'deduct_type' => CreditFlow::DEDUCT_ON_REQUEST,
                'order_index' => 11,
            ],
            [
                'name'        => 'Poster & Artwork Design',
                'deduct_type' => CreditFlow::DEDUCT_ON_REQUEST,
                'order_index' => 12,
            ],
            [
                'name'        => 'Short-Form Video Production (≤30 Seconds)',
                'deduct_type' => CreditFlow::DEDUCT_ON_REQUEST,
                'order_index' => 13,
            ],
            [
                'name'        => 'Standard Video Production (≤1 Minute)',
                'deduct_type' => CreditFlow::DEDUCT_ON_REQUEST,
                'order_index' => 14,
            ],
            [
                'name'        => 'Extended Video Production (1-2 Minutes)',
                'deduct_type' => CreditFlow::DEDUCT_ON_REQUEST,
                'order_index' => 15,
            ],
            [
                'name'        => 'Professional Photography Session',
                'deduct_type' => CreditFlow::DEDUCT_ON_REQUEST,
                'order_index' => 16,
            ],
            [
                'name'        => 'Studio Filming Session',
                'deduct_type' => CreditFlow::DEDUCT_ON_REQUEST,
                'order_index' => 17,
            ],
            [
                'name'        => 'Content Revision',
                'deduct_type' => CreditFlow::DEDUCT_ON_REQUEST,
                'order_index' => 18,
            ],
        ];

        $now   = now();
        $rows  = [];
        $found = 0;
        $miss  = [];

        foreach ($definitions as $def) {
            $service = Service::where('name', $def['name'])->first();

            if (!$service) {
                $miss[] = $def['name'];
                // Still insert without service_id so the catalogue isn't empty
                $rows[] = [
                    'service_id'          => null,
                    'name'                => $def['name'],
                    'category'            => null,
                    'credit_cost'         => 0,
                    'deduct_type'         => $def['deduct_type'],
                    'auto_deduct_day'     => 1,
                    'creates_deliverable' => true,
                    'description'         => null,
                    'is_active'           => true,
                    'allow_overdraft'     => false,
                    'order_index'         => $def['order_index'],
                    'created_at'          => $now,
                    'updated_at'          => $now,
                ];
                continue;
            }

            $found++;
            $rows[] = [
                'service_id'          => $service->id,
                'name'                => $service->name,          // exact service name
                'category'            => $service->category,
                'credit_cost'         => (int) round($service->pricing_amount), // 1 cr = 1 RM
                'deduct_type'         => $def['deduct_type'],
                'auto_deduct_day'     => 1,
                'creates_deliverable' => true,
                'description'         => $service->description,
                'is_active'           => true,
                'allow_overdraft'     => false,
                'order_index'         => $def['order_index'],
                'created_at'          => $now,
                'updated_at'          => $now,
            ];
        }

        DB::table('credit_catalogue')->insert($rows);

        $this->command->info("CreditCatalogue seeded: {$found} linked to services, " . count($miss) . " unmatched.");
        if ($miss) {
            $this->command->warn('Services not found (run AgencyPackagesSeeder first): ' . implode(', ', $miss));
        }
    }
}