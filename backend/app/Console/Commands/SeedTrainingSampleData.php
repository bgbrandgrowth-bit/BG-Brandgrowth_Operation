<?php

namespace App\Console\Commands;

use App\Models\CrmClient;
use App\Models\TrainingConsultingSession;
use App\Models\TrainingProgram;
use App\Models\User;
use Illuminate\Console\Command;

class SeedTrainingSampleData extends Command
{
    protected $signature = 'training:seed-sample \
        {--fresh : Delete existing training programs and consulting sessions first} \
        {--programs=8 : Number of sample programs to generate} \
        {--sessions=14 : Number of sample consulting sessions to generate}';

    protected $description = 'Generate realistic sample data for training programs and consulting sessions';

    public function handle(): int
    {
        if ($this->option('fresh')) {
            TrainingConsultingSession::query()->delete();
            TrainingProgram::query()->delete();
            $this->line('Existing training data deleted.');
        }

        $programCount = max(1, (int) $this->option('programs'));
        $sessionCount = max(1, (int) $this->option('sessions'));

        $users = User::query()
            ->where('is_active', true)
            ->whereDoesntHave('roles', fn ($q) => $q->where('slug', 'client'))
            ->orderBy('name')
            ->get(['id', 'name']);

        if ($users->isEmpty()) {
            $this->error('No active internal users found. Create users first before seeding training data.');
            return self::FAILURE;
        }

        $clients = CrmClient::query()->orderBy('company_name')->get(['id', 'company_name', 'contact_name']);

        $programTemplates = [
            ['Digital Marketing Masterclass', 'course', 'live', 'intermediate'],
            ['SEO Technical Bootcamp', 'bootcamp', 'hybrid', 'advanced'],
            ['Social Media Content Workshop', 'workshop', 'onsite', 'beginner'],
            ['Email Growth Clinic', 'clinic', 'recorded', 'intermediate'],
            ['Brand Storytelling Masterclass', 'masterclass', 'live', 'advanced'],
            ['Content Strategy Fundamentals', 'course', 'hybrid', 'beginner'],
            ['Performance Ads Optimization', 'workshop', 'onsite', 'intermediate'],
            ['Analytics and Attribution Deep Dive', 'bootcamp', 'recorded', 'advanced'],
        ];

        $statuses = ['active', 'upcoming', 'draft', 'completed'];
        $locations = ['Online - Zoom', 'HQ Training Room', 'Hybrid Classroom', 'Client Office'];

        for ($i = 0; $i < $programCount; $i++) {
            [$title, $type, $mode, $level] = $programTemplates[$i % count($programTemplates)];
            $status = $statuses[$i % count($statuses)];
            $capacity = 20 + (($i % 6) * 5);
            $enrolled = min($capacity, 8 + (($i * 3) % ($capacity + 1)));
            $price = 1200 + (($i % 7) * 250);
            $startDate = now()->subDays(20)->addDays($i * 7);
            $endDate = (clone $startDate)->addDays(30 + ($i % 4) * 7);
            $instructor = $users[$i % $users->count()];
            $creator = $users[($i + 1) % $users->count()];

            TrainingProgram::create([
                'title' => $title,
                'type' => $type,
                'delivery_mode' => $mode,
                'level' => $level,
                'status' => $status,
                'summary' => 'Hands-on training program focused on practical execution and measurable outcomes.',
                'objectives' => "1) Improve team skills\n2) Standardize campaign quality\n3) Increase delivery velocity",
                'audience' => 'Marketing team, account managers, and content specialists',
                'instructor_id' => $instructor->id,
                'created_by' => $creator->id,
                'capacity' => $capacity,
                'enrolled_count' => $enrolled,
                'modules_count' => 4 + ($i % 7),
                'sessions_count' => 6 + ($i % 9),
                'completion_rate' => min(100, 55 + ($i * 6)),
                'rating' => round(3.8 + (($i % 6) * 0.2), 2),
                'price' => $price,
                'currency' => 'USD',
                'location' => $locations[$i % count($locations)],
                'start_date' => $startDate->toDateString(),
                'end_date' => $endDate->toDateString(),
                'next_session_at' => $status === 'upcoming' || $status === 'active'
                    ? now()->addDays(($i % 10) + 1)->setTime(10 + ($i % 5), 0)
                    : null,
                'tags' => ['marketing', $type, $level],
            ]);
        }

        $sessionTemplates = [
            ['Quarterly Growth Strategy', 'strategy'],
            ['SEO Audit and Roadmap', 'seo'],
            ['Social Campaign Review', 'social'],
            ['Editorial Calendar Planning', 'content'],
            ['Email Funnel Optimization', 'email'],
            ['Performance Account Audit', 'audit'],
            ['Team Enablement Workshop', 'workshop'],
        ];

        $sessionStatuses = ['scheduled', 'completed', 'cancelled'];

        for ($i = 0; $i < $sessionCount; $i++) {
            [$title, $type] = $sessionTemplates[$i % count($sessionTemplates)];
            $status = $sessionStatuses[$i % count($sessionStatuses)];
            $consultant = $users[$i % $users->count()];
            $creator = $users[($i + 2) % $users->count()];
            $client = $clients->isNotEmpty() ? $clients[$i % $clients->count()] : null;
            $scheduledAt = now()->addDays(($i % 12) - 4)->setTime(9 + ($i % 6), 30);
            $duration = 60 + (($i % 5) * 30);
            $rate = 180 + (($i % 8) * 35);

            TrainingConsultingSession::create([
                'title' => $title,
                'service' => $title . ' - advisory session',
                'session_type' => $type,
                'status' => $status,
                'crm_client_id' => $client?->id,
                'client_name' => $client?->company_name ?? ('Prospect ' . ($i + 1)),
                'consultant_id' => $consultant->id,
                'scheduled_at' => $scheduledAt,
                'duration_minutes' => $duration,
                'rate' => $rate,
                'currency' => 'USD',
                'location' => $i % 2 === 0 ? 'Online - Zoom' : 'Client Office',
                'meeting_link' => $i % 2 === 0 ? 'https://meet.example.com/training-' . ($i + 1) : null,
                'notes' => 'Review performance metrics, identify blockers, and align next sprint priorities.',
                'outcomes' => $status === 'completed' ? 'Action plan approved and implementation owners assigned.' : null,
                'follow_up_actions' => $status === 'completed' ? 'Client to share baseline KPIs within 48 hours.' : null,
                'satisfaction_rating' => $status === 'completed' ? round(4 + (($i % 10) / 10), 1) : null,
                'created_by' => $creator->id,
            ]);
        }

        $this->info("Created {$programCount} training programs and {$sessionCount} consulting sessions.");

        return self::SUCCESS;
    }
}
