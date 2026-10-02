<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prod_tasks', function (Blueprint $table) {
            $table->timestamp('accepted_at')->nullable()->after('description');
            $table->date('start_date')->nullable()->after('accepted_at');
        });
    }

    public function down(): void
    {
        Schema::table('prod_tasks', function (Blueprint $table) {
            $table->dropColumn(['accepted_at', 'start_date']);
        });
    }
};
