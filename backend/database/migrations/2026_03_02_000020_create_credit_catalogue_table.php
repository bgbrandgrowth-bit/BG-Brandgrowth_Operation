<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('credit_catalogue', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('category')->nullable();
            $table->integer('credit_cost')->default(0);
            $table->string('deduct_type')->default('on_request'); // auto_monthly | on_request
            $table->integer('auto_deduct_day')->default(1);       // day of month for auto deduct
            $table->boolean('creates_deliverable')->default(true);
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->integer('order_index')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('credit_catalogue');
    }
};
