<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('expense_templates', function (Blueprint $table) {
            $table->id();
            $table->string('label');                                          // Button label / short name
            $table->string('title');                                          // Pre-fills expense title
            $table->text('description')->nullable();                          // Pre-fills description
            $table->decimal('amount', 12, 2)->nullable();                    // Default amount (null = ask each time)
            $table->foreignId('expense_category_id')
                  ->nullable()
                  ->constrained('expense_categories')
                  ->nullOnDelete();
            $table->string('payment_method')->nullable();
            $table->string('template_group')->nullable();                     // e.g. "Fixed", "Admin", "Salary"
            $table->unsignedTinyInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('expense_templates');
    }
};
