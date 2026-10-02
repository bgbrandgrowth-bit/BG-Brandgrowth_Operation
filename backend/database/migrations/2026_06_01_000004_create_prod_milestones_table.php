<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prod_milestones', function (Blueprint $table) {
            $table->id();
            $table->foreignId('crm_contract_id')->constrained('crm_contracts')->cascadeOnDelete();
            $table->string('title');
            $table->date('due_date')->nullable();
            $table->enum('status', ['pending', 'in_progress', 'completed', 'blocked'])->default('pending');
            $table->text('description')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
            $table->softDeletes();

            $table->index('crm_contract_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prod_milestones');
    }
};
