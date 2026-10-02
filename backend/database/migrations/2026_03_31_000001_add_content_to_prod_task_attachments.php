<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prod_task_attachments', function (Blueprint $table) {
            // Stores the full text content for text/plain attachments (scripts, notes).
            // NULL for binary file attachments (images, PDFs, etc.).
            $table->longText('content')->nullable()->after('is_client_note');
        });
    }

    public function down(): void
    {
        Schema::table('prod_task_attachments', function (Blueprint $table) {
            $table->dropColumn('content');
        });
    }
};
