<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('expense_records');
        Schema::create('expense_records', function (Blueprint $table) {
            $table->id();
            $table->string('record_no')->unique();
            $table->foreignId('expense_category_id')->constrained('expense_categories');
            $table->foreignId('department_id')->nullable()->constrained('departments')->nullOnDelete();
            $table->foreignId('client_id')->nullable()->constrained('crm_clients')->nullOnDelete();
            $table->unsignedBigInteger('project_id')->nullable();
            $table->foreignId('payable_id')->nullable()->constrained('payable_records')->nullOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->decimal('amount', 14, 2)->default(0);
            $table->date('expense_date');
            $table->string('payment_method')->nullable(); // cash, bank_transfer, mobile_payment, cheque, other
            $table->string('vendor_name')->nullable();
            $table->string('reference_number')->nullable();
            $table->string('approval_status')->default('draft'); // draft, pending_approval, approved, rejected, cancelled
            $table->string('paid_status')->default('unpaid'); // unpaid, partial, paid
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('approved_at')->nullable();
            $table->string('receipt_attachment_path')->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->constrained('users');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('expense_records');
    }
};
