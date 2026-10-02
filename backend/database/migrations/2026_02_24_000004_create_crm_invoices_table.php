<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('crm_invoices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('crm_contract_id')->nullable()->constrained('crm_contracts')->nullOnDelete();
            $table->foreignId('crm_client_id')->nullable()->constrained('crm_clients')->nullOnDelete();
            $table->foreignId('crm_lead_id')->nullable()->constrained('crm_leads')->nullOnDelete();

            $table->string('invoice_number', 50)->unique();
            $table->string('client_name');                   // denormalised
            $table->string('service', 150)->nullable();

            $table->decimal('amount', 14, 2)->default(0);
            $table->decimal('tax_amount', 14, 2)->default(0);
            $table->decimal('total_amount', 14, 2)->default(0);
            $table->string('currency', 10)->default('USD');

            $table->string('status', 30)->default('draft');
            // draft | sent | pending | paid | overdue | cancelled

            $table->date('issue_date');
            $table->date('due_date');
            $table->date('paid_date')->nullable();

            $table->text('notes')->nullable();
            $table->string('file_path')->nullable();

            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();

            $table->timestamps();
            $table->softDeletes();

            $table->index(['status']);
            $table->index(['due_date']);
            $table->index(['crm_client_id']);
        });

        // Invoice line items
        Schema::create('crm_invoice_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('crm_invoice_id')->constrained('crm_invoices')->cascadeOnDelete();
            $table->string('description');
            $table->decimal('quantity', 10, 2)->default(1);
            $table->decimal('unit_price', 14, 2)->default(0);
            $table->decimal('total', 14, 2)->default(0);
            $table->unsignedTinyInteger('sort_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('crm_invoice_items');
        Schema::dropIfExists('crm_invoices');
    }
};
