<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prod_time_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('prod_task_id')->constrained('prod_tasks')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedSmallInteger('minutes');   // time spent
            $table->text('note')->nullable();
            $table->date('logged_at');
            $table->timestamps();

            $table->index('prod_task_id');
            $table->index('user_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prod_time_logs');
    }
};
