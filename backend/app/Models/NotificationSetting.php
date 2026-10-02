<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NotificationSetting extends Model
{
    protected $fillable = [
        'telegram_bot_token',
        'telegram_group_id',
        'internal_alert_group_id',
        'telegram_bot_username',
        'checkin_notification',
        'checkout_notification',
        'birthday_notification',
        'todays_schedule_notification',
        'internal_alert_notification',
        'assignment_delivery_notification',
        'assignment_task_notification',
        'checkin_message_template',
        'checkout_message_template',
        'birthday_message_template',
        'todays_schedule_message_template',
        'internal_alert_message_template',
        'assignment_delivery_message_template',
        'assignment_task_message_template',
    ];

    protected $casts = [
        'checkin_notification'         => 'boolean',
        'checkout_notification'        => 'boolean',
        'birthday_notification'        => 'boolean',
        'todays_schedule_notification' => 'boolean',
        'internal_alert_notification'  => 'boolean',
        'assignment_delivery_notification' => 'boolean',
        'assignment_task_notification'     => 'boolean',
    ];
}
