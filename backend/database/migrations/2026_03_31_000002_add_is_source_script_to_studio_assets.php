<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('studio_assets', function (Blueprint $table) {
            // Marks assets that were auto-uploaded from the Script notepad.
            // These are displayed as read-only in the Studio Assets UI.
            $table->boolean('is_source_script')->default(false)->after('last_used_at');
            // Back-reference to the prod_task_attachment that created this asset.
            $table->foreignId('prod_attachment_id')
                ->nullable()
                ->constrained('prod_task_attachments')
                ->nullOnDelete()
                ->after('is_source_script');
        });
    }

    public function down(): void
    {
        Schema::table('studio_assets', function (Blueprint $table) {
            $table->dropForeign(['prod_attachment_id']);
            $table->dropColumn(['is_source_script', 'prod_attachment_id']);
        });
    }
};
