<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\AttendanceRecord;
use Carbon\Carbon;

class FixAttendanceHours extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'attendance:fix-hours';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Recalculate hours for all attendance records with check-out times';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $records = AttendanceRecord::whereNotNull('check_out_at')->get();
        $fixed = 0;

        foreach ($records as $record) {
            $checkIn = Carbon::parse($record->check_in_at);
            $checkOut = Carbon::parse($record->check_out_at);
            $hours = abs($checkOut->diffInMinutes($checkIn)) / 60;
            $newHours = round($hours, 1);
            
            if ($record->hours != $newHours) {
                $this->info("Fixing record ID {$record->id}: {$record->hours}h -> {$newHours}h");
                $record->hours = $newHours;
                $record->save();
                $fixed++;
            }
        }

        $this->info("Fixed {$fixed} out of {$records->count()} records.");
        return 0;
    }
}
