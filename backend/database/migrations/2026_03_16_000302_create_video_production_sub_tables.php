<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Shot list — nested under scenes
        Schema::create('video_production_shots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('scene_id')
                  ->constrained('video_production_scenes')
                  ->cascadeOnDelete();
            $table->foreignId('video_production_id')
                  ->constrained('video_productions')
                  ->cascadeOnDelete();

            $table->unsignedSmallInteger('shot_number')->default(1);
            $table->string('shot_type', 50)->nullable();
            // wide | medium | close_up | extreme_close_up | aerial | POV | over_shoulder | cutaway | other
            $table->string('camera_angle', 50)->nullable();
            // eye_level | high_angle | low_angle | dutch_angle | birds_eye | worms_eye
            $table->string('camera_movement', 50)->nullable();
            // static | pan | tilt | zoom | dolly | tracking | handheld | crane | steadicam
            $table->unsignedSmallInteger('duration_sec')->nullable();
            $table->text('description')->nullable();
            $table->text('notes')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['scene_id', 'sort_order']);
            $table->index('video_production_id');
        });

        // Cast / Actors
        Schema::create('video_production_cast', function (Blueprint $table) {
            $table->id();
            $table->foreignId('video_production_id')
                  ->constrained('video_productions')
                  ->cascadeOnDelete();

            $table->string('name', 200);
            $table->string('character_name', 200)->nullable();
            $table->string('role', 200)->nullable();          // Lead Actor | Supporting | Narrator | Voice Over | Extra
            $table->boolean('is_external')->default(true);    // false = internal staff member
            $table->foreignId('user_id')
                  ->nullable()
                  ->constrained('users')
                  ->nullOnDelete();

            $table->string('email', 200)->nullable();
            $table->string('phone', 50)->nullable();
            $table->string('call_time', 30)->nullable();      // e.g. "08:00"
            $table->json('scene_ids')->nullable();            // array of scene IDs they appear in
            $table->text('costume_notes')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index('video_production_id');
        });

        // Props
        Schema::create('video_production_props', function (Blueprint $table) {
            $table->id();
            $table->foreignId('video_production_id')
                  ->constrained('video_productions')
                  ->cascadeOnDelete();
            $table->foreignId('scene_id')
                  ->nullable()
                  ->constrained('video_production_scenes')
                  ->nullOnDelete();

            $table->string('name', 200);
            $table->unsignedSmallInteger('quantity')->default(1);
            $table->string('responsible_person', 200)->nullable();
            $table->boolean('is_acquired')->default(false);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index('video_production_id');
        });

        // Locations
        Schema::create('video_production_locations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('video_production_id')
                  ->constrained('video_productions')
                  ->cascadeOnDelete();

            $table->string('name', 200);
            $table->text('address')->nullable();
            $table->string('map_url', 500)->nullable();
            $table->date('shoot_date')->nullable();
            $table->string('call_time', 30)->nullable();      // e.g. "07:30"
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index('video_production_id');
        });

        // Checklist
        Schema::create('video_production_checklist', function (Blueprint $table) {
            $table->id();
            $table->foreignId('video_production_id')
                  ->constrained('video_productions')
                  ->cascadeOnDelete();

            $table->string('title', 300);
            $table->string('phase', 30)->default('pre_production');
            // pre_production | production | post_production

            $table->boolean('is_done')->default(false);
            $table->foreignId('assigned_to')
                  ->nullable()
                  ->constrained('users')
                  ->nullOnDelete();
            $table->date('due_date')->nullable();
            $table->text('notes')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['video_production_id', 'phase', 'sort_order'], 'vp_checklist_prod_phase_sort_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('video_production_checklist');
        Schema::dropIfExists('video_production_locations');
        Schema::dropIfExists('video_production_props');
        Schema::dropIfExists('video_production_cast');
        Schema::dropIfExists('video_production_shots');
    }
};
