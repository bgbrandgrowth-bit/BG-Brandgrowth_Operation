<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ─── Contract Period (one row per billing month per contract) ──────
        Schema::create('contract_periods', function (Blueprint $table) {
            $table->id();
            $table->foreignId('crm_contract_id')
                  ->constrained('crm_contracts')
                  ->cascadeOnDelete();
            // e.g. "2026-03"  (YYYY-MM)
            $table->string('period_month', 7);
            $table->date('period_start');
            $table->date('period_end');
            $table->date('request_cutoff')->nullable();   // last day client can request for this period
            $table->string('status', 20)->default('open'); // open | locked | closed
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['crm_contract_id', 'period_month']);
            $table->index('status');
        });

        // ─── Quota row per deliverable type per period ─────────────────────
        Schema::create('contract_period_quotas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('contract_period_id')
                  ->constrained('contract_periods')
                  ->cascadeOnDelete();
            $table->string('quota_type', 30); // design | video | post | ads | copy | other
            $table->unsignedSmallInteger('allocated')->default(0);  // from package plan
            $table->unsignedSmallInteger('used')->default(0);       // non-cancelled deliverables
            $table->unsignedSmallInteger('carry_over_in')->default(0); // carried in from prev month
            $table->timestamps();

            $table->unique(['contract_period_id', 'quota_type']);
            $table->index('quota_type');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('contract_period_quotas');
        Schema::dropIfExists('contract_periods');
    }
};
