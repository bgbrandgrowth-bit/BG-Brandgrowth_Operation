<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('crm_clients', function (Blueprint $table) {
            $table->text('request_message_template')->nullable()->after('telegram_notify_requests');
            $table->text('delivery_message_template')->nullable()->after('telegram_notify_deliverables');
        });
    }

    public function down(): void
    {
        Schema::table('crm_clients', function (Blueprint $table) {
            $table->dropColumn(['request_message_template', 'delivery_message_template']);
        });
    }
};
