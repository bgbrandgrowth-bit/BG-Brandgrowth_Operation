<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Only tasks is missing deleted_at — all other critical tables already have it
        if (Schema::hasTable('tasks') && !Schema::hasColumn('tasks', 'deleted_at')) {
            Schema::table('tasks', fn(Blueprint $t) => $t->softDeletes());
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('tasks') && Schema::hasColumn('tasks', 'deleted_at')) {
            Schema::table('tasks', fn(Blueprint $t) => $t->dropSoftDeletes());
        }
    }
};
