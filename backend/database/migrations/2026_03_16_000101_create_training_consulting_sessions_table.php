<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('training_consulting_sessions', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('service');
            $table->string('session_type')->default('strategy');
            $table->string('status')->default('scheduled');
            $table->foreignId('crm_client_id')->nullable()->constrained('crm_clients')->nullOnDelete();
            $table->string('client_name');
            $table->foreignId('consultant_id')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('scheduled_at');
            $table->unsignedInteger('duration_minutes')->default(60);
            $table->decimal('rate', 12, 2)->default(0);
            $table->string('currency', 10)->default('USD');
            $table->string('location')->nullable();
            $table->string('meeting_link')->nullable();
            $table->text('notes')->nullable();
            $table->text('outcomes')->nullable();
            $table->text('follow_up_actions')->nullable();
            $table->decimal('satisfaction_rating', 3, 2)->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['status', 'scheduled_at']);
            $table->index('consultant_id');
            $table->index('crm_client_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('training_consulting_sessions');
    }
};