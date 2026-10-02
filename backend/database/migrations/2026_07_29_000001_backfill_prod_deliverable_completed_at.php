<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Historical completion timestamps must come from a status-change audit
        // source. updated_at can reflect later edits and is not safe to backfill.
    }

    public function down(): void
    {
        // No schema or data change to reverse.
    }
};