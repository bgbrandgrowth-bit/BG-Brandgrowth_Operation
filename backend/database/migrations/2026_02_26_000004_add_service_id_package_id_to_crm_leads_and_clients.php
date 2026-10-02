<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('crm_leads', function (Blueprint $table) {
            $table->unsignedBigInteger('service_id')->nullable()->after('service_type');
            $table->unsignedBigInteger('package_id')->nullable()->after('service_id');
            $table->foreign('service_id')->references('id')->on('services')->nullOnDelete();
            $table->foreign('package_id')->references('id')->on('service_packages')->nullOnDelete();
        });

        Schema::table('crm_clients', function (Blueprint $table) {
            $table->unsignedBigInteger('service_id')->nullable()->after('service_type');
            $table->unsignedBigInteger('package_id')->nullable()->after('service_id');
            $table->foreign('service_id')->references('id')->on('services')->nullOnDelete();
            $table->foreign('package_id')->references('id')->on('service_packages')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('crm_leads', function (Blueprint $table) {
            $table->dropForeign(['service_id']);
            $table->dropForeign(['package_id']);
            $table->dropColumn(['service_id', 'package_id']);
        });
        Schema::table('crm_clients', function (Blueprint $table) {
            $table->dropForeign(['service_id']);
            $table->dropForeign(['package_id']);
            $table->dropColumn(['service_id', 'package_id']);
        });
    }
};
