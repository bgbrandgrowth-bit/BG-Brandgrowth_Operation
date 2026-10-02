<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use App\Models\Department;

class DepartmentSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $departments = [
            [
                'name' => 'Management',
                'slug' => 'management',
                'description' => 'Executive and senior management team responsible for strategic planning and organizational oversight',
                'is_active' => true,
            ],
            [
                'name' => 'Creative',
                'slug' => 'creative',
                'description' => 'Creative team responsible for design, branding, and visual content creation',
                'is_active' => true,
            ],
            [
                'name' => 'Content',
                'slug' => 'content',
                'description' => 'Content creation team responsible for written content, articles, and copy',
                'is_active' => true,
            ],
            [
                'name' => 'Marketing',
                'slug' => 'marketing',
                'description' => 'Marketing team responsible for promotional activities, social media, and digital marketing',
                'is_active' => true,
            ],
            [
                'name' => 'Sales',
                'slug' => 'sales',
                'description' => 'Sales team responsible for client acquisition, account management, and revenue generation',
                'is_active' => true,
            ],
            [
                'name' => 'Production',
                'slug' => 'production',
                'description' => 'Production team responsible for video editing, multimedia production, and post-production',
                'is_active' => true,
            ],
            [
                'name' => 'IT',
                'slug' => 'it',
                'description' => 'Information Technology department responsible for system administration and technical support',
                'is_active' => true,
            ],
            [
                'name' => 'HR',
                'slug' => 'hr',
                'description' => 'Human Resources department responsible for employee relations, recruitment, and personnel management',
                'is_active' => true,
            ],
            [
                'name' => 'Finance',
                'slug' => 'finance',
                'description' => 'Finance department responsible for accounting, budgeting, and financial planning',
                'is_active' => true,
            ],
            [
                'name' => 'Operations',
                'slug' => 'operations',
                'description' => 'Operations team responsible for day-to-day business operations and process management',
                'is_active' => true,
            ],
            [
                'name' => 'External',
                'slug' => 'external',
                'description' => 'External consultants, contractors, and third-party partners',
                'is_active' => true,
            ],
        ];

        foreach ($departments as $department) {
            Department::updateOrCreate(
                ['slug' => $department['slug']],
                $department
            );
        }

        $this->command->info('Created ' . count($departments) . ' departments');
    }
}
