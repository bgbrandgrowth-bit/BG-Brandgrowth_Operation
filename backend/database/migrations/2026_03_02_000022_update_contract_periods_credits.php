<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contract_periods', function (Blueprint $table) {
            $table->integer('credits_allocated')->default(0)->after('notes');
            $table->integer('credits_rolled_over')->default(0)->after('credits_allocated');
            $table->integer('credits_topup')->default(0)->after('credits_rolled_over');
            $table->boolean('auto_deducted')->default(false)->after('credits_topup');
            $table->timestamp('auto_deducted_at')->nullable()->after('auto_deducted');
        });
    }

    public function down(): void
    {
        Schema::table('contract_periods', function (Blueprint $table) {
            $table->dropColumn(['credits_allocated', 'credits_rolled_over', 'credits_topup', 'auto_deducted', 'auto_deducted_at']);
        });
    }
};
