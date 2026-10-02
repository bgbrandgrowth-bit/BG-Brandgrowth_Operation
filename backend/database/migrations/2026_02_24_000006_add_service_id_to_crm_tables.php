<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('crm_invoices', function (Blueprint $table) {
            $table->foreignId('service_id')
                  ->nullable()
                  ->after('crm_lead_id')
                  ->constrained('services')
                  ->nullOnDelete();
        });

        Schema::table('crm_contracts', function (Blueprint $table) {
            $table->foreignId('service_id')
                  ->nullable()
                  ->after('crm_lead_id')
                  ->constrained('services')
                  ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('crm_invoices', function (Blueprint $table) {
            $table->dropConstrainedForeignId('service_id');
        });

        Schema::table('crm_contracts', function (Blueprint $table) {
            $table->dropConstrainedForeignId('service_id');
        });
    }
};
