<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\ServiceRequestField;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ServiceRequestFieldController extends Controller
{
    // GET /admin/service-request-fields?category=Design
    public function index(Request $request)
    {
        $query = ServiceRequestField::with('service:id,name')
                    ->orderBy('category')->orderBy('sort_order');

        if ($request->filled('category')) {
            $query->where('category', $request->category);
        }

        $fields = $query->get()->map(function ($f) {
            $f->service_name = $f->service?->name;
            unset($f->service);
            return $f;
        });

        // Group by category
        $grouped = $fields->groupBy('category')->map(fn ($rows) => $rows->values());

        return response()->json([
            'success' => true,
            'data'    => $grouped,
            'flat'    => $fields->values(),
        ]);
    }

    // POST /admin/service-request-fields
    public function store(Request $request)
    {
        $validated = $request->validate([
            'category'    => 'required|string|max:100',
            'service_id'  => 'nullable|integer|exists:services,id',
            'field_key'   => ['required','string','max:100', Rule::unique('service_request_fields')->where('category', $request->category)],
            'label'       => 'required|string|max:255',
            'field_type'  => ['required', Rule::in(['text','textarea','number','select','multiselect'])],
            'options'     => 'nullable|array',
            'options.*'   => 'required|string|max:255',
            'placeholder' => 'nullable|string|max:255',
            'sort_order'  => 'nullable|integer|min:0',
            'is_active'   => 'nullable|boolean',
        ]);

        $field = ServiceRequestField::create([
            'category'    => $validated['category'],
            'service_id'  => $validated['service_id'] ?? null,
            'field_key'   => $validated['field_key'],
            'label'       => $validated['label'],
            'field_type'  => $validated['field_type'],
            'options'     => $validated['options'] ?? null,
            'placeholder' => $validated['placeholder'] ?? null,
            'sort_order'  => $validated['sort_order'] ?? 0,
            'is_active'   => $validated['is_active'] ?? true,
        ]);

        return response()->json(['success' => true, 'data' => $field], 201);
    }

    // PUT /admin/service-request-fields/{id}
    public function update(Request $request, int $id)
    {
        $field = ServiceRequestField::findOrFail($id);

        $validated = $request->validate([
            'category'    => 'sometimes|string|max:100',
            'service_id'  => 'nullable|integer|exists:services,id',
            'field_key'   => ['sometimes','string','max:100',
                Rule::unique('service_request_fields')
                    ->where('category', $request->category ?? $field->category)
                    ->ignore($id),
            ],
            'label'       => 'sometimes|string|max:255',
            'field_type'  => ['sometimes', Rule::in(['text','textarea','number','select','multiselect'])],
            'options'     => 'nullable|array',
            'options.*'   => 'required|string|max:255',
            'placeholder' => 'nullable|string|max:255',
            'sort_order'  => 'nullable|integer|min:0',
            'is_active'   => 'nullable|boolean',
        ]);

        $field->update($validated);

        return response()->json(['success' => true, 'data' => $field]);
    }

    // DELETE /admin/service-request-fields/{id}
    public function destroy(int $id)
    {
        ServiceRequestField::findOrFail($id)->delete();
        return response()->json(['success' => true]);
    }

    // POST /admin/service-request-fields/reorder
    // body: { items: [{ id, sort_order }] }
    public function reorder(Request $request)
    {
        $request->validate([
            'items'             => 'required|array',
            'items.*.id'        => 'required|integer|exists:service_request_fields,id',
            'items.*.sort_order'=> 'required|integer|min:0',
        ]);

        foreach ($request->items as $item) {
            ServiceRequestField::where('id', $item['id'])->update(['sort_order' => $item['sort_order']]);
        }

        return response()->json(['success' => true]);
    }

    // POST /admin/service-request-fields/seed
    // Inserts all default fields (skips duplicates)
    public function seedDefaults()
    {
        $defaults = ServiceRequestField::defaultFields();
        $inserted = 0;

        foreach ($defaults as $category => $fields) {
            foreach ($fields as $f) {
                $exists = ServiceRequestField::where('category', $category)
                    ->where('field_key', $f['field_key'])
                    ->exists();

                if (!$exists) {
                    ServiceRequestField::create(array_merge($f, [
                        'category'  => $category,
                        'is_active' => true,
                    ]));
                    $inserted++;
                }
            }
        }

        return response()->json([
            'success'  => true,
            'inserted' => $inserted,
            'message'  => $inserted > 0
                ? "Inserted {$inserted} default fields."
                : "All defaults already present — nothing inserted.",
        ]);
    }

    // GET /admin/service-request-fields/export
    // Export all fields as CSV file
    public function export()
    {
        $fields = ServiceRequestField::orderBy('category')
                    ->orderBy('sort_order')
                    ->get();

        $csv = fopen('php://memory', 'w');
        fputcsv($csv, [
            'ID', 'Category', 'Service ID', 'Field Key', 'Label',
            'Field Type', 'Placeholder', 'Options', 'Sort Order', 'Is Active'
        ]);

        foreach ($fields as $f) {
            fputcsv($csv, [
                $f->id,
                $f->category,
                $f->service_id ?? '',
                $f->field_key,
                $f->label,
                $f->field_type,
                $f->placeholder ?? '',
                $f->options ? implode('|', $f->options) : '',
                $f->sort_order,
                $f->is_active ? 'Yes' : 'No',
            ]);
        }

        rewind($csv);
        $output = stream_get_contents($csv);
        fclose($csv);

        return response($output, 200)
                ->header('Content-Type', 'text/csv')
                ->header('Content-Disposition', 'attachment; filename="request-fields-export-' . date('Y-m-d') . '.csv"');
    }

    // POST /admin/service-request-fields/import
    // Import fields from CSV file
    public function import(Request $request)
    {
        $request->validate([
            'file' => 'required|file|mimes:csv,txt|max:5120', // 5MB max
        ]);

        $file = $request->file('file');
        $imported = 0;

        try {
            $handle = fopen($file->getRealPath(), 'r');
            $header = fgetcsv($handle); // Skip header row

            while (($row = fgetcsv($handle)) !== false) {
                if (empty($row) || count($row) < 4) continue; // Skip empty rows

                $data = [
                    'category'    => trim($row[1] ?? ''),
                    'service_id'  => !empty($row[2]) ? (int)$row[2] : null,
                    'field_key'   => trim($row[3] ?? ''),
                    'label'       => trim($row[4] ?? ''),
                    'field_type'  => trim($row[5] ?? 'text'),
                    'placeholder' => !empty($row[6]) ? trim($row[6]) : null,
                    'options'     => !empty($row[7]) ? array_map('trim', explode('|', $row[7])) : null,
                    'sort_order'  => isset($row[8]) ? (int)$row[8] : 0,
                    'is_active'   => strtolower(trim($row[9] ?? 'yes')) === 'yes',
                ];

                // Validate required fields
                if (empty($data['category']) || empty($data['field_key']) || empty($data['label'])) {
                    continue;
                }

                // Find or create field
                $field = ServiceRequestField::firstOrCreate(
                    [
                        'category'   => $data['category'],
                        'field_key'  => $data['field_key'],
                    ],
                    $data
                );

                // If found existing, update it
                if (!$field->wasRecentlyCreated) {
                    $field->update($data);
                }

                $imported++;
            }

            fclose($handle);

            return response()->json([
                'success'  => true,
                'imported' => $imported,
                'message'  => "Imported {$imported} field(s) successfully.",
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Import failed: ' . $e->getMessage(),
            ], 422);
        }
    }
}
