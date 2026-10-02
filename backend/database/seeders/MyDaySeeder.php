<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Task;
use App\Models\Event;
use Illuminate\Database\Seeder;

class MyDaySeeder extends Seeder
{
    public function run(): void
    {
        // Get the first user (you can change this to any user ID)
        $user = User::first();

        if (!$user) {
            $this->command->error('No users found. Please create a user first.');
            return;
        }

        $this->command->info("Creating tasks and events for user: {$user->name}");

        // Create tasks for today
        $tasks = [
            [
                'title' => 'Review and approve homepage design',
                'description' => 'Go through the new homepage mockups and provide feedback',
                'project' => 'Website Redesign',
                'client' => 'TechCorp',
                'priority' => 'high',
                'status' => 'in-progress',
                'estimated_time' => 2.0,
                'due_date' => today(),
                'due_time' => '11:00',
            ],
            [
                'title' => 'Write blog post draft - SEO tips',
                'description' => 'Create a comprehensive blog post about SEO best practices',
                'project' => 'Content Marketing',
                'client' => 'RetailCo',
                'priority' => 'high',
                'status' => 'pending',
                'estimated_time' => 3.0,
                'due_date' => today(),
                'due_time' => '14:00',
            ],
            [
                'title' => 'Client meeting - Q2 Strategy',
                'description' => 'Discuss Q2 marketing strategy and goals',
                'project' => 'Social Media',
                'client' => 'FashionBrand',
                'priority' => 'high',
                'status' => 'pending',
                'estimated_time' => 1.0,
                'due_date' => today(),
                'due_time' => '15:00',
            ],
            [
                'title' => 'Create Instagram story templates',
                'description' => 'Design 5 story templates for the campaign',
                'project' => 'Social Media',
                'client' => 'FashionBrand',
                'priority' => 'medium',
                'status' => 'pending',
                'estimated_time' => 1.5,
                'due_date' => today(),
                'due_time' => '16:30',
            ],
            [
                'title' => 'Email campaign analytics review',
                'description' => 'Analyze the performance of last week\'s email campaign',
                'project' => 'Email Marketing',
                'client' => 'EcommerceCo',
                'priority' => 'low',
                'status' => 'pending',
                'estimated_time' => 0.5,
                'due_date' => today(),
                'due_time' => '17:00',
            ],
        ];

        foreach ($tasks as $taskData) {
            Task::create([
                'user_id' => $user->id,
                ...$taskData,
            ]);
        }

        $this->command->info('Created ' . count($tasks) . ' tasks');

        // Create events for today
        $events = [
            [
                'title' => 'Team Standup',
                'description' => 'Daily team standup meeting',
                'type' => 'meeting',
                'event_date' => today(),
                'start_time' => '09:00',
                'end_time' => '09:15',
            ],
            [
                'title' => 'Design Review',
                'description' => 'Review homepage design with the team',
                'type' => 'review',
                'event_date' => today(),
                'start_time' => '11:00',
                'end_time' => '12:00',
            ],
            [
                'title' => 'Client Call - FashionBrand',
                'description' => 'Q2 strategy discussion',
                'type' => 'meeting',
                'event_date' => today(),
                'start_time' => '15:00',
                'end_time' => '16:00',
            ],
            [
                'title' => 'Weekly Planning',
                'description' => 'Plan tasks for next week',
                'type' => 'planning',
                'event_date' => today(),
                'start_time' => '17:30',
                'end_time' => '18:00',
            ],
        ];

        foreach ($events as $eventData) {
            Event::create([
                'user_id' => $user->id,
                ...$eventData,
            ]);
        }

        $this->command->info('Created ' . count($events) . ' events');
        $this->command->info('My Day seed data created successfully!');
    }
}
