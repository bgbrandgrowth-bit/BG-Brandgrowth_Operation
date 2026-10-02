<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ─── Deliverable Templates (header) ───────────────────────────────
        Schema::create('deliverable_templates', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('category')->default('design'); // design, video, post, ads, copy, other
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // ─── Task Group Templates (phases inside a template) ───────────────
        Schema::create('task_group_templates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('deliverable_template_id')
                  ->constrained('deliverable_templates')->cascadeOnDelete();
            $table->string('name');
            $table->string('responsible_role')->nullable();
            $table->integer('order_index')->default(0);
            $table->timestamps();
        });

        // ─── Tpl Task Items (tasks + subtasks inside group templates) ───────
        Schema::create('tpl_task_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('task_group_template_id')
                  ->constrained('task_group_templates')->cascadeOnDelete();
            $table->unsignedBigInteger('parent_tpl_task_id')->nullable();
            $table->string('title');
            $table->string('responsible_role')->nullable();
            $table->integer('estimated_hours')->nullable();
            $table->integer('order_index')->default(0);
            $table->timestamps();

            $table->foreign('parent_tpl_task_id')
                  ->references('id')->on('tpl_task_items')
                  ->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tpl_task_items');
        Schema::dropIfExists('task_group_templates');
        Schema::dropIfExists('deliverable_templates');
    }
};
