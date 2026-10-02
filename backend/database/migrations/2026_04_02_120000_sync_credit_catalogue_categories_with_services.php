<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('credit_catalogue') || !Schema::hasTable('services')) {
            return;
        }

        $rows = DB::table('credit_catalogue as cc')
            ->join('services as s', 's.id', '=', 'cc.service_id')
            ->select('cc.id', 'cc.category as catalogue_category', 's.category as service_category')
            ->orderBy('cc.id')
            ->get();

        foreach ($rows as $row) {
            $serviceCategory = $row->service_category;
            $catalogueCategory = $row->catalogue_category;

            if ($serviceCategory === $catalogueCategory) {
                continue;
            }

            DB::table('credit_catalogue')
                ->where('id', $row->id)
                ->update([
                    'category' => $serviceCategory,
                    'updated_at' => now(),
                ]);
        }
    }

    public function down(): void
    {
        // One-way data normalization.
    }
};
