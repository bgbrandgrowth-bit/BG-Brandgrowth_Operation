<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prod_subtasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('prod_task_id')->constrained('prod_tasks')->cascadeOnDelete();
            $table->string('title');
            $table->boolean('completed')->default(false);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['prod_task_id', 'completed']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prod_subtasks');
    }
};
