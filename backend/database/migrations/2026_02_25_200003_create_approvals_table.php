<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('approvals', function (Blueprint $table) {
            $table->id();
            $this->addMatchingUnsignedId($table, 'task_id', 'tasks', true);
            $this->addMatchingUnsignedId($table, 'project_id', 'projects', true);
            $this->addMatchingUnsignedId($table, 'submitted_by', 'users', false); // user_id
            $this->addMatchingUnsignedId($table, 'approved_by', 'users', true); // user_id
            $table->string('type');           // Design | Video | Content | Poster | Social Media
            $table->string('title');
            $table->string('project_name')->nullable();
            $table->string('client_name')->nullable();
            $table->string('status')->default('pending'); // pending | revision | approved | rejected
            $table->string('priority')->default('medium'); // high | medium | low
            $table->integer('revisions')->default(0);
            $table->text('feedback')->nullable();
            $table->json('files')->nullable();             // array of file names
            $table->date('due_date')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
            $table->index('priority');
            $table->foreign('task_id')->references('id')->on('tasks')->nullOnDelete();
            $table->foreign('project_id')->references('id')->on('projects')->nullOnDelete();
            $table->foreign('submitted_by')->references('id')->on('users')->cascadeOnDelete();
            $table->foreign('approved_by')->references('id')->on('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('approvals');
    }

    private function addMatchingUnsignedId(Blueprint $table, string $column, string $referencedTable, bool $nullable): void
    {
        $isBigInt = $this->isBigIntPrimaryKey($referencedTable);

        $definition = $isBigInt
            ? $table->unsignedBigInteger($column)
            : $table->unsignedInteger($column);

        if ($nullable) {
            $definition->nullable();
        }

        $definition->index();
    }

    private function isBigIntPrimaryKey(string $table): bool
    {
        // Default to bigint for brand-new installs where referenced tables may not exist yet.
        if (!Schema::hasTable($table)) {
            return true;
        }

        $column = DB::selectOne("SHOW COLUMNS FROM `{$table}` WHERE Field = 'id'");
        $type = strtolower((string) ($column->Type ?? ''));

        return str_contains($type, 'bigint');
    }
};
