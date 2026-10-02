<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prod_deliverables', function (Blueprint $table) {
            // Monthly period this deliverable belongs to
            $table->foreignId('contract_period_id')
                  ->nullable()
                  ->after('crm_contract_id')
                  ->constrained('contract_periods')
                  ->nullOnDelete();

            // Date the request was received (drives period assignment via cutoff rule)
            $table->date('request_date')->nullable()->after('contract_period_id');

            // Who made the request
            $table->string('requested_by', 10)->default('staff')->after('request_date'); // staff | client
            $table->foreignId('requested_by_user_id')
                  ->nullable()
                  ->after('requested_by')
                  ->constrained('users')
                  ->nullOnDelete();

            // Extra-service fields (when quota ran out but we still deliver)
            $table->boolean('is_extra')->default(false)->after('quota_consumed');
            $table->decimal('extra_charge', 10, 2)->nullable()->after('is_extra');

            // Carry-over (moved from a previous month that couldn't finish)
            $table->boolean('is_carry_over')->default(false)->after('extra_charge');
            $table->text('carry_over_note')->nullable()->after('is_carry_over');

            // Template used to seed this deliverable's task groups/tasks
            $table->foreignId('deliverable_template_id')
                  ->nullable()
                  ->after('carry_over_note')
                  ->constrained('deliverable_templates')
                  ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('prod_deliverables', function (Blueprint $table) {
            $table->dropForeign(['contract_period_id']);
            $table->dropForeign(['requested_by_user_id']);
            $table->dropForeign(['deliverable_template_id']);
            $table->dropColumn([
                'contract_period_id', 'request_date', 'requested_by',
                'requested_by_user_id', 'is_extra', 'extra_charge',
                'is_carry_over', 'carry_over_note', 'deliverable_template_id',
            ]);
        });
    }
};
