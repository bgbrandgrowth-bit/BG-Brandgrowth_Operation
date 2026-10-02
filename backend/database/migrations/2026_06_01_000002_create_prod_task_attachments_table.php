<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prod_task_attachments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            // Either a deliverable attachment or a task attachment (one of these will be set)
            $table->foreignId('prod_deliverable_id')->nullable()->constrained('prod_deliverables')->cascadeOnDelete();
            $table->foreignId('prod_task_id')->nullable()->constrained('prod_tasks')->cascadeOnDelete();
            $table->string('filename');          // original file name shown to users
            $table->string('path');              // storage path (disk-relative)
            $table->string('mime_type', 100)->nullable();
            $table->unsignedBigInteger('size')->default(0); // bytes
            $table->timestamps();
            $table->softDeletes();

            $table->index('prod_deliverable_id');
            $table->index('prod_task_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prod_task_attachments');
    }
};
