<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // shift_type stores which preset is selected (morning/afternoon/flexible/custom)
            $table->enum('shift_type', ['morning', 'afternoon', 'flexible', 'custom'])
                  ->nullable()
                  ->default(null)
                  ->after('work_end_time');

            // work_schedule stores per-day schedule for flexible shift as JSON
            // Format: {"monday":{"start":"09:00","end":"17:00","enabled":true}, ...}
            $table->json('work_schedule')
                  ->nullable()
                  ->after('shift_type');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['shift_type', 'work_schedule']);
        });
    }
};
