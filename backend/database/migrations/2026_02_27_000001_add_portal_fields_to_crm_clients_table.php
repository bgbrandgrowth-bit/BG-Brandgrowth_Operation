<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('crm_clients', function (Blueprint $table) {
            // Secure token for client portal magic-link / token login
            $table->string('portal_token', 64)->nullable()->unique()->after('notes');
            $table->timestamp('portal_token_expires_at')->nullable()->after('portal_token');

            // Telegram integration: stores the client's chat_id once they start the bot
            $table->string('telegram_chat_id', 64)->nullable()->after('portal_token_expires_at');

            // Optional: link to an internal user account the client can log in with
            $table->unsignedBigInteger('user_id')->nullable()->after('telegram_chat_id');
            $table->foreign('user_id')->references('id')->on('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('crm_clients', function (Blueprint $table) {
            $table->dropForeign(['user_id']);
            $table->dropColumn(['portal_token', 'portal_token_expires_at', 'telegram_chat_id', 'user_id']);
        });
    }
};
