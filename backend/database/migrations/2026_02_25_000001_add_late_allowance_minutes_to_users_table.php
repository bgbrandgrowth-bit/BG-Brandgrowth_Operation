<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Grace period (minutes) after work_start_time before a check-in is marked "late".
            // e.g. work_start_time = 09:00, late_allowance_minutes = 15 → late threshold = 09:15
            $table->unsignedSmallInteger('late_allowance_minutes')->default(10)->after('work_end_time');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('late_allowance_minutes');
        });
    }
};
