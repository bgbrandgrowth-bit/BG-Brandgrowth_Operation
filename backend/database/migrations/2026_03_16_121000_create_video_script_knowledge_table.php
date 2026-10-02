<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('video_script_knowledge', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->string('language', 20)->default('km');
            $table->string('description', 500)->nullable();
            $table->json('tags')->nullable();
            $table->json('payload');
            $table->timestamps();

            $table->index(['user_id', 'language']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('video_script_knowledge');
    }
};
