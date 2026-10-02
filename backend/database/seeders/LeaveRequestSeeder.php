<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use App\Models\LeaveRequest;
use App\Models\User;
use Carbon\Carbon;

class LeaveRequestSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Clear existing leave requests
        LeaveRequest::truncate();

        $users = User::all();
        
        if ($users->count() < 2) {
            $this->command->warn('Not enough users in database. Please seed users first.');
            return;
        }

        // Create diverse leave requests for testing
        $leaveTypes = ['Annual Leave', 'Sick Leave', 'Personal Leave', 'Work from Home'];
        $now = Carbon::now();

        // Pending leave requests (for approvals tab)
        foreach ($users->random(3) as $user) {
            LeaveRequest::create([
                'user_id' => $user->id,
                'type' => $leaveTypes[array_rand($leaveTypes)],
                'start_date' => $now->copy()->addDays(rand(5, 15)),
                'end_date' => $now->copy()->addDays(rand(16, 20)),
                'days' => rand(2, 5),
                'status' => 'pending',
                'reason' => 'Family vacation planned in advance.',
            ]);
        }

        // Approved upcoming leave requests (for team calendar)
        foreach ($users->random(4) as $user) {
            $start = $now->copy()->addDays(rand(1, 30));
            $days = rand(1, 7);
            $end = $start->copy()->addDays($days - 1);
            
            LeaveRequest::create([
                'user_id' => $user->id,
                'type' => $leaveTypes[array_rand($leaveTypes)],
                'start_date' => $start,
                'end_date' => $end,
                'days' => $days,
                'status' => 'approved',
                'reason' => 'Approved leave for personal reasons.',
            ]);
        }

        // Past approved leaves
        foreach ($users->random(2) as $user) {
            $start = $now->copy()->subDays(rand(10, 30));
            $days = rand(2, 5);
            $end = $start->copy()->addDays($days - 1);
            
            LeaveRequest::create([
                'user_id' => $user->id,
                'type' => $leaveTypes[array_rand($leaveTypes)],
                'start_date' => $start,
                'end_date' => $end,
                'days' => $days,
                'status' => 'approved',
                'reason' => 'Medical appointment.',
            ]);
        }

        // Some rejected leaves
        foreach ($users->random(2) as $user) {
            LeaveRequest::create([
                'user_id' => $user->id,
                'type' => $leaveTypes[array_rand($leaveTypes)],
                'start_date' => $now->copy()->addDays(rand(5, 15)),
                'end_date' => $now->copy()->addDays(rand(16, 20)),
                'days' => rand(2, 5),
                'status' => 'rejected',
                'reason' => 'Overlapping with project deadline.',
            ]);
        }

        $this->command->info('Leave requests seeded successfully!');
    }
}

