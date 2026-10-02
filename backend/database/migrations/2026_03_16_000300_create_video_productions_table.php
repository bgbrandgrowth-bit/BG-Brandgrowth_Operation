<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('video_productions', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('status', 30)->default('pre_production');
            // pre_production | production | post_production | review | delivered | cancelled

            $table->string('video_type', 30)->default('other');
            // promo | testimonial | explainer | event | documentary | music_video | other

            // Linkages
            $table->foreignId('prod_deliverable_id')
                  ->nullable()
                  ->constrained('prod_deliverables')
                  ->nullOnDelete();
            $table->foreignId('prod_request_id')
                  ->nullable()
                  ->constrained('prod_request_inbox')
                  ->nullOnDelete();
            $table->foreignId('crm_client_id')
                  ->nullable()
                  ->constrained('crm_clients')
                  ->nullOnDelete();
            $table->foreignId('crm_contract_id')
                  ->nullable()
                  ->constrained('crm_contracts')
                  ->nullOnDelete();

            // Production Details
            $table->string('director', 200)->nullable();
            $table->string('format', 100)->nullable();       // e.g. "4K 16:9", "1080p 9:16"
            $table->unsignedSmallInteger('duration_min')->nullable();
            $table->date('shoot_date')->nullable();
            $table->date('wrap_date')->nullable();

            // Brief / Script intro
            $table->text('brief')->nullable();
            $table->text('internal_notes')->nullable();

            // Equipment/materials gear list (free-form JSON array)
            $table->json('materials')->nullable();           // [{name, qty, category, notes}]

            // Call sheet token for actor access (shareable, UUID)
            $table->string('callsheet_token', 64)->unique()->nullable();

            $table->foreignId('created_by')
                  ->nullable()
                  ->constrained('users')
                  ->nullOnDelete();

            $table->timestamps();
            $table->softDeletes();

            $table->index(['status', 'shoot_date']);
            $table->index('crm_client_id');
            $table->index('prod_deliverable_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('video_productions');
    }
};
