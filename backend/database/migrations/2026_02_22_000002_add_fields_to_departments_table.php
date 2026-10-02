<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('departments', function (Blueprint $table) {
            $table->foreignId('manager_id')->nullable()->after('description')->constrained('users')->nullOnDelete();
            $table->string('color', 7)->nullable()->after('manager_id'); // hex color
            $table->string('code', 20)->nullable()->after('color');      // e.g. DEPT-001
        });
    }

    public function down(): void
    {
        Schema::table('departments', function (Blueprint $table) {
            $table->dropForeignIfExists(['manager_id']);
            $table->dropColumn(['manager_id', 'color', 'code']);
        });
    }
};
