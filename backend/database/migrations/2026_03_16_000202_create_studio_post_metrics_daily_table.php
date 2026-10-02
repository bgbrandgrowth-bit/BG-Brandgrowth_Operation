<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('studio_post_metrics_daily', function (Blueprint $table) {
            $table->id();
            $table->foreignId('studio_content_item_id')->constrained('studio_content_items')->cascadeOnDelete();
            $table->date('metric_date');
            $table->unsignedInteger('impressions')->default(0);
            $table->unsignedInteger('reach')->default(0);
            $table->unsignedInteger('views')->default(0);
            $table->unsignedInteger('likes')->default(0);
            $table->unsignedInteger('comments')->default(0);
            $table->unsignedInteger('shares')->default(0);
            $table->unsignedInteger('clicks')->default(0);
            $table->decimal('engagement_rate', 6, 2)->default(0);
            $table->timestamps();

            $table->unique(['studio_content_item_id', 'metric_date'], 'studio_item_metric_unique');
            $table->index('metric_date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('studio_post_metrics_daily');
    }
};
