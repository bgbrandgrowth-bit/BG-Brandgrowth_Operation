<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Expand the main table
        Schema::table('monthly_finance_reports', function (Blueprint $table) {
            $table->string('report_code')->after('year')->nullable()->unique();
            $table->foreignId('company_id')->nullable()->after('report_code');
            $table->dateTime('locked_at')->nullable()->after('approved_at');
            $table->text('remarks')->nullable()->after('locked_at');
            
            // change status enum size or values contextually (draft, in_review, approved, rejected, locked)
            // MySQL/MariaDB treats enum as string if created as string, but we just leave it string
            $table->text('finance_comment')->nullable();
            $table->text('reviewer_comment')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('reviewed_at')->nullable();
            $table->dateTime('submitted_at')->nullable();
        });

        // 2. Incomes
        Schema::create('monthly_finance_report_incomes', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('monthly_finance_report_id');
            $table->foreign('monthly_finance_report_id', 'fk_mfr_incomes_mfr_id')->references('id')->on('monthly_finance_reports')->cascadeOnDelete();
            $table->string('income_source_type'); // invoice, service, other
            $table->string('income_reference')->nullable();
            $table->date('income_date');
            $table->string('income_description');
            $table->string('income_client_name')->nullable();
            $table->decimal('income_amount', 14, 2)->default(0);
            $table->string('income_status')->default('confirmed'); // pending, received, confirmed
            $table->text('income_note')->nullable();
            $table->timestamps();
        });

        // 3. Payrolls
        Schema::create('monthly_finance_report_payrolls', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('monthly_finance_report_id');
            $table->foreign('monthly_finance_report_id', 'fk_mfr_payrolls_mfr_id')->references('id')->on('monthly_finance_reports')->cascadeOnDelete();
            $table->foreignId('employee_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('staff_no')->nullable();
            $table->string('department')->nullable();
            $table->string('position');
            $table->string('employee_name');
            $table->decimal('base_salary', 14, 2)->default(0);
            $table->integer('working_days')->default(0);
            $table->integer('standard_days')->default(30);
            $table->decimal('payroll_adjustment', 14, 2)->default(0);
            $table->text('payroll_note')->nullable();
            $table->decimal('final_salary', 14, 2)->default(0);
            $table->string('employee_status_note')->nullable();
            $table->timestamps();
        });

        // 4. Expenses (Fixed, Admin, Other)
        Schema::create('monthly_finance_report_expenses', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('monthly_finance_report_id');
            $table->foreign('monthly_finance_report_id', 'fk_mfr_expenses_mfr_id')->references('id')->on('monthly_finance_reports')->cascadeOnDelete();
            $table->string('category'); // fixed, administrative, other
            $table->string('expense_item');
            $table->string('vendor_name')->nullable();
            $table->date('expense_date');
            $table->string('billing_period')->nullable();
            $table->decimal('amount', 14, 2)->default(0);
            $table->string('payment_status')->default('paid'); // unpaid, paid
            $table->string('reference_no')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('note')->nullable();
            $table->timestamps();
        });
        
        // 5. Approvals History / Traceability
        Schema::create('monthly_finance_report_approvals', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('monthly_finance_report_id');
            $table->foreign('monthly_finance_report_id', 'fk_mfr_approvals_mfr_id')->references('id')->on('monthly_finance_reports')->cascadeOnDelete();
            $table->string('action_type'); // submitted, reviewed, approved, rejected, locked
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('comment')->nullable();
            $table->string('from_status')->nullable();
            $table->string('to_status')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('monthly_finance_report_approvals');
        Schema::dropIfExists('monthly_finance_report_expenses');
        Schema::dropIfExists('monthly_finance_report_payrolls');
        Schema::dropIfExists('monthly_finance_report_incomes');

        Schema::table('monthly_finance_reports', function (Blueprint $table) {
            $table->dropForeign(['reviewed_by']);
            $table->dropColumn([
                'report_code',
                'company_id',
                'locked_at',
                'remarks',
                'finance_comment',
                'reviewer_comment',
                'rejection_reason',
                'reviewed_by',
                'reviewed_at',
                'submitted_at',
            ]);
        });
    }
};
