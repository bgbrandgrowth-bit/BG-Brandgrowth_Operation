<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('activity_logs', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('user_id')->nullable();
            $t->string('user_name')->nullable();
            $t->string('user_role')->nullable();
            $t->string('action');                          // created|updated|deleted|restored|permanently_deleted
            $t->string('model_type');                      // Project|Task|Approval|CrmInvoice etc.
            $t->unsignedBigInteger('model_id');
            $t->string('model_label')->nullable();         // Human-readable label e.g. "Package Digital Marketing"
            $t->json('before')->nullable();                // Snapshot before change
            $t->json('after')->nullable();                 // Snapshot after change
            $t->string('source')->default('staff_dashboard'); // staff_dashboard|client_portal|system
            $t->string('ip_address')->nullable();
            $t->timestamps();

            $t->index(['model_type', 'model_id']);
            $t->index('user_id');
            $t->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activity_logs');
    }
};
