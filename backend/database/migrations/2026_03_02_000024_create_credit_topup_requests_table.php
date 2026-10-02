<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('credit_topup_requests', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('contract_period_id');
            $table->unsignedBigInteger('deliverable_id')->nullable();
            $table->unsignedBigInteger('requested_by');
            $table->unsignedBigInteger('approved_by')->nullable();
            $table->integer('credits_requested');
            $table->decimal('amount_rm', 8, 2);
            $table->string('status')->default('pending'); // pending | approved | rejected
            $table->text('reason')->nullable();
            $table->text('rejection_note')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();

            $table->foreign('contract_period_id')->references('id')->on('contract_periods')->cascadeOnDelete();
            $table->foreign('deliverable_id')->references('id')->on('prod_deliverables')->nullOnDelete();
            $table->foreign('requested_by')->references('id')->on('users');
            $table->foreign('approved_by')->references('id')->on('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('credit_topup_requests');
    }
};
