<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('crm_commissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('crm_lead_id')->nullable()->constrained('crm_leads')->nullOnDelete();
            $table->foreignId('crm_invoice_id')->nullable()->constrained('crm_invoices')->nullOnDelete();

            $table->decimal('revenue', 14, 2)->default(0);         // revenue this commission is based on
            $table->decimal('rate', 5, 2)->default(10.00);         // commission percentage (e.g. 10.00 = 10%)
            $table->decimal('amount', 14, 2)->default(0);          // computed: revenue * rate / 100
            $table->string('currency', 10)->default('USD');

            $table->string('status', 30)->default('pending');
            // pending | approved | paid | cancelled

            $table->string('period', 20)->nullable();              // e.g. "2026-02" (YYYY-MM)
            $table->text('notes')->nullable();

            $table->date('paid_date')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();

            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'period']);
            $table->index(['status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('crm_commissions');
    }
};
