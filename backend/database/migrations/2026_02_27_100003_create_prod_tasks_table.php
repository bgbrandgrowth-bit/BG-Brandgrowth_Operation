<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prod_tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('prod_deliverable_id')->constrained('prod_deliverables')->cascadeOnDelete();
            $table->foreignId('crm_contract_id')->constrained('crm_contracts')->cascadeOnDelete();
            $table->string('title');
            $table->string('type', 30)->nullable();           // design | video | post | ads | copy | other
            $table->string('status', 30)->default('pending');
            // pending | in_progress | review | done | cancelled
            $table->foreignId('assignee_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('priority', 20)->default('medium');
            // low | medium | high | urgent
            $table->date('due_date')->nullable();
            $table->text('description')->nullable();
            $table->boolean('from_template')->default(false);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['crm_contract_id', 'status']);
            $table->index(['assignee_id', 'status']);
            $table->index('due_date');
            $table->index('priority');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prod_tasks');
    }
};
