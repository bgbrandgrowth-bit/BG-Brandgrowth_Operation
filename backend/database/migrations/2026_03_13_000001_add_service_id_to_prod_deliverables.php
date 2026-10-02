<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prod_deliverables', function (Blueprint $table) {
            $table->foreignId('service_id')
                  ->nullable()
                  ->after('type')
                  ->constrained('services')
                  ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('prod_deliverables', function (Blueprint $table) {
            $table->dropForeignIdFor(\App\Models\Service::class);
            $table->dropColumn('service_id');
        });
    }
};
