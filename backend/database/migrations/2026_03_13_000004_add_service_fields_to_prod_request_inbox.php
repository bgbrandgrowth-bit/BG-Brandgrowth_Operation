<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prod_request_inbox', function (Blueprint $table) {
            $table->foreignId('service_id')->nullable()->after('crm_contract_id')
                  ->constrained('services')->nullOnDelete();
            $table->string('priority', 10)->nullable()->after('status');  // low | medium | high
            $table->date('due_date')->nullable()->after('priority');
        });
    }

    public function down(): void
    {
        Schema::table('prod_request_inbox', function (Blueprint $table) {
            $table->dropForeign(['service_id']);
            $table->dropColumn(['service_id', 'priority', 'due_date']);
        });
    }
};
