<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('service_categories', function (Blueprint $table) {
            // Default minimum calendar days for any deliverable in this category.
            // Enforced in the client portal request form and the admin Add Deliverable dialog.
            // Can be overridden per-template using deliverable_templates.delivery_days.
            $table->unsignedSmallInteger('delivery_days')->nullable()->after('sort_order');
        });
    }

    public function down(): void
    {
        Schema::table('service_categories', function (Blueprint $table) {
            $table->dropColumn('delivery_days');
        });
    }
};
