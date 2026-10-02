<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prod_deliverables', function (Blueprint $table) {
            $table->id();
            $table->foreignId('crm_contract_id')->constrained('crm_contracts')->cascadeOnDelete();
            $table->string('name');
            $table->string('type', 30)->default('design');
            // design | video | post | ads | copy | other
            $table->string('status', 30)->default('pending');
            // pending | in_progress | review | done | cancelled
            $table->date('due_date')->nullable();
            $table->string('assigned_team', 150)->nullable();
            $table->text('notes')->nullable();
            $table->unsignedSmallInteger('quota_consumed')->default(1);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['crm_contract_id', 'status']);
            $table->index('type');
            $table->index('due_date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prod_deliverables');
    }
};
