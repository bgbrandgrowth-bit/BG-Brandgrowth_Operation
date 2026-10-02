<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('notification_settings', function (Blueprint $table) {
            $table->id();
            $table->string('telegram_bot_token')->nullable();
            $table->string('telegram_group_id')->nullable();
            $table->boolean('checkin_notification')->default(true);
            $table->boolean('checkout_notification')->default(true);
            $table->boolean('birthday_notification')->default(true);
            $table->text('checkin_message_template')->nullable();
            $table->text('checkout_message_template')->nullable();
            $table->text('birthday_message_template')->nullable();
            $table->timestamps();
        });
        
        // Insert default record
        DB::table('notification_settings')->insert([
            'checkin_notification' => true,
            'checkout_notification' => true,
            'birthday_notification' => true,
            'checkin_message_template' => "🕐 <b>ATTENDANCE CHECK-IN</b> 🕐\n📋 <b>{name}</b> has checked in at <b>{time}</b>\n{status}\n👍Great work today👍",
            'checkout_message_template' => '👋 {name} has checked out at {time}\n\n📊 Tasks completed today: {tasks_completed}',
            'birthday_message_template' => '🎉 Happy Birthday {name}! 🎂',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('notification_settings');
    }
};
