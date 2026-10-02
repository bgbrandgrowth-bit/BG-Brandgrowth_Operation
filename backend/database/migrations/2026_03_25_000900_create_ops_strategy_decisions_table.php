<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ops_strategy_decisions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('prod_request_inbox_id')->constrained('prod_request_inbox')->cascadeOnDelete();
            $table->foreignId('crm_contract_id')->constrained('crm_contracts')->cascadeOnDelete();

            $table->string('intake_state', 50)->default('new_intake');
            $table->string('planning_state', 50)->default('unplanned');
            $table->string('capacity_state', 50)->default('capacity_available');
            $table->string('decision_state', 50)->nullable();
            $table->string('readiness_state', 50)->default('assignment_pending');

            $table->string('risk_level', 20)->default('low');
            $table->json('risk_flags')->nullable();

            $table->unsignedSmallInteger('workload_points')->default(0);
            $table->decimal('estimated_hours', 8, 2)->nullable();

            $table->foreignId('recommended_assignee_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('decision_notes')->nullable();

            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();

            $table->timestamps();

            $table->unique('prod_request_inbox_id');
            $table->index(['crm_contract_id', 'planning_state']);
            $table->index(['risk_level', 'capacity_state']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ops_strategy_decisions');
    }
};
