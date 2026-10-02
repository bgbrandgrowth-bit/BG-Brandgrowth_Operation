<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('crm_client_id')->nullable()->index();
            $table->unsignedBigInteger('created_by')->nullable()->index();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('type')->default('one-time');         // monthly | one-time
            $table->decimal('monthly_revenue', 12, 2)->nullable(); // for monthly
            $table->date('contract_start')->nullable();
            $table->date('contract_end')->nullable();
            $table->decimal('total_budget', 12, 2)->default(0);
            $table->decimal('spent', 12, 2)->default(0);
            $table->string('status')->default('active');         // active | on-hold | completed
            $table->json('team_member_ids')->nullable();         // array of user IDs
            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
            $table->index('type');
            $table->foreign('crm_client_id')->references('id')->on('crm_clients')->nullOnDelete();
            $table->foreign('created_by')->references('id')->on('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('projects');
    }
};
