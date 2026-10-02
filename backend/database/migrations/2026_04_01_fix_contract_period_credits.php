<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contract_periods', function (Blueprint $table) {
            // Add missing columns if they don't exist
            if (!Schema::hasColumn('contract_periods', 'credits_allocated')) {
                $table->integer('credits_allocated')->default(0)->after('status');
            }
            if (!Schema::hasColumn('contract_periods', 'credits_rolled_over')) {
                $table->integer('credits_rolled_over')->default(0)->after('credits_allocated');
            }
            if (!Schema::hasColumn('contract_periods', 'credits_topup')) {
                $table->integer('credits_topup')->default(0)->after('credits_rolled_over');
            }
            if (!Schema::hasColumn('contract_periods', 'credits_used')) {
                $table->integer('credits_used')->default(0)->after('credits_topup');
            }
            if (!Schema::hasColumn('contract_periods', 'credits_remaining')) {
                $table->integer('credits_remaining')->default(0)->after('credits_used');
            }
        });

        // Fix any ContractPeriods with 0 allocation but have a non-zero package monthly_credits
        // This handles the LBC client issue where periods were created without credit allocation
        \DB::statement(<<<'SQL'
            UPDATE contract_periods cp
            JOIN crm_contracts cc ON cc.id = cp.crm_contract_id
            JOIN service_packages sp ON sp.id = cc.package_id
            SET cp.credits_allocated = sp.monthly_credits,
                cp.credits_remaining = sp.monthly_credits - COALESCE(cp.credits_used, 0) - COALESCE(cp.credits_topup, 0)
            WHERE cp.credits_allocated = 0 
              AND sp.monthly_credits > 0
              AND cc.package_id IS NOT NULL
        SQL
        );
    }

    public function down(): void
    {
        // Not safe to drop columns; migration is one-way
    }
};
