<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Change quota columns from UNSIGNED SMALLINT to signed SMALLINT so that
     * decrement operations never trigger a BIGINT UNSIGNED out-of-range error.
     * A CHECK CONSTRAINT ensures the value never drops below 0 at the DB level.
     */
    public function up(): void
    {
        Schema::table('contract_period_quotas', function (Blueprint $table) {
            $table->smallInteger('allocated')->default(0)->change();
            $table->smallInteger('used')->default(0)->change();
            $table->smallInteger('carry_over_in')->default(0)->change();
        });

        // Add check constraints to prevent negative values at the DB level
        \DB::statement('ALTER TABLE contract_period_quotas
            ADD CONSTRAINT chk_used_non_negative         CHECK (`used` >= 0),
            ADD CONSTRAINT chk_allocated_non_negative    CHECK (`allocated` >= 0),
            ADD CONSTRAINT chk_carry_over_non_negative   CHECK (`carry_over_in` >= 0)
        ');
    }

    public function down(): void
    {
        // Drop check constraints (MySQL 8.0+)
        \DB::statement('ALTER TABLE contract_period_quotas
            DROP CONSTRAINT IF EXISTS chk_used_non_negative,
            DROP CONSTRAINT IF EXISTS chk_allocated_non_negative,
            DROP CONSTRAINT IF EXISTS chk_carry_over_non_negative
        ');

        Schema::table('contract_period_quotas', function (Blueprint $table) {
            $table->unsignedSmallInteger('allocated')->default(0)->change();
            $table->unsignedSmallInteger('used')->default(0)->change();
            $table->unsignedSmallInteger('carry_over_in')->default(0)->change();
        });
    }
};
