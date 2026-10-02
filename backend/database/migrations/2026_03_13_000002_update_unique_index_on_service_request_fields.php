<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('service_request_fields', function (Blueprint $table) {
            // Drop the old unique index (category, field_key)
            $table->dropUnique('service_request_fields_category_field_key_unique');

            // Add new unique index that includes service_id
            // service_id is nullable, so same (category, field_key, null) is only one common field
            $table->unique(['category', 'service_id', 'field_key'], 'service_request_fields_cat_svc_key_unique');
        });
    }

    public function down(): void
    {
        Schema::table('service_request_fields', function (Blueprint $table) {
            $table->dropUnique('service_request_fields_cat_svc_key_unique');
            $table->unique(['category', 'field_key']);
        });
    }
};
