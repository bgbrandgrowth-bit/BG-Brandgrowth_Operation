<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('training_enrollments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('training_program_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('status')->default('enrolled'); // enrolled | in_progress | completed | dropped
            $table->unsignedTinyInteger('progress_pct')->default(0);
            $table->timestamp('enrolled_at')->useCurrent();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->unique(['training_program_id', 'user_id']);
            $table->index(['user_id', 'status']);
            $table->index('training_program_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('training_enrollments');
    }
};
