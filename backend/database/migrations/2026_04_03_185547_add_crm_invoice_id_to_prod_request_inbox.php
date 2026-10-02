<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('prod_request_inbox', function (Blueprint $table) {
            $table->unsignedBigInteger('crm_invoice_id')->nullable()->after('crm_contract_id');
            $table->foreign('crm_invoice_id')->references('id')->on('crm_invoices')->nullOnDelete();
            $table->index('crm_invoice_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('prod_request_inbox', function (Blueprint $table) {
            $table->dropForeign(['crm_invoice_id']);
            $table->dropIndex(['crm_invoice_id']);
            $table->dropColumn('crm_invoice_id');
        });
    }
};
