<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * The crm_clients.type column was added as ENUM after the project-wide
 * "convert all enums to varchar" policy.  Convert it to VARCHAR so
 * validation is handled exclusively in PHP, consistent with the rest of
 * the schema.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement("ALTER TABLE crm_clients MODIFY COLUMN `type` VARCHAR(20) NOT NULL DEFAULT 'client'");
    }

    public function down(): void
    {
        DB::statement("ALTER TABLE crm_clients MODIFY COLUMN `type` ENUM('lead','client') NOT NULL DEFAULT 'client'");
    }
};
