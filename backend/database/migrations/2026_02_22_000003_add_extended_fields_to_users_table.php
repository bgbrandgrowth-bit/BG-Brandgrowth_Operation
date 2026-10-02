<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Basic extended info
            $table->string('employee_id', 50)->nullable()->unique()->after('name');
            $table->enum('gender', ['male', 'female', 'other'])->nullable()->after('date_of_birth');
            $table->text('address')->nullable()->after('gender');
            $table->string('national_id', 50)->nullable()->after('address');
            $table->string('emergency_contact_name')->nullable()->after('national_id');
            $table->string('emergency_contact_phone', 30)->nullable()->after('emergency_contact_name');

            // Work time info
            $table->date('hire_date')->nullable()->after('emergency_contact_phone');
            $table->enum('work_type', ['full-time', 'part-time', 'remote', 'hybrid', 'freelance'])->default('full-time')->after('hire_date');
            $table->decimal('work_hours_per_day', 4, 1)->default(8)->after('work_type');
            $table->time('work_start_time')->nullable()->after('work_hours_per_day');
            $table->time('work_end_time')->nullable()->after('work_start_time');
            $table->string('work_location')->nullable()->after('work_end_time'); // office name / branch

            // Contract info
            $table->enum('contract_type', ['permanent', 'fixed-term', 'internship', 'freelance', 'probation'])->nullable()->after('work_location');
            $table->date('contract_start_date')->nullable()->after('contract_type');
            $table->date('contract_end_date')->nullable()->after('contract_start_date');
            $table->decimal('salary', 12, 2)->nullable()->after('contract_end_date');
            $table->string('salary_currency', 5)->default('USD')->after('salary');
            $table->enum('salary_period', ['hourly', 'daily', 'monthly', 'annual'])->default('monthly')->after('salary_currency');
            $table->text('notes')->nullable()->after('salary_period');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'employee_id', 'gender', 'address', 'national_id',
                'emergency_contact_name', 'emergency_contact_phone',
                'hire_date', 'work_type', 'work_hours_per_day',
                'work_start_time', 'work_end_time', 'work_location',
                'contract_type', 'contract_start_date', 'contract_end_date',
                'salary', 'salary_currency', 'salary_period', 'notes',
            ]);
        });
    }
};
