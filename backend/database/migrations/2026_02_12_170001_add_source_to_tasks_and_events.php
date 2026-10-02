<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->enum('source', ['manual', 'project', 'manager'])->default('manual')->after('client');
            $table->index('source');
        });

        Schema::table('events', function (Blueprint $table) {
            $table->enum('source', ['manual', 'project', 'manager'])->default('manual')->after('location');
            $table->index('source');
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropIndex(['source']);
            $table->dropColumn('source');
        });

        Schema::table('events', function (Blueprint $table) {
            $table->dropIndex(['source']);
            $table->dropColumn('source');
        });
    }
};
