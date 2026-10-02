<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Approval;
use App\Models\CrmClient;
use App\Models\CrmInvoice;
use App\Models\ProdRequestInbox;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Http\JsonResponse;

class RecycleBinController extends Controller
{
    private array $modelMap = [
        'project'       => Project::class,
        'task'          => Task::class,
        'approval'      => Approval::class,
        'invoice'       => CrmInvoice::class,
        'client'        => CrmClient::class,
        'inbox_request' => ProdRequestInbox::class,
    ];

    public function index(): JsonResponse
    {
        $results = [];

        foreach ($this->modelMap as $key => $class) {
            $items = $class::onlyTrashed()
                ->where('deleted_at', '>=', now()->subDays(30))
                ->get()
                ->map(fn($m) => [
                    'type'       => $key,
                    'id'         => $m->id,
                    'label'      => $m->name
                                 ?? $m->title
                                 ?? $m->invoice_number
                                 ?? $m->company_name
                                 ?? ('#' . $m->id),
                    'deleted_at' => $m->deleted_at,
                    'expires_at' => $m->deleted_at->addDays(30),
                    'days_left'  => (int) now()->diffInDays($m->deleted_at->addDays(30), false),
                ]);

            $results = array_merge($results, $items->toArray());
        }

        usort($results, fn($a, $b) =>
            strtotime($b['deleted_at']) <=> strtotime($a['deleted_at'])
        );

        return response()->json($results);
    }

    public function restore(string $type, int $id): JsonResponse
    {
        $class = $this->modelMap[$type] ?? null;
        if (!$class) {
            return response()->json(['message' => 'Invalid type'], 422);
        }

        $model = $class::onlyTrashed()->findOrFail($id);
        $model->restore();

        ActivityLog::record('restored', $model, [], [], 'staff_dashboard');

        return response()->json(['message' => ucfirst($type) . ' restored successfully']);
    }

    public function forceDelete(string $type, int $id): JsonResponse
    {
        $class = $this->modelMap[$type] ?? null;
        if (!$class) {
            return response()->json(['message' => 'Invalid type'], 422);
        }

        $model = $class::onlyTrashed()->findOrFail($id);

        ActivityLog::record('permanently_deleted', $model, $model->toArray(), [], 'staff_dashboard');

        $model->forceDelete();

        return response()->json(['message' => ucfirst($type) . ' permanently deleted']);
    }
}
