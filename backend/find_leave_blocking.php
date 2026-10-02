<?php

require 'vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\LeaveRequest;

$today = '2026-05-01';

echo "\n=== Finding approved leave for today ===\n\n";

$leaves = LeaveRequest::where('status', 'approved')
    ->whereDate('start_date', '<=', $today)
    ->whereDate('end_date', '>=', $today)
    ->get();

if ($leaves->isEmpty()) {
    echo "✓ No approved leaves blocking today!\n\n";
    exit(0);
}

echo "Found " . count($leaves) . " approved leave request(s) for today:\n\n";

foreach ($leaves as $i => $leave) {
    echo ($i + 1) . ". Leave ID: {$leave->id}\n";
    echo "   User ID: {$leave->user_id}\n";
    echo "   Type: {$leave->type}\n";
    echo "   Period: {$leave->start_date} to {$leave->end_date}\n";
    echo "   Reason: {$leave->reason}\n\n";
}

// Option to delete - prompt for confirmation
echo "To REMOVE these leave requests and allow check-in, run:\n";
echo "   php artisan tinker\n";
echo "   Then paste: LeaveRequest::whereIn('id', [" . $leaves->pluck('id')->implode(', ') . "])->delete()\n\n";

echo "Or to UPDATE status to 'cancelled':\n";
echo "   LeaveRequest::whereIn('id', [" . $leaves->pluck('id')->implode(', ') . "])->update(['status' => 'cancelled'])\n\n";
