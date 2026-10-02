<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->unsignedBigInteger('project_id')->nullable()->after('client')->index();
            $table->string('task_type')->nullable()->after('project_id'); // design | video | poster | content | social-media
            $table->integer('progress')->default(0)->after('status');      // 0-100
            $table->integer('revisions')->default(0)->after('progress');
            $table->string('assigned_to_name')->nullable()->after('revisions'); // display name cache

            $table->foreign('project_id')->references('id')->on('projects')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropForeign(['project_id']);
            $table->dropColumn(['project_id', 'task_type', 'progress', 'revisions', 'assigned_to_name']);
        });
    }
};
