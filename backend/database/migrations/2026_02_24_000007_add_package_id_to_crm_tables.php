<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('crm_contracts', function (Blueprint $table) {
            $table->foreignId('package_id')
                  ->nullable()
                  ->after('service_id')
                  ->constrained('service_packages')
                  ->nullOnDelete();
        });

        Schema::table('crm_invoices', function (Blueprint $table) {
            $table->foreignId('package_id')
                  ->nullable()
                  ->after('service_id')
                  ->constrained('service_packages')
                  ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('crm_contracts', function (Blueprint $table) {
            $table->dropConstrainedForeignId('package_id');
        });

        Schema::table('crm_invoices', function (Blueprint $table) {
            $table->dropConstrainedForeignId('package_id');
        });
    }
};
