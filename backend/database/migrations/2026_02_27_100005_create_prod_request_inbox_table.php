<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prod_request_inbox', function (Blueprint $table) {
            $table->id();
            $table->foreignId('crm_contract_id')->constrained('crm_contracts')->cascadeOnDelete();
            $table->string('title');
            $table->string('type', 30)->nullable();   // design | video | post | ads | copy | other
            $table->text('description')->nullable();
            $table->string('status', 30)->default('new');
            // new | approved | converted | rejected
            $table->string('source', 30)->default('internal');
            // client_portal | telegram | internal
            $table->string('requested_by', 200)->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('converted_deliverable_id')
                  ->nullable()
                  ->constrained('prod_deliverables')
                  ->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['crm_contract_id', 'status']);
            $table->index('source');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prod_request_inbox');
    }
};
