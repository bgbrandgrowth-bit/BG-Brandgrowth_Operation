<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prod_deliverables', function (Blueprint $table) {
            $table->unsignedBigInteger('catalogue_id')->nullable()->after('deliverable_template_id');
            $table->integer('credit_cost')->default(0)->after('catalogue_id');
            $table->string('deduct_type')->default('on_request')->after('credit_cost'); // auto_monthly | on_request
            $table->boolean('credits_deducted')->default(false)->after('deduct_type');
            $table->boolean('is_topup')->default(false)->after('credits_deducted');
            $table->decimal('topup_amount', 8, 2)->nullable()->after('is_topup');
            $table->unsignedBigInteger('override_by')->nullable()->after('topup_amount');
            $table->text('override_reason')->nullable()->after('override_by');

            $table->foreign('catalogue_id')->references('id')->on('credit_catalogue')->nullOnDelete();
            $table->foreign('override_by')->references('id')->on('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('prod_deliverables', function (Blueprint $table) {
            $table->dropForeign(['catalogue_id']);
            $table->dropForeign(['override_by']);
            $table->dropColumn([
                'catalogue_id', 'credit_cost', 'deduct_type',
                'credits_deducted', 'is_topup', 'topup_amount',
                'override_by', 'override_reason',
            ]);
        });
    }
};
