<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('training_program_lessons', function (Blueprint $table) {
            $table->id();
            $table->foreignId('training_program_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->text('content')->nullable();          // markdown / HTML lecture notes
            $table->string('video_url')->nullable();      // embed link (YouTube, Vimeo, etc.)
            $table->string('resource_url')->nullable();   // downloadable file URL
            $table->unsignedSmallInteger('duration_minutes')->default(0);
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->boolean('is_published')->default(false);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['training_program_id', 'sort_order']);
            $table->index('is_published');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('training_program_lessons');
    }
};
