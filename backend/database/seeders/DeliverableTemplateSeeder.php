<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\DeliverableTemplate;
use App\Models\TaskGroupTemplate;
use App\Models\TplTaskItem;

class DeliverableTemplateSeeder extends Seeder
{
    public function run(): void
    {
        // ─── CNY Poster (Design) Template ─────────────────────────────────
        $cny = DeliverableTemplate::updateOrCreate(
            ['name' => 'CNY Poster (Design)'],
            [
                'category'    => 'design',
                'description' => 'Chinese New Year poster production workflow — brief through delivery.',
                'is_active'   => true,
            ]
        );

        // Rebuild groups each time
        $existingGroupIds = $cny->groups()->pluck('id');
        TplTaskItem::whereIn('task_group_template_id', $existingGroupIds)->delete();
        TaskGroupTemplate::whereIn('id', $existingGroupIds)->delete();

        $structure = [
            [
                'name'             => 'Brief & Inputs',
                'responsible_role' => 'account_manager',
                'tasks' => [
                    [
                        'title'            => 'Collect brief from client',
                        'responsible_role' => 'account_manager',
                        'estimated_hours'  => 1,
                        'subtasks' => [
                            ['title' => 'Confirm poster size & format'],
                            ['title' => 'Confirm languages (EN / CN / BM)'],
                            ['title' => 'Get promo dates & key messages'],
                            ['title' => 'Receive price list / product details'],
                            ['title' => 'Receive brand assets (logo, colors)'],
                        ],
                    ],
                ],
            ],
            [
                'name'             => 'Production',
                'responsible_role' => 'designer',
                'tasks' => [
                    [
                        'title'            => 'Concept draft v1',
                        'responsible_role' => 'designer',
                        'estimated_hours'  => 4,
                        'subtasks' => [
                            ['title' => 'Design 2 concept directions'],
                            ['title' => 'Client picks a direction'],
                        ],
                    ],
                    [
                        'title'            => 'Final design',
                        'responsible_role' => 'designer',
                        'estimated_hours'  => 3,
                        'subtasks' => [
                            ['title' => 'Apply brand identity & typography'],
                            ['title' => 'Export all required sizes'],
                        ],
                    ],
                ],
            ],
            [
                'name'             => 'Review',
                'responsible_role' => 'art_director',
                'tasks' => [
                    [
                        'title'            => 'Internal QA',
                        'responsible_role' => 'art_director',
                        'estimated_hours'  => 1,
                        'subtasks' => [],
                    ],
                    [
                        'title'            => 'Client review & revision',
                        'responsible_role' => 'account_manager',
                        'estimated_hours'  => 2,
                        'subtasks' => [],
                    ],
                ],
            ],
            [
                'name'             => 'Delivery',
                'responsible_role' => 'designer',
                'tasks' => [
                    [
                        'title'            => 'Deliver final files & archive',
                        'responsible_role' => 'designer',
                        'estimated_hours'  => 1,
                        'subtasks' => [],
                    ],
                ],
            ],
        ];

        foreach ($structure as $gi => $gData) {
            $group = TaskGroupTemplate::create([
                'deliverable_template_id' => $cny->id,
                'name'             => $gData['name'],
                'responsible_role' => $gData['responsible_role'],
                'order_index'      => $gi,
            ]);

            foreach ($gData['tasks'] as $ti => $tData) {
                $task = TplTaskItem::create([
                    'task_group_template_id' => $group->id,
                    'parent_tpl_task_id'     => null,
                    'title'                  => $tData['title'],
                    'responsible_role'       => $tData['responsible_role'] ?? null,
                    'estimated_hours'        => $tData['estimated_hours'] ?? null,
                    'order_index'            => $ti,
                ]);

                foreach ($tData['subtasks'] as $si => $sData) {
                    TplTaskItem::create([
                        'task_group_template_id' => $group->id,
                        'parent_tpl_task_id'     => $task->id,
                        'title'                  => $sData['title'],
                        'responsible_role'       => $sData['responsible_role'] ?? null,
                        'estimated_hours'        => null,
                        'order_index'            => $si,
                    ]);
                }
            }
        }

        $this->command->info("Seeded: CNY Poster (Design) template with " . count($structure) . " groups.");

        // ─── Social Media Post Template ────────────────────────────────────
        $social = DeliverableTemplate::updateOrCreate(
            ['name' => 'Social Media Post'],
            [
                'category'    => 'post',
                'description' => 'Standard social media post — copy, design, approval, publish.',
                'is_active'   => true,
            ]
        );

        $sgids = $social->groups()->pluck('id');
        TplTaskItem::whereIn('task_group_template_id', $sgids)->delete();
        TaskGroupTemplate::whereIn('id', $sgids)->delete();

        $socialStructure = [
            [
                'name'             => 'Content Planning',
                'responsible_role' => 'content_creator',
                'tasks' => [
                    ['title' => 'Write caption & hashtags', 'estimated_hours' => 1, 'subtasks' => []],
                    ['title' => 'Design visual / graphic',  'estimated_hours' => 2, 'subtasks' => []],
                ],
            ],
            [
                'name'             => 'Approval',
                'responsible_role' => 'account_manager',
                'tasks' => [
                    ['title' => 'Internal review',  'estimated_hours' => 1, 'subtasks' => []],
                    ['title' => 'Client sign-off',  'estimated_hours' => 1, 'subtasks' => []],
                ],
            ],
            [
                'name'             => 'Publishing',
                'responsible_role' => 'social_media_manager',
                'tasks' => [
                    ['title' => 'Schedule & publish post', 'estimated_hours' => 1, 'subtasks' => []],
                ],
            ],
        ];

        foreach ($socialStructure as $gi => $gData) {
            $group = TaskGroupTemplate::create([
                'deliverable_template_id' => $social->id,
                'name'             => $gData['name'],
                'responsible_role' => $gData['responsible_role'],
                'order_index'      => $gi,
            ]);
            foreach ($gData['tasks'] as $ti => $tData) {
                TplTaskItem::create([
                    'task_group_template_id' => $group->id,
                    'parent_tpl_task_id'     => null,
                    'title'                  => $tData['title'],
                    'estimated_hours'        => $tData['estimated_hours'] ?? null,
                    'order_index'            => $ti,
                ]);
            }
        }

        $this->command->info("Seeded: Social Media Post template.");
    }
}
