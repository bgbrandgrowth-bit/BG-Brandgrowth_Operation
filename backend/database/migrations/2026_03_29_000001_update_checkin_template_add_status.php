<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $newTemplate = "🕐 <b>ATTENDANCE CHECK-IN</b> 🕐\n📝 <b>{name}</b> has checked in at <b>{time}</b>\n{status}\n👍Great work today👍";

        DB::table('notification_settings')
            ->whereRaw("checkin_message_template NOT LIKE '%{status}%'")
            ->update(['checkin_message_template' => $newTemplate]);
    }

    public function down(): void
    {
        DB::table('notification_settings')
            ->update(['checkin_message_template' => '✅ {name} has checked in at {time}']);
    }
};
