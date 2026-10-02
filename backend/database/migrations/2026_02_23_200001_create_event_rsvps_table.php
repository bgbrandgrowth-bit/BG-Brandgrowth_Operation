<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('event_rsvps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('scheduled_event_id')
                  ->constrained('scheduled_events')
                  ->cascadeOnDelete();
            $table->foreignId('user_id')
                  ->constrained('users')
                  ->cascadeOnDelete();
            // pending | accepted | declined
            $table->string('response', 20)->default('pending');
            $table->timestamp('responded_at')->nullable();
            $table->timestamps();

            // One response per user per event
            $table->unique(['scheduled_event_id', 'user_id']);
            $table->index('user_id');
            $table->index(['user_id', 'response']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_rsvps');
    }
};
