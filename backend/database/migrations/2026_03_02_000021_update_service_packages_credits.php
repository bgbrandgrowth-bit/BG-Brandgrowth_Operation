<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('service_packages', function (Blueprint $table) {
            $table->integer('monthly_credits')->default(100)->after('quota_config');
            $table->decimal('topup_rate', 8, 2)->default(2.00)->after('monthly_credits'); // RM per credit
            $table->boolean('credit_rollover')->default(false)->after('topup_rate');
            $table->json('suggested_items')->nullable()->after('credit_rollover');
            // suggested_items: [{"catalogue_id":1,"qty":2,"is_auto":true},...]
        });
    }

    public function down(): void
    {
        Schema::table('service_packages', function (Blueprint $table) {
            $table->dropColumn(['monthly_credits', 'topup_rate', 'credit_rollover', 'suggested_items']);
        });
    }
};
