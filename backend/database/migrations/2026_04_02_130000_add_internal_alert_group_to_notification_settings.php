<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('notification_settings', function (Blueprint $table) {
            $table->string('internal_alert_group_id')->nullable()->after('telegram_group_id');
            $table->boolean('internal_alert_notification')->default(false)->after('todays_schedule_notification');
            $table->text('internal_alert_message_template')->nullable()->after('todays_schedule_message_template');
        });
    }

    public function down(): void
    {
        Schema::table('notification_settings', function (Blueprint $table) {
            $table->dropColumn([
                'internal_alert_group_id',
                'internal_alert_notification',
                'internal_alert_message_template',
            ]);
        });
    }
};
