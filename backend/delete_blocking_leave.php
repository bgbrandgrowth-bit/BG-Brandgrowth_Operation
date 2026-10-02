<?php

require 'vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\LeaveRequest;

$leaves = LeaveRequest::where('status', 'approved')
    ->whereDate('start_date', '<=', '2026-05-01')
    ->whereDate('end_date', '>=', '2026-05-01')
    ->get();

if ($leaves->isEmpty()) {
    echo "No approved leaves found for today.\n";
    exit(0);
}

echo "Found " . count($leaves) . " approved leave(s) for today:\n";
foreach ($leaves as $leave) {
    echo "  ID: " . $leave->id . " (User: " . $leave->user_id . ", Type: " . $leave->type . ")\n";
}

// Delete them
$count = $leaves->count();
LeaveRequest::whereIn('id', $leaves->pluck('id'))->delete();
echo "\nDeleted $count leave request(s). You can now check in!\n";
