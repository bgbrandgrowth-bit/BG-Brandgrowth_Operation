<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('crm_leads', function (Blueprint $table) {
            $table->id();
            $table->foreignId('crm_client_id')->nullable()->constrained('crm_clients')->nullOnDelete();

            // Core lead info
            $table->string('company');
            $table->string('contact_name');
            $table->string('email')->nullable();
            $table->string('phone', 30)->nullable();

            // Pipeline
            $table->string('stage', 30)->default('new');
            // new | qualified | proposal | negotiation | won | lost

            $table->decimal('value', 14, 2)->default(0);
            $table->string('currency', 10)->default('USD');
            $table->string('source', 80)->nullable();
            // Website | Referral | LinkedIn | Cold Email | Event | Other

            $table->string('priority', 20)->default('medium');
            // low | medium | high

            $table->json('tags')->nullable();    // e.g. ["SEO","PPC"]

            // Assignment & tracking
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->date('expected_close_date')->nullable();
            $table->text('notes')->nullable();

            $table->timestamps();
            $table->softDeletes();

            $table->index(['stage']);
            $table->index(['priority']);
            $table->index(['assigned_to']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('crm_leads');
    }
};
