<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('crm_clients', function (Blueprint $table) {
            // 'lead' = prospect not yet won, 'client' = won / closed deal
            $table->enum('type', ['lead', 'client'])->default('client')->after('source');
            // Link back to the originating lead (nullable for manually-created clients)
            $table->unsignedBigInteger('lead_id')->nullable()->after('type');
            $table->foreign('lead_id')->references('id')->on('crm_leads')->nullOnDelete();

            $table->index('type');
            $table->index('lead_id');
        });
    }

    public function down(): void
    {
        Schema::table('crm_clients', function (Blueprint $table) {
            $table->dropForeign(['lead_id']);
            $table->dropColumn(['type', 'lead_id']);
        });
    }
};
