<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contracts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();

            $table->enum('contract_type', [
                'intern_weekly',
                'intern_probation',
                'staff_probation',
                'staff_fulltime',
                'staff_parttime',
            ])->default('staff_fulltime');

            $table->date('start_date');
            $table->date('end_date')->nullable();

            $table->decimal('salary', 12, 2)->nullable();
            $table->decimal('allowance', 12, 2)->nullable();
            $table->string('currency', 10)->default('USD');

            $table->enum('status', [
                'draft',
                'active',
                'expired',
                'renewed',
                'terminated',
            ])->default('draft');

            $table->string('file_path')->nullable();   // path to uploaded PDF
            $table->text('notes')->nullable();

            $table->unsignedSmallInteger('notice_days')->default(30);  // warn N days before expiry
            $table->timestamp('notified_at')->nullable();              // last expiry notification sent

            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'status']);
            $table->index('end_date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('contracts');
    }
};
