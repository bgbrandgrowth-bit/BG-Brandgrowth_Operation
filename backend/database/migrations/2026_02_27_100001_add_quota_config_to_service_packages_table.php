<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('service_packages', function (Blueprint $table) {
            // JSON object mapping deliverable type → monthly quota
            // e.g. {"design":8,"video":4,"post":12,"ads":2,"copy":6}
            $table->json('quota_config')->nullable()->after('is_active');
        });
    }

    public function down(): void
    {
        Schema::table('service_packages', function (Blueprint $table) {
            $table->dropColumn('quota_config');
        });
    }
};
