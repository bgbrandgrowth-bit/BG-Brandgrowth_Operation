<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('client_confirmations', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('crm_client_id');
            $t->unsignedBigInteger('user_id')->nullable();
            $t->string('action');                    // approved|revision_requested|project_created
            $t->string('model_type');                // Task|Project|Approval
            $t->unsignedBigInteger('model_id');
            $t->string('model_label')->nullable();
            $t->text('client_note')->nullable();
            $t->json('snapshot')->nullable();        // Full record state at time of action
            $t->string('ip_address')->nullable();
            $t->string('user_agent')->nullable();
            $t->timestamp('confirmed_at');
            $t->timestamps();

            $t->index(['crm_client_id', 'model_type', 'model_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_confirmations');
    }
};
