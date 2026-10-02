<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Convert all ENUM columns across the schema to VARCHAR so values are
 * not constrained by the database — validation is handled in PHP.
 *
 * Tables affected:
 *   users            : gender, work_type, contract_type, shift_type
 *   contracts        : contract_type, status
 *   tasks            : priority, status, source
 *   events           : type, source
 *   scheduled_events : type, target_type, recurrence_type
 */
return new class extends Migration
{
    public function up(): void
    {
        $driver = DB::getDriverName();

        // SQLite doesn't support MODIFY; skip these operations for SQLite
        if ($driver === 'sqlite') {
            return;
        }

        // ── users ──────────────────────────────────────────────────────────
        DB::statement("ALTER TABLE users MODIFY COLUMN gender        VARCHAR(20)  NULL    DEFAULT NULL");
        DB::statement("ALTER TABLE users MODIFY COLUMN work_type     VARCHAR(50)  NOT NULL DEFAULT 'full-time'");
        DB::statement("ALTER TABLE users MODIFY COLUMN contract_type VARCHAR(50)  NULL    DEFAULT NULL");
        DB::statement("ALTER TABLE users MODIFY COLUMN shift_type    VARCHAR(50)  NULL    DEFAULT NULL");

        // ── contracts ──────────────────────────────────────────────────────
        DB::statement("ALTER TABLE contracts MODIFY COLUMN contract_type VARCHAR(50) NOT NULL DEFAULT 'staff_fulltime'");
        DB::statement("ALTER TABLE contracts MODIFY COLUMN status        VARCHAR(50) NOT NULL DEFAULT 'draft'");

        // ── tasks ──────────────────────────────────────────────────────────
        DB::statement("ALTER TABLE tasks MODIFY COLUMN priority VARCHAR(20) NOT NULL DEFAULT 'medium'");
        DB::statement("ALTER TABLE tasks MODIFY COLUMN status   VARCHAR(50) NOT NULL DEFAULT 'pending'");
        DB::statement("ALTER TABLE tasks MODIFY COLUMN source   VARCHAR(50) NOT NULL DEFAULT 'manual'");

        // ── events ─────────────────────────────────────────────────────────
        DB::statement("ALTER TABLE events MODIFY COLUMN type   VARCHAR(50) NOT NULL DEFAULT 'meeting'");
        DB::statement("ALTER TABLE events MODIFY COLUMN source VARCHAR(50) NOT NULL DEFAULT 'manual'");

        // ── scheduled_events ───────────────────────────────────────────────
        DB::statement("ALTER TABLE scheduled_events MODIFY COLUMN type            VARCHAR(50) NOT NULL DEFAULT 'meeting'");
        DB::statement("ALTER TABLE scheduled_events MODIFY COLUMN target_type     VARCHAR(50) NOT NULL DEFAULT 'all'");
        DB::statement("ALTER TABLE scheduled_events MODIFY COLUMN recurrence_type VARCHAR(50) NOT NULL DEFAULT 'none'");
    }

    public function down(): void
    {
        $driver = DB::getDriverName();

        // SQLite doesn't support MODIFY; skip these operations for SQLite
        if ($driver === 'sqlite') {
            return;
        }

        // Restore users
        DB::statement("ALTER TABLE users MODIFY COLUMN gender        ENUM('male','female','other') NULL DEFAULT NULL");
        DB::statement("ALTER TABLE users MODIFY COLUMN work_type     ENUM('full-time','part-time','remote','hybrid','freelance') NOT NULL DEFAULT 'full-time'");
        DB::statement("ALTER TABLE users MODIFY COLUMN contract_type ENUM('permanent','fixed-term','internship','freelance','probation') NULL DEFAULT NULL");
        DB::statement("ALTER TABLE users MODIFY COLUMN shift_type    ENUM('morning','afternoon','flexible','custom') NULL DEFAULT NULL");

        // Restore contracts
        DB::statement("ALTER TABLE contracts MODIFY COLUMN contract_type ENUM('intern_weekly','intern_probation','staff_probation','staff_fulltime','staff_parttime') NOT NULL DEFAULT 'staff_fulltime'");
        DB::statement("ALTER TABLE contracts MODIFY COLUMN status        ENUM('draft','active','expired','renewed','terminated') NOT NULL DEFAULT 'draft'");

        // Restore tasks
        DB::statement("ALTER TABLE tasks MODIFY COLUMN priority ENUM('high','medium','low') NOT NULL DEFAULT 'medium'");
        DB::statement("ALTER TABLE tasks MODIFY COLUMN status   ENUM('pending','in-progress','completed','cancelled') NOT NULL DEFAULT 'pending'");
        DB::statement("ALTER TABLE tasks MODIFY COLUMN source   ENUM('manual','project','manager') NOT NULL DEFAULT 'manual'");

        // Restore events
        DB::statement("ALTER TABLE events MODIFY COLUMN type   ENUM('meeting','review','planning','training','other') NOT NULL DEFAULT 'meeting'");
        DB::statement("ALTER TABLE events MODIFY COLUMN source ENUM('manual','project','manager') NOT NULL DEFAULT 'manual'");

        // Restore scheduled_events
        DB::statement("ALTER TABLE scheduled_events MODIFY COLUMN type            ENUM('meeting','review','planning','training','announcement','other') NOT NULL DEFAULT 'meeting'");
        DB::statement("ALTER TABLE scheduled_events MODIFY COLUMN target_type     ENUM('all','department','user') NOT NULL DEFAULT 'all'");
        DB::statement("ALTER TABLE scheduled_events MODIFY COLUMN recurrence_type ENUM('none','daily','weekdays','weekly') NOT NULL DEFAULT 'none'");
    }
};
