<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('training_programs', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('type')->default('course');
            $table->string('delivery_mode')->default('live');
            $table->string('level')->default('beginner');
            $table->string('status')->default('draft');
            $table->text('summary')->nullable();
            $table->text('objectives')->nullable();
            $table->text('audience')->nullable();
            $table->foreignId('instructor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('capacity')->default(0);
            $table->unsignedInteger('enrolled_count')->default(0);
            $table->unsignedSmallInteger('modules_count')->default(0);
            $table->unsignedSmallInteger('sessions_count')->default(0);
            $table->unsignedTinyInteger('completion_rate')->default(0);
            $table->decimal('rating', 3, 2)->nullable();
            $table->decimal('price', 12, 2)->default(0);
            $table->string('currency', 10)->default('USD');
            $table->string('location')->nullable();
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->dateTime('next_session_at')->nullable();
            $table->json('tags')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['status', 'start_date']);
            $table->index(['type', 'delivery_mode']);
            $table->index('instructor_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('training_programs');
    }
};