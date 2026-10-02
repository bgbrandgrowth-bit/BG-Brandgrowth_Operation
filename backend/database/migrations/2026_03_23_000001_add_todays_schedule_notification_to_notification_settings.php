<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('notification_settings', function (Blueprint $table) {
            $table->boolean('todays_schedule_notification')->default(false)->after('birthday_notification');
            $table->text('todays_schedule_message_template')->nullable()->after('birthday_message_template');
        });
    }

    public function down(): void
    {
        Schema::table('notification_settings', function (Blueprint $table) {
            $table->dropColumn(['todays_schedule_notification', 'todays_schedule_message_template']);
        });
    }
};
