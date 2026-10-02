<?php

namespace Database\Seeders;

use App\Models\AttendanceRecord;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class AttendanceSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $users = User::where('is_active', true)->get();
        
        // Generate attendance records for the past 60 days (excluding weekends)
        $endDate = Carbon::now();
        $startDate = Carbon::now()->subDays(60);

        echo "Generating attendance records for {$users->count()} users from {$startDate->format('Y-m-d')} to {$endDate->format('Y-m-d')}...\n";

        $totalRecords = 0;

        foreach ($users as $user) {
            $currentDate = $startDate->copy();
            
            while ($currentDate->lte($endDate)) {
                // Skip weekends
                if ($currentDate->isWeekend()) {
                    $currentDate->addDay();
                    continue;
                }

                // Random chance of absence (15% chance)
                if (rand(1, 100) <= 15) {
                    $currentDate->addDay();
                    continue;
                }

                // Determine if employee is late (20% chance)
                $isLate = rand(1, 100) <= 20;
                
                // Generate realistic check-in time
                if ($isLate) {
                    // Late: 9:15 - 10:30 AM
                    $checkInHour = 9;
                    $checkInMinute = rand(15, 90); // 15-90 minutes after 9 AM
                    if ($checkInMinute >= 60) {
                        $checkInHour = 10;
                        $checkInMinute = $checkInMinute - 60;
                    }
                } else {
                    // On time: 8:00 - 9:00 AM
                    $checkInHour = rand(8, 8);
                    $checkInMinute = rand(0, 59);
                }

                $checkInAt = $currentDate->copy()
                    ->setHour($checkInHour)
                    ->setMinute($checkInMinute)
                    ->setSecond(0);

                // Generate check-out time (usually 8-9 hours after check-in)
                $hoursWorked = rand(75, 95) / 10; // 7.5 to 9.5 hours
                $checkOutAt = $checkInAt->copy()->addHours((int)$hoursWorked)->addMinutes(($hoursWorked - (int)$hoursWorked) * 60);

                // 10% chance employee hasn't checked out yet (only for today)
                if ($currentDate->isToday() && rand(1, 100) <= 10) {
                    $checkOutAt = null;
                    $hoursWorked = 0;
                }

                AttendanceRecord::create([
                    'user_id' => $user->id,
                    'date' => $currentDate->format('Y-m-d'),
                    'check_in_at' => $checkInAt,
                    'check_out_at' => $checkOutAt,
                    'hours' => $checkOutAt ? round($hoursWorked, 2) : 0,
                    'status' => $isLate ? 'late' : 'on-time',
                ]);

                $totalRecords++;
                $currentDate->addDay();
            }
        }

        echo "✓ Created {$totalRecords} attendance records successfully!\n";
    }
}
