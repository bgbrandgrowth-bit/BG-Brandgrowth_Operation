<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('studio_assets', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('asset_type')->default('other');
            $table->string('category')->nullable();
            $table->string('path');
            $table->string('mime_type')->nullable();
            $table->unsignedBigInteger('size')->default(0);
            $table->json('tags')->nullable();
            $table->foreignId('crm_client_id')->nullable()->constrained('crm_clients')->nullOnDelete();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('used_count')->default(0);
            $table->dateTime('last_used_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['asset_type', 'category']);
            $table->index('crm_client_id');
            $table->index('uploaded_by');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('studio_assets');
    }
};
