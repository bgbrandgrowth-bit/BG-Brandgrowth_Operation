<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use App\Models\DeliverableTemplate;
use App\Models\TaskGroupTemplate;
use App\Models\TplTaskItem;
use App\Models\ServiceCategory;

class DeliverableTemplatesSeeder extends Seeder
{
    public function run(): void
    {
        // Resolve category slugs dynamically from the service_categories table
        $cats = ServiceCategory::pluck('slug', 'name')->toArray();

        // Helper: find slug by partial name match (case-insensitive)
        $slug = function (string $key) use ($cats): string {
            foreach ($cats as $name => $slug) {
                if (stripos($name, $key) !== false || stripos($key, $name) !== false) {
                    return $slug;
                }
            }
            // Fallback: slugify the key
            return strtolower(str_replace(' ', '-', $key));
        };

        $templates = [

            // ── 1. DESIGN ────────────────────────────────────────────────────────
            [
                'name'        => 'Poster / Artwork Design',
                'category'    => $slug('Design'),
                'description' => 'Full design workflow from brief collection to final file delivery.',
                'groups' => [
                    [
                        'name' => 'Brief & Inputs',
                        'tasks' => [
                            [
                                'title' => 'Collect design brief',
                                'subtasks' => [
                                    'Confirm objective (promotion / branding / event)',
                                    'Confirm size & format (A4, FB post, banner, etc.)',
                                    'Confirm language (Khmer / English / Chinese)',
                                    'Confirm promo dates',
                                    'Confirm pricing or offer details',
                                    'Collect logo & brand assets',
                                    'Collect reference examples',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Concept Development',
                        'tasks' => [
                            [
                                'title' => 'Design concept draft v1',
                                'subtasks' => [
                                    'Research references',
                                    'Create 2 concept directions',
                                    'Internal discussion & direction selection',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Production',
                        'tasks' => [
                            [
                                'title' => 'Final layout design',
                                'subtasks' => [
                                    'Apply brand colors & typography',
                                    'Adjust layout hierarchy',
                                    'Check spacing & alignment',
                                    'Prepare export formats (PNG/JPG/PDF)',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Review',
                        'tasks' => [
                            [
                                'title' => 'Internal QA',
                                'subtasks' => [
                                    'Spelling check',
                                    'Alignment check',
                                    'Brand compliance check',
                                ],
                            ],
                            [
                                'title' => 'Client review & revision',
                                'subtasks' => [
                                    'Collect feedback',
                                    'Apply revisions',
                                    'Confirm final approval',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Delivery',
                        'tasks' => [
                            [
                                'title' => 'Deliver final files & archive',
                                'subtasks' => [
                                    'Upload to client folder',
                                    'Send delivery confirmation',
                                    'Archive working files',
                                ],
                            ],
                        ],
                    ],
                ],
            ],

            // ── 2. CONTENT CREATION ──────────────────────────────────────────────
            [
                'name'        => 'Social Content (Post / Reel Script)',
                'category'    => $slug('Content'),
                'description' => 'End-to-end workflow for social content strategy, scripting and approval.',
                'groups' => [
                    [
                        'name' => 'Strategy',
                        'tasks' => [
                            [
                                'title' => 'Define content objective',
                                'subtasks' => [
                                    'Define target audience',
                                    'Define goal (engagement / sales / awareness)',
                                    'Identify key message',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Script & Copy',
                        'tasks' => [
                            [
                                'title' => 'Write content script',
                                'subtasks' => [
                                    'Draft hook',
                                    'Develop main message',
                                    'Add CTA',
                                    'Internal review',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Asset Preparation',
                        'tasks' => [
                            [
                                'title' => 'Prepare visual assets',
                                'subtasks' => [
                                    'Collect product images',
                                    'Prepare supporting graphics',
                                    'Confirm brand tone',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Review & Final',
                        'tasks' => [
                            [
                                'title' => 'Client approval',
                                'subtasks' => [
                                    'Submit preview',
                                    'Apply revisions',
                                    'Finalize caption & hashtags',
                                ],
                            ],
                        ],
                    ],
                ],
            ],

            // ── 3. PRODUCTION (VIDEO) ────────────────────────────────────────────
            [
                'name'        => 'Promotional Video (30–60 sec)',
                'category'    => $slug('Production'),
                'description' => 'Full video production from pre-production to final delivery.',
                'groups' => [
                    [
                        'name' => 'Pre-Production',
                        'tasks' => [
                            [
                                'title' => 'Script confirmation',
                                'subtasks' => [
                                    'Finalize script',
                                    'Confirm talent',
                                    'Confirm location',
                                    'Prepare shot list',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Production',
                        'tasks' => [
                            [
                                'title' => 'Video shooting',
                                'subtasks' => [
                                    'Setup equipment',
                                    'Capture required shots',
                                    'Backup raw footage',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Post-Production',
                        'tasks' => [
                            [
                                'title' => 'Video editing',
                                'subtasks' => [
                                    'Rough cut',
                                    'Add subtitles',
                                    'Add music & sound effects',
                                    'Color grading',
                                    'Export preview',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Review',
                        'tasks' => [
                            [
                                'title' => 'Client review & revision',
                                'subtasks' => [
                                    'Collect feedback',
                                    'Apply revisions',
                                    'Export final version',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Delivery',
                        'tasks' => [
                            [
                                'title' => 'Final export & archive',
                                'subtasks' => [
                                    'Export platform formats',
                                    'Upload to client',
                                    'Archive project files',
                                ],
                            ],
                        ],
                    ],
                ],
            ],

            // ── 4. SOCIAL MEDIA MANAGEMENT ───────────────────────────────────────
            [
                'name'        => 'Monthly Social Media Management',
                'category'    => $slug('Social'),
                'description' => 'Monthly social media management: planning, content, publishing, monitoring and reporting.',
                'groups' => [
                    [
                        'name' => 'Planning',
                        'tasks' => [
                            [
                                'title' => 'Monthly strategy planning',
                                'subtasks' => [
                                    'Define content calendar',
                                    'Define posting frequency',
                                    'Confirm campaign themes',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Content Preparation',
                        'tasks' => [
                            [
                                'title' => 'Prepare scheduled posts',
                                'subtasks' => [
                                    'Create visuals',
                                    'Write captions',
                                    'Add hashtags',
                                    'Internal review',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Publishing',
                        'tasks' => [
                            [
                                'title' => 'Schedule posts',
                                'subtasks' => [
                                    'Upload to platform',
                                    'Set publishing time',
                                    'Cross-post if required',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Monitoring',
                        'tasks' => [
                            [
                                'title' => 'Engagement monitoring',
                                'subtasks' => [
                                    'Respond to comments',
                                    'Respond to inbox',
                                    'Escalate complaints',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Reporting',
                        'tasks' => [
                            [
                                'title' => 'Monthly performance report',
                                'subtasks' => [
                                    'Collect analytics',
                                    'Analyze engagement',
                                    'Prepare report summary',
                                    'Present insights',
                                ],
                            ],
                        ],
                    ],
                ],
            ],

            // ── 5. DIGITAL MARKETING ─────────────────────────────────────────────
            [
                'name'        => 'Campaign Setup',
                'category'    => $slug('Digital'),
                'description' => 'Digital advertising campaign from strategy through launch and optimization.',
                'groups' => [
                    [
                        'name' => 'Strategy',
                        'tasks' => [
                            [
                                'title' => 'Campaign planning',
                                'subtasks' => [
                                    'Define objective',
                                    'Define audience',
                                    'Define budget',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Setup',
                        'tasks' => [
                            [
                                'title' => 'Campaign creation',
                                'subtasks' => [
                                    'Create ad structure',
                                    'Upload creatives',
                                    'Install tracking pixel',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Launch',
                        'tasks' => [
                            [
                                'title' => 'Launch campaign',
                                'subtasks' => [
                                    'Verify tracking',
                                    'Confirm ad approval',
                                    'Initial performance check',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Optimization',
                        'tasks' => [
                            [
                                'title' => 'Performance optimization',
                                'subtasks' => [
                                    'Analyze CTR & CPA',
                                    'Adjust targeting',
                                    'Adjust budget allocation',
                                ],
                            ],
                        ],
                    ],
                ],
            ],

            // ── 6. PERFORMANCE MARKETING ─────────────────────────────────────────
            [
                'name'        => 'Conversion Campaign',
                'category'    => $slug('Performance'),
                'description' => 'Performance-driven campaign focused on conversions, ROAS and ROI.',
                'groups' => [
                    [
                        'name' => 'Conversion Strategy',
                        'tasks' => [
                            [
                                'title' => 'KPI definition',
                                'subtasks' => [
                                    'Define conversion goal',
                                    'Define CPA target',
                                    'Review landing page',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Campaign Build',
                        'tasks' => [
                            [
                                'title' => 'Build performance ads',
                                'subtasks' => [
                                    'Setup conversion event',
                                    'Upload creatives',
                                    'Set bidding strategy',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Optimization',
                        'tasks' => [
                            [
                                'title' => 'Weekly optimization',
                                'subtasks' => [
                                    'Analyze ROAS',
                                    'Kill low-performing ads',
                                    'Scale winning ads',
                                ],
                            ],
                        ],
                    ],
                    [
                        'name' => 'Reporting',
                        'tasks' => [
                            [
                                'title' => 'ROI report',
                                'subtasks' => [
                                    'Collect ad data',
                                    'Calculate ROI',
                                    'Present improvement plan',
                                ],
                            ],
                        ],
                    ],
                ],
            ],

        ];

        // ── Seed ─────────────────────────────────────────────────────────────────
        DB::transaction(function () use ($templates) {
            foreach ($templates as $tplData) {
                // Skip if a template with the same name already exists
                if (DeliverableTemplate::where('name', $tplData['name'])->exists()) {
                    $this->command->line("  Skipping (exists): {$tplData['name']}");
                    continue;
                }

                $tpl = DeliverableTemplate::create([
                    'name'        => $tplData['name'],
                    'category'    => $tplData['category'],
                    'description' => $tplData['description'] ?? null,
                    'is_active'   => true,
                ]);

                foreach ($tplData['groups'] as $gi => $groupData) {
                    $group = TaskGroupTemplate::create([
                        'deliverable_template_id' => $tpl->id,
                        'name'                    => $groupData['name'],
                        'responsible_role'        => null,
                        'order_index'             => $gi,
                    ]);

                    foreach ($groupData['tasks'] as $ti => $taskData) {
                        $task = TplTaskItem::create([
                            'task_group_template_id' => $group->id,
                            'parent_tpl_task_id'     => null,
                            'title'                  => $taskData['title'],
                            'responsible_role'       => $taskData['responsible_role'] ?? null,
                            'estimated_hours'        => null,
                            'order_index'            => $ti,
                        ]);

                        foreach ($taskData['subtasks'] ?? [] as $si => $subTitle) {
                            TplTaskItem::create([
                                'task_group_template_id' => $group->id,
                                'parent_tpl_task_id'     => $task->id,
                                'title'                  => $subTitle,
                                'responsible_role'       => null,
                                'estimated_hours'        => null,
                                'order_index'            => $si,
                            ]);
                        }
                    }
                }

                $groupCount = collect($tplData['groups'])->count();
                $taskCount  = collect($tplData['groups'])->sum(fn ($g) => count($g['tasks']));
                $subCount   = collect($tplData['groups'])->sum(
                    fn ($g) => collect($g['tasks'])->sum(fn ($t) => count($t['subtasks'] ?? []))
                );
                $this->command->info("  Created: {$tpl->name} ({$tpl->category}) — {$groupCount} groups, {$taskCount} tasks, {$subCount} subtasks");
            }
        });
    }
}
