<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prod_deliverables', function (Blueprint $table) {
            // Timestamp when the deliverable was first assigned to a user
            $table->timestamp('assigned_at')->nullable()->after('assigned_to');
            // Who made the assignment (for audit / KPI — can differ from the assignee)
            $table->foreignId('assigned_by')->nullable()->after('assigned_at')
                  ->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('prod_deliverables', function (Blueprint $table) {
            $table->dropForeign(['assigned_by']);
            $table->dropColumn(['assigned_at', 'assigned_by']);
        });
    }
};
