<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('service_request_fields', function (Blueprint $table) {
            // Optional FK: null = apply to all services in this category
            //              non-null = apply only when this specific service is selected
            $table->foreignId('service_id')
                  ->nullable()
                  ->after('category')
                  ->constrained('services')
                  ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('service_request_fields', function (Blueprint $table) {
            $table->dropForeign(['service_id']);
            $table->dropColumn('service_id');
        });
    }
};
