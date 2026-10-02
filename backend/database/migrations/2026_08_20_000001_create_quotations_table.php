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
        Schema::create('quotations', function (Blueprint $table) {
            $table->id();
            $table->string('quote_number')->unique();
            $table->foreignId('crm_client_id')->nullable()->constrained('crm_clients')->onDelete('set null');
            $table->string('client_name');
            $table->string('client_company')->nullable();
            $table->string('client_email')->nullable();
            $table->string('client_phone')->nullable();
            $table->string('client_address')->nullable();
            
            $table->foreignId('service_package_id')->nullable()->constrained('service_packages')->onDelete('set null');
            $table->string('package_name')->nullable();
            
            $table->string('status')->default('draft'); // draft, sent, accepted, rejected, expired
            $table->decimal('subtotal', 12, 2)->default(0);
            $table->decimal('discount_amount', 12, 2)->default(0);
            $table->decimal('tax_percent', 5, 2)->default(0);
            $table->decimal('tax_amount', 12, 2)->default(0);
            $table->decimal('total_amount', 12, 2)->default(0);
            $table->string('currency', 10)->default('USD');
            
            $table->integer('total_monthly_credits')->default(0);
            $table->decimal('total_savings', 12, 2)->default(0);
            
            $table->date('valid_until')->nullable();
            $table->string('payment_terms')->nullable();
            $table->text('notes')->nullable();
            $table->text('terms')->nullable();
            $table->json('items')->nullable();
            
            $table->foreignId('created_by')->nullable()->constrained('users')->onDelete('set null');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('quotations');
    }
};
