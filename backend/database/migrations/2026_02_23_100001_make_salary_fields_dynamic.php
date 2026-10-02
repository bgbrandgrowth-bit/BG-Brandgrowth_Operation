<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Change salary_currency default to KHR (Cambodian Riel),
     * and convert salary_period from a rigid ENUM to a free varchar
     * so any pay-period label can be stored without a schema change.
     */
    public function up(): void
    {
        $driver = DB::getDriverName();
        
        if ($driver === 'sqlite') {
            // SQLite doesn't support MODIFY; just ensure column is long enough
            // No action needed; varchar is flexible in SQLite
            return;
        }
        
        // 1. Convert salary_period ENUM → varchar(20) to allow dynamic values (MySQL/PostgreSQL)
        DB::statement("ALTER TABLE users MODIFY COLUMN salary_period VARCHAR(20) NOT NULL DEFAULT 'monthly'");

        // 2. Change salary_currency default to KHR
        DB::statement("ALTER TABLE users MODIFY COLUMN salary_currency VARCHAR(10) NOT NULL DEFAULT 'KHR'");
    }

    public function down(): void
    {
        $driver = DB::getDriverName();
        
        if ($driver === 'sqlite') {
            // SQLite doesn't support MODIFY; no action needed
            return;
        }
        
        // Restore salary_period to original ENUM (rows with non-enum values will need manual cleanup)
        DB::statement("ALTER TABLE users MODIFY COLUMN salary_period ENUM('hourly','daily','monthly','annual') NOT NULL DEFAULT 'monthly'");

        // Restore salary_currency to original
        DB::statement("ALTER TABLE users MODIFY COLUMN salary_currency VARCHAR(5) NOT NULL DEFAULT 'USD'");
    }
};
