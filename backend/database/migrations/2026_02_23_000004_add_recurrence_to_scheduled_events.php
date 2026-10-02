<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('scheduled_events', function (Blueprint $table) {
            // none = one-time, daily = every day, weekdays = Mon-Fri, weekly = custom days
            $table->enum('recurrence_type', ['none', 'daily', 'weekdays', 'weekly'])
                  ->default('none')
                  ->after('is_active');
            // JSON array of day-of-week numbers (0=Sun,1=Mon,...,6=Sat) used when recurrence_type=weekly
            $table->json('recurrence_days')->nullable()->after('recurrence_type');
        });
    }

    public function down(): void
    {
        Schema::table('scheduled_events', function (Blueprint $table) {
            $table->dropColumn(['recurrence_type', 'recurrence_days']);
        });
    }
};
