<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prod_task_comments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('prod_task_id')->constrained('prod_tasks')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->text('body');
            $table->foreignId('parent_id')->nullable()->constrained('prod_task_comments')->cascadeOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->index('prod_task_id');
            $table->index('parent_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prod_task_comments');
    }
};
