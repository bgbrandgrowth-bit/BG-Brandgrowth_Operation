<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('knowledge_shares', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('title');
            $table->text('summary')->nullable();
            $table->text('key_takeaways')->nullable(); // Pipe-separated list of takeaways
            $table->string('category')->default('General');
            $table->string('file_path')->nullable();
            $table->string('file_name')->nullable();
            $table->string('file_size')->nullable();
            $table->string('file_type')->nullable(); // PDF, Video, Excel, Word…
            $table->string('external_url')->nullable();
            $table->json('tags')->nullable();
            $table->integer('views')->default(0);
            $table->integer('downloads')->default(0);
            $table->unsignedSmallInteger('week_number'); // ISO week number 1-53
            $table->unsignedSmallInteger('year');
            $table->timestamps();

            $table->index('user_id');
            $table->index(['year', 'week_number']);
            $table->index('category');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('knowledge_shares');
    }
};
