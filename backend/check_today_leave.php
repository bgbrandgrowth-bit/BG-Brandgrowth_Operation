<?php

require 'vendor/autoload.php';

// Load Laravel environment
$app = require_once __DIR__ . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\LeaveRequest;
use App\Models\User;
use Illuminate\Support\Carbon;

$today = Carbon::today()->toDateString();
$userId = auth()->id() ?? 1; // Default to user 1 if not authenticated

echo "\n=== Leave Request Check for Today ($today) ===\n\n";

// Find leave requests for today
$leaves = LeaveRequest::where('user_id', $userId)
    ->where('status', 'approved')
    ->whereDate('start_date', '<=', $today)
    ->whereDate('end_date', '>=', $today)
    ->get();

if ($leaves->count() === 0) {
    echo "✓ No approved leave requests found for today.\n";
} else {
    echo "⚠ Found " . $leaves->count() . " approved leave request(s) for today:\n\n";
    foreach ($leaves as $leave) {
        echo "  - ID: " . $leave->id . "\n";
        echo "    Type: " . $leave->type . "\n";
        echo "    Period: " . $leave->start_date . " to " . $leave->end_date . "\n";
        echo "    Status: " . $leave->status . "\n";
        echo "    Reason: " . $leave->reason . "\n\n";
    }
    
    echo "To fix this:\n";
    echo "1. Cancel the leave request (update status to 'cancelled')\n";
    echo "2. Or delete the leave record\n";
    echo "3. Or contact your manager to modify the dates\n";
}

echo "\n";
