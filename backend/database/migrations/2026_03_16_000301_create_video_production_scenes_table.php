<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('video_production_scenes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('video_production_id')
                  ->constrained('video_productions')
                  ->cascadeOnDelete();

            $table->unsignedSmallInteger('scene_number')->default(1);
            $table->string('name', 200)->nullable();
            $table->text('description')->nullable();
            $table->text('script_text')->nullable();         // full dialogue / narration for this scene

            $table->string('location_name', 200)->nullable();
            $table->string('time_of_day', 30)->nullable();   // dawn | morning | afternoon | evening | night
            $table->string('interior_exterior', 10)->nullable(); // INT | EXT | INT/EXT
            $table->unsignedSmallInteger('duration_min')->nullable();

            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['video_production_id', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('video_production_scenes');
    }
};
