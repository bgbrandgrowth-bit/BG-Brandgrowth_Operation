<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('crm_clients', function (Blueprint $table) {
            $table->string('telegram_group_id', 50)->nullable()->after('telegram_chat_id');
            $table->boolean('telegram_notify_requests')->default(true)->after('telegram_group_id');
            $table->boolean('telegram_notify_deliverables')->default(true)->after('telegram_notify_requests');
        });
    }

    public function down(): void
    {
        Schema::table('crm_clients', function (Blueprint $table) {
            $table->dropColumn(['telegram_group_id', 'telegram_notify_requests', 'telegram_notify_deliverables']);
        });
    }
};
