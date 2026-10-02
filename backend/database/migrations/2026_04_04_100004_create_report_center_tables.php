<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ── weekly_staff_reports ─────────────────────────────────────────
        Schema::create('weekly_staff_reports', function (Blueprint $table) {
            $table->id();
            $table->date('week_start');
            $table->date('week_end');
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('department_id')->nullable()->constrained('departments')->nullOnDelete();
            $table->foreignId('manager_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status', 30)->default('draft');
            // draft | submitted | reviewed | approved | rejected | locked
            $table->json('auto_summary_json')->nullable();
            $table->text('what_happened')->nullable();
            $table->text('what_went_well')->nullable();
            $table->text('what_went_wrong')->nullable();
            $table->text('why_it_went_wrong')->nullable();
            $table->text('support_needed')->nullable();
            $table->text('next_week_plan')->nullable();
            $table->string('risk_level', 20)->nullable();  // low | medium | high | critical
            $table->timestamp('submitted_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamp('locked_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'week_start'], 'wsr_user_week_unique');
            $table->index(['user_id', 'status']);
            $table->index(['department_id', 'week_start']);
            $table->index('status');
        });

        // ── weekly_staff_report_items ────────────────────────────────────
        Schema::create('weekly_staff_report_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('weekly_staff_report_id')->constrained('weekly_staff_reports')->cascadeOnDelete();
            $table->string('source_type', 30);  // task | deliverable | request | attendance
            $table->unsignedBigInteger('source_id');
            $table->string('title');
            $table->string('status', 30)->nullable();
            $table->date('due_date')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->json('meta_json')->nullable();
            $table->timestamps();

            $table->index(['weekly_staff_report_id', 'source_type'], 'wsri_report_source_idx');
        });

        // ── weekly_team_reports ──────────────────────────────────────────
        Schema::create('weekly_team_reports', function (Blueprint $table) {
            $table->id();
            $table->date('week_start');
            $table->date('week_end');
            $table->foreignId('department_id')->constrained('departments')->cascadeOnDelete();
            $table->foreignId('manager_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status', 30)->default('draft');
            $table->json('team_capacity_summary_json')->nullable();
            $table->json('workload_summary_json')->nullable();
            $table->json('timeline_summary_json')->nullable();
            $table->text('what_went_well')->nullable();
            $table->text('what_went_wrong')->nullable();
            $table->text('why_it_went_wrong')->nullable();
            $table->text('management_action')->nullable();
            $table->text('next_week_focus')->nullable();
            $table->string('risk_level', 20)->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();

            $table->unique(['department_id', 'week_start'], 'wtr_dept_week_unique');
            $table->index(['department_id', 'status']);
        });

        // ── monthly_staff_reports ────────────────────────────────────────
        Schema::create('monthly_staff_reports', function (Blueprint $table) {
            $table->id();
            $table->unsignedSmallInteger('month');
            $table->unsignedSmallInteger('year');
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('department_id')->nullable()->constrained('departments')->nullOnDelete();
            $table->foreignId('manager_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status', 30)->default('draft');
            $table->json('kpi_summary_json')->nullable();
            $table->text('what_happened')->nullable();
            $table->text('what_went_well')->nullable();
            $table->text('what_went_wrong')->nullable();
            $table->text('why_it_went_wrong')->nullable();
            $table->text('improvement_action')->nullable();
            $table->text('learning_growth')->nullable();
            $table->text('self_evaluation')->nullable();
            $table->text('manager_evaluation')->nullable();
            $table->text('next_month_target')->nullable();
            $table->decimal('score', 5, 2)->nullable();
            $table->string('grade', 10)->nullable();  // Excellent | Strong | Good | Needs Improvement | At Risk
            $table->string('risk_level', 20)->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamp('locked_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'month', 'year'], 'msr_user_month_year_unique');
            $table->index(['user_id', 'status']);
            $table->index(['department_id', 'year', 'month']);
        });

        // ── monthly_ops_reports ──────────────────────────────────────────
        Schema::create('monthly_ops_reports', function (Blueprint $table) {
            $table->id();
            $table->unsignedSmallInteger('month');
            $table->unsignedSmallInteger('year');
            $table->foreignId('department_id')->constrained('departments')->cascadeOnDelete();
            $table->foreignId('owner_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status', 30)->default('draft');
            $table->text('executive_summary')->nullable();
            $table->text('workload_summary')->nullable();
            $table->text('delivery_summary')->nullable();
            $table->text('quality_summary')->nullable();
            $table->text('team_summary')->nullable();
            $table->text('risk_notes')->nullable();
            $table->text('next_month_focus')->nullable();
            $table->timestamp('generated_at')->nullable();
            $table->foreignId('generated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamp('locked_at')->nullable();
            $table->timestamps();

            $table->unique(['department_id', 'month', 'year'], 'mor_dept_month_year_unique');
            $table->index(['department_id', 'status']);
        });

        // ── monthly_ops_report_kpis ──────────────────────────────────────
        Schema::create('monthly_ops_report_kpis', function (Blueprint $table) {
            $table->id();
            $table->foreignId('monthly_ops_report_id')->constrained('monthly_ops_reports')->cascadeOnDelete();
            $table->string('section_key', 50);
            $table->string('kpi_key', 80);
            $table->string('kpi_name');
            $table->decimal('value', 12, 2)->nullable();
            $table->decimal('previous_value', 12, 2)->nullable();
            $table->decimal('delta_value', 12, 2)->nullable();
            $table->string('unit', 30)->nullable();  // count | % | hours | days
            $table->string('status', 20)->nullable(); // good | warning | critical
            $table->json('meta_json')->nullable();
            $table->timestamps();

            $table->index(['monthly_ops_report_id', 'section_key']);
        });

        // ── monthly_ops_report_actions ───────────────────────────────────
        Schema::create('monthly_ops_report_actions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('monthly_ops_report_id')->constrained('monthly_ops_reports')->cascadeOnDelete();
            $table->string('section_key', 50)->nullable();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('priority', 20)->default('medium');
            $table->foreignId('owner_id')->nullable()->constrained('users')->nullOnDelete();
            $table->date('due_date')->nullable();
            $table->string('status', 30)->default('open'); // open | in_progress | done | cancelled
            $table->timestamps();

            $table->index(['monthly_ops_report_id', 'status']);
        });

        // ── monthly_ops_report_approvals ─────────────────────────────────
        Schema::create('monthly_ops_report_approvals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('monthly_ops_report_id')->constrained('monthly_ops_reports')->cascadeOnDelete();
            $table->string('action_type', 30);  // submitted | reviewed | approved | rejected | reopened
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->text('comment')->nullable();
            $table->string('from_status', 30)->nullable();
            $table->string('to_status', 30)->nullable();
            $table->timestamps();

            $table->index('monthly_ops_report_id');
        });

        // ── monthly_director_reports ─────────────────────────────────────
        Schema::create('monthly_director_reports', function (Blueprint $table) {
            $table->id();
            $table->unsignedSmallInteger('month');
            $table->unsignedSmallInteger('year');
            $table->string('status', 30)->default('draft');
            $table->text('executive_summary')->nullable();
            $table->text('sales_summary')->nullable();
            $table->text('contract_summary')->nullable();
            $table->text('ops_summary')->nullable();
            $table->text('hr_summary')->nullable();
            $table->text('finance_summary')->nullable();
            $table->text('risk_notes')->nullable();
            $table->text('strategic_actions')->nullable();
            $table->json('kpi_snapshot_json')->nullable();
            $table->timestamp('generated_at')->nullable();
            $table->foreignId('generated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamp('locked_at')->nullable();
            $table->timestamps();

            $table->unique(['month', 'year'], 'mdr_month_year_unique');
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('monthly_director_reports');
        Schema::dropIfExists('monthly_ops_report_approvals');
        Schema::dropIfExists('monthly_ops_report_actions');
        Schema::dropIfExists('monthly_ops_report_kpis');
        Schema::dropIfExists('monthly_ops_reports');
        Schema::dropIfExists('monthly_staff_reports');
        Schema::dropIfExists('weekly_team_reports');
        Schema::dropIfExists('weekly_staff_report_items');
        Schema::dropIfExists('weekly_staff_reports');
    }
};
