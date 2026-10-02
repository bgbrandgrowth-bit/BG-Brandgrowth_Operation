<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('notification_settings', function (Blueprint $table) {
            $table->boolean('assignment_delivery_notification')->default(false)->after('internal_alert_notification');
            $table->boolean('assignment_task_notification')->default(false)->after('assignment_delivery_notification');
            $table->text('assignment_delivery_message_template')->nullable()->after('internal_alert_message_template');
            $table->text('assignment_task_message_template')->nullable()->after('assignment_delivery_message_template');
        });
    }

    public function down(): void
    {
        Schema::table('notification_settings', function (Blueprint $table) {
            $table->dropColumn([
                'assignment_delivery_notification',
                'assignment_task_notification',
                'assignment_delivery_message_template',
                'assignment_task_message_template',
            ]);
        });
    }
};
