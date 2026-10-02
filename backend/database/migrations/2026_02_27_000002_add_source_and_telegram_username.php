<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Add source to approvals (client_portal | telegram | web)
        Schema::table('approvals', function (Blueprint $table) {
            $table->string('source', 30)->nullable()->default('web')->after('due_date');
        });

        // Add telegram_bot_username to notification_settings
        Schema::table('notification_settings', function (Blueprint $table) {
            $table->string('telegram_bot_username', 100)->nullable()->after('telegram_group_id');
        });
    }

    public function down(): void
    {
        Schema::table('approvals', function (Blueprint $table) {
            $table->dropColumn('source');
        });

        Schema::table('notification_settings', function (Blueprint $table) {
            $table->dropColumn('telegram_bot_username');
        });
    }
};
