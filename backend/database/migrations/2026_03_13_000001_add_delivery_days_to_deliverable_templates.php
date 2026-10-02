<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('deliverable_templates', function (Blueprint $table) {
            // Minimum calendar days required to complete this type of deliverable.
            // Used to enforce a minimum due-date window when staff/clients create requests
            // and to proportionally auto-assign task due dates when a template is applied.
            $table->unsignedSmallInteger('delivery_days')->nullable()->after('is_active');
        });
    }

    public function down(): void
    {
        Schema::table('deliverable_templates', function (Blueprint $table) {
            $table->dropColumn('delivery_days');
        });
    }
};
