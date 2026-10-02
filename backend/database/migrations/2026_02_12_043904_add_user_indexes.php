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
        Schema::table('users', function (Blueprint $table) {
            $table->index('department');
            $table->index('is_active');
            $table->index('position');
            $table->index('last_login_at');
            $table->index('created_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['department']);
            $table->dropIndex(['is_active']);
            $table->dropIndex(['position']);
            $table->dropIndex(['last_login_at']);
            $table->dropIndex(['created_at']);
        });
    }
};
