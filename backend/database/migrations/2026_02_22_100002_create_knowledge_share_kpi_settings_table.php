<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('knowledge_share_kpi_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->cascadeOnDelete(); // null = global default
            $table->unsignedTinyInteger('uploads_per_week')->default(1);
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique('user_id');
            $table->index('is_active');
        });

        // Insert a global default row (user_id = null)
        DB::table('knowledge_share_kpi_settings')->insert([
            'user_id'          => null,
            'uploads_per_week' => 1,
            'is_active'        => true,
            'created_at'       => now(),
            'updated_at'       => now(),
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('knowledge_share_kpi_settings');
    }
};
