<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('monthly_finance_reports', function (Blueprint $table) {
            $table->id();
            $table->unsignedTinyInteger('month');
            $table->unsignedSmallInteger('year');
            $table->string('title');
            $table->string('status')->default('draft'); // draft, under_review, final, archived
            $table->text('executive_summary')->nullable();
            $table->text('income_summary')->nullable();
            $table->text('expense_summary')->nullable();
            $table->text('receivable_summary')->nullable();
            $table->text('payable_summary')->nullable();
            $table->text('risk_notes')->nullable();
            $table->text('next_month_focus')->nullable();
            $table->dateTime('generated_at')->nullable();
            $table->foreignId('generated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('approved_at')->nullable();
            $table->unique(['month', 'year']);
            $table->timestamps();
        });

        Schema::create('monthly_finance_report_kpis', function (Blueprint $table) {
            $table->id();
            $table->foreignId('monthly_finance_report_id')->constrained('monthly_finance_reports')->cascadeOnDelete();
            $table->string('section_key');
            $table->string('kpi_key');
            $table->string('kpi_name');
            $table->decimal('value', 14, 2)->nullable();
            $table->decimal('previous_value', 14, 2)->nullable();
            $table->decimal('delta_value', 14, 2)->nullable();
            $table->string('unit')->nullable();
            $table->string('status')->nullable();
            $table->json('meta_json')->nullable();
            $table->timestamps();
        });

        Schema::create('monthly_finance_report_actions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('monthly_finance_report_id')->constrained('monthly_finance_reports')->cascadeOnDelete();
            $table->string('section_key')->nullable();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('priority')->default('medium'); // high, medium, low
            $table->foreignId('owner_id')->nullable()->constrained('users')->nullOnDelete();
            $table->date('due_date')->nullable();
            $table->string('status')->default('open'); // open, in_progress, done
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('monthly_finance_report_actions');
        Schema::dropIfExists('monthly_finance_report_kpis');
        Schema::dropIfExists('monthly_finance_reports');
    }
};
