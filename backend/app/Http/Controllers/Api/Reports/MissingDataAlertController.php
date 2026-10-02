<?php

namespace App\Http\Controllers\Api\Reports;

use App\Http\Controllers\Controller;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class MissingDataAlertController extends Controller
{
    public function index(Request $request)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $alerts = [];

        // ── Schema alerts ────────────────────────────────────────────────
        $schemaChecks = [
            ['table' => 'prod_tasks',        'column' => 'completed_at',       'label' => 'prod_tasks.completed_at'],
            ['table' => 'prod_tasks',        'column' => 'blocked_flag',        'label' => 'prod_tasks.blocked_flag'],
            ['table' => 'prod_tasks',        'column' => 'root_cause_category', 'label' => 'prod_tasks.root_cause_category'],
            ['table' => 'prod_deliverables', 'column' => 'completed_at',        'label' => 'prod_deliverables.completed_at'],
            ['table' => 'prod_deliverables', 'column' => 'qa_status',           'label' => 'prod_deliverables.qa_status'],
            ['table' => 'prod_deliverables', 'column' => 'revision_count',      'label' => 'prod_deliverables.revision_count'],
            ['table' => 'attendance_records','column' => 'late_minutes',         'label' => 'attendance_records.late_minutes'],
            ['table' => 'leave_requests',    'column' => 'approved_by',          'label' => 'leave_requests.approved_by'],
        ];

        $schemaMissing = [];
        foreach ($schemaChecks as $check) {
            if (!Schema::hasColumn($check['table'], $check['column'])) {
                $schemaMissing[] = $check['label'];
            }
        }

        if (!empty($schemaMissing)) {
            $alerts[] = [
                'type'    => 'schema',
                'level'   => 'critical',
                'title'   => 'Missing Schema Columns',
                'count'   => count($schemaMissing),
                'items'   => $schemaMissing,
            ];
        }

        // ── Data quality alerts ──────────────────────────────────────────
        $tasksMissingDueDate = DB::table('prod_tasks')
            ->whereNull('due_date')
            ->whereNotIn('status', ['done', 'completed', 'cancelled'])
            ->whereNull('deleted_at')
            ->count();

        if ($tasksMissingDueDate > 0) {
            $alerts[] = [
                'type'  => 'data',
                'level' => 'warning',
                'title' => 'Tasks Missing Due Date',
                'count' => $tasksMissingDueDate,
                'items' => [],
            ];
        }

        $tasksMissingAssignee = DB::table('prod_tasks')
            ->whereNull('assignee_id')
            ->whereNotIn('status', ['done', 'completed', 'cancelled'])
            ->whereNull('deleted_at')
            ->count();

        if ($tasksMissingAssignee > 0) {
            $alerts[] = [
                'type'  => 'data',
                'level' => 'warning',
                'title' => 'Tasks Missing Assignee',
                'count' => $tasksMissingAssignee,
                'items' => [],
            ];
        }

        $deliverablesMissingDueDate = DB::table('prod_deliverables')
            ->whereNull('due_date')
            ->whereNotIn('status', ['done', 'completed', 'cancelled'])
            ->whereNull('deleted_at')
            ->count();

        if ($deliverablesMissingDueDate > 0) {
            $alerts[] = [
                'type'  => 'data',
                'level' => 'warning',
                'title' => 'Deliverables Missing Due Date',
                'count' => $deliverablesMissingDueDate,
                'items' => [],
            ];
        }

        // ── Relationship alerts ──────────────────────────────────────────
        $orphanedTasks = DB::table('prod_tasks')
            ->whereNotExists(function ($q) {
                $q->select(DB::raw(1))
                  ->from('prod_deliverables')
                  ->whereColumn('prod_deliverables.id', 'prod_tasks.prod_deliverable_id')
                  ->whereNull('prod_deliverables.deleted_at');
            })
            ->whereNull('prod_tasks.deleted_at')
            ->count();

        if ($orphanedTasks > 0) {
            $alerts[] = [
                'type'  => 'relationship',
                'level' => 'critical',
                'title' => 'Tasks Linked to Deleted Deliverables',
                'count' => $orphanedTasks,
                'items' => [],
            ];
        }

        $requestsNotConverted = DB::table('prod_request_inbox')
            ->where('status', 'approved')
            ->whereNull('converted_deliverable_id')
            ->whereNull('deleted_at')
            ->where('created_at', '<', Carbon::now()->subDays(7)->toDateTimeString())
            ->count();

        if ($requestsNotConverted > 0) {
            $alerts[] = [
                'type'  => 'relationship',
                'level' => 'warning',
                'title' => 'Approved Requests Not Converted (>7 days)',
                'count' => $requestsNotConverted,
                'items' => [],
            ];
        }

        // ── Reporting readiness ──────────────────────────────────────────
        $readiness = [
            'qa_metrics_available'         => Schema::hasColumn('prod_tasks', 'review_status'),
            'root_cause_analytics_ready'   => Schema::hasColumn('prod_tasks', 'root_cause_category'),
            'on_time_reporting_accurate'   => Schema::hasColumn('prod_tasks', 'completed_at'),
            'deliverable_qa_ready'         => Schema::hasColumn('prod_deliverables', 'qa_status'),
            'leave_approval_tracked'       => Schema::hasColumn('leave_requests', 'approved_by'),
            'attendance_detail_tracked'    => Schema::hasColumn('attendance_records', 'late_minutes'),
        ];

        $schemaChecks = collect($schemaChecks)->map(function ($item) {
            return [
                'type' => 'schema',
                'severity' => 'critical',
                'message' => 'Missing schema column',
                'detail' => $item['label'],
            ];
        })->all();

        $dataQuality = [];
        if ($tasksMissingDueDate > 0) {
            $dataQuality[] = [
                'type' => 'data_quality',
                'severity' => 'warning',
                'message' => 'Tasks missing due dates',
                'detail' => "$tasksMissingDueDate task(s) need a due date",
            ];
        }
        if ($tasksMissingAssignee > 0) {
            $dataQuality[] = [
                'type' => 'data_quality',
                'severity' => 'warning',
                'message' => 'Tasks missing assignees',
                'detail' => "$tasksMissingAssignee task(s) need an assignee",
            ];
        }
        if ($deliverablesMissingDueDate > 0) {
            $dataQuality[] = [
                'type' => 'data_quality',
                'severity' => 'warning',
                'message' => 'Deliverables missing due dates',
                'detail' => "$deliverablesMissingDueDate deliverable(s) need a due date",
            ];
        }

        $relationshipIntegrity = [];
        if ($orphanedTasks > 0) {
            $relationshipIntegrity[] = [
                'type' => 'relationship_integrity',
                'severity' => 'critical',
                'message' => 'Tasks linked to deleted deliverables',
                'detail' => "$orphanedTasks task(s) are orphaned",
            ];
        }
        if ($requestsNotConverted > 0) {
            $relationshipIntegrity[] = [
                'type' => 'relationship_integrity',
                'severity' => 'warning',
                'message' => 'Approved requests not converted',
                'detail' => "$requestsNotConverted request(s) still need conversion",
            ];
        }

        $readinessItems = [];
        foreach ($readiness as $key => $ready) {
            $readinessItems[] = [
                'key' => $key,
                'label' => str_replace('_', ' ', ucfirst($key)),
                'ready' => (bool) $ready,
            ];
        }

        $summary = [
            'total_alerts' => count($schemaChecks) + count($dataQuality) + count($relationshipIntegrity),
            'critical_count' => collect([...$schemaChecks, ...$dataQuality, ...$relationshipIntegrity])->where('severity', 'critical')->count(),
            'warning_count' => collect([...$schemaChecks, ...$dataQuality, ...$relationshipIntegrity])->where('severity', 'warning')->count(),
            'info_count' => collect([...$schemaChecks, ...$dataQuality, ...$relationshipIntegrity])->where('severity', 'info')->count(),
            'readiness_score' => count($readinessItems) > 0 ? round((collect($readinessItems)->where('ready', true)->count() / count($readinessItems)) * 100, 1) : 100,
        ];

        return response()->json([
            'success' => true,
            'data' => [
                'schema_checks' => $schemaChecks,
                'data_quality' => $dataQuality,
                'relationship_integrity' => $relationshipIntegrity,
                'readiness' => $readinessItems,
                'summary' => $summary,
                'alerts' => array_merge($schemaChecks, $dataQuality, $relationshipIntegrity),
            ],
        ]);
    }
}
