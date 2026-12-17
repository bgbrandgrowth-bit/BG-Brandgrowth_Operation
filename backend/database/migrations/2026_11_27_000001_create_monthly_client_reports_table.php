<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (!Schema::hasTable('monthly_client_reports')) {
            Schema::create('monthly_client_reports', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('client_id');
                $table->unsignedSmallInteger('year');
                $table->unsignedTinyInteger('month');
                $table->json('highlights')->nullable();
                $table->json('challenges')->nullable();
                $table->json('solutions')->nullable();
                $table->json('focus_next_month')->nullable();
                $table->decimal('ad_spend', 10, 2)->nullable();
                $table->unsignedInteger('ad_conversations')->nullable();
                $table->decimal('ad_cpr', 10, 2)->nullable();
                $table->unsignedInteger('ad_reach')->nullable();
                $table->json('ad_campaigns')->nullable();
                $table->json('meta_messaging')->nullable();
                $table->json('tiktok_ads')->nullable();
                $table->json('tiktok_top_posts')->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();

                $table->unique(['client_id', 'year', 'month'], 'mcr_client_period_unique');
                $table->foreign('client_id')->references('id')->on('crm_clients')->onDelete('cascade');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('monthly_client_reports');
    }
};

