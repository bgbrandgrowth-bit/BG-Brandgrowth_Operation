<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('crm_leads', function (Blueprint $table) {
            $table->string('service_type', 100)->nullable()->after('source');
        });

        Schema::table('crm_clients', function (Blueprint $table) {
            $table->string('service_type', 100)->nullable()->after('source');
        });
    }

    public function down(): void
    {
        Schema::table('crm_leads', function (Blueprint $table) {
            $table->dropColumn('service_type');
        });
        Schema::table('crm_clients', function (Blueprint $table) {
            $table->dropColumn('service_type');
        });
    }
};
