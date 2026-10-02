<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('crm_contracts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('crm_client_id')->nullable()->constrained('crm_clients')->nullOnDelete();
            $table->foreignId('crm_lead_id')->nullable()->constrained('crm_leads')->nullOnDelete();
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();

            $table->string('title');                        // e.g. "Website Redesign"
            $table->string('service', 150)->nullable();     // service name / description
            $table->string('client_name');                  // denormalised for quick display

            $table->decimal('value', 14, 2)->default(0);
            $table->string('currency', 10)->default('USD');

            $table->string('contract_type', 30)->default('project');
            // project | monthly | retainer | one-time

            $table->string('status', 30)->default('draft');
            // draft | pending | active | completed | cancelled | expired

            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();

            $table->boolean('signed')->default(false);
            $table->string('signed_by')->nullable();
            $table->timestamp('signed_at')->nullable();

            $table->string('current_milestone', 150)->nullable();
            $table->unsignedTinyInteger('progress')->default(0);   // 0-100

            $table->string('file_path')->nullable();   // path to uploaded PDF/doc
            $table->text('notes')->nullable();

            $table->timestamps();
            $table->softDeletes();

            $table->index(['status']);
            $table->index(['crm_client_id']);
            $table->index(['assigned_to']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('crm_contracts');
    }
};
