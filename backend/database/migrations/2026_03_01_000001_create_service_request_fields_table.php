<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_request_fields', function (Blueprint $table) {
            $table->id();
            $table->string('category', 100);
            $table->string('field_key', 100);
            $table->string('label');
            $table->string('field_type', 30)->default('text'); // text|textarea|number|select|multiselect
            $table->json('options')->nullable();               // array of strings for select/multiselect
            $table->string('placeholder')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['category', 'field_key']);
            $table->index('category');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('service_request_fields');
    }
};
