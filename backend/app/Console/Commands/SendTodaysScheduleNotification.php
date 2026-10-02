<?php

namespace App\Console\Commands;

use App\Http\Controllers\Api\Admin\NotificationController;
use App\Models\NotificationSetting;
use App\Models\ScheduledEvent;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

/**
 * Sends a daily "Today's Schedule" Telegram summary to the internal team group.
 *
 * Queries all active ScheduledEvents that occur today (one-time or recurring),
 * formats them with the configured template, and dispatches the notification.
 *
 * Scheduled: daily at 07:00 via routes/console.php
 */
class SendTodaysScheduleNotification extends Command
{
    protected $signature   = 'notifications:todays-schedule';
    protected $description = 'Send today\'s schedule summary to the team Telegram group';

    public function handle(): int
    {
        $settings = NotificationSetting::first();

        if (!$settings || !$settings->todays_schedule_notification) {
            $this->line('Today\'s schedule notification is disabled — skipping.');
            return self::SUCCESS;
        }

        if (!$settings->telegram_bot_token || !$settings->telegram_group_id) {
            $this->warn('Telegram is not configured — skipping.');
            return self::SUCCESS;
        }

        $today     = Carbon::today();
        $dayOfWeek = (int) $today->dayOfWeek;
        $isWeekday = $dayOfWeek >= 1 && $dayOfWeek <= 5;

        // All active events visible to "all" staff that apply today
        $events = ScheduledEvent::where('is_active', true)
            ->where('target_type', 'all')
            ->where('event_date', '<=', $today)
            ->where(function ($q) use ($today, $dayOfWeek, $isWeekday) {
                // One-time: exactly today
                $q->where(function ($inner) use ($today) {
                    $inner->whereNull('recurrence_type')
                          ->whereDate('event_date', $today);
                })
                // Daily recurring
                ->orWhere('recurrence_type', 'daily')
                // Weekly recurring: today's day-of-week must be in recurrence_days
                ->orWhere(function ($inner) use ($dayOfWeek) {
                    $inner->where('recurrence_type', 'weekly')
                          ->whereJsonContains('recurrence_days', $dayOfWeek);
                })
                // Weekdays recurring
                ->orWhere(function ($inner) use ($isWeekday) {
                    if ($isWeekday) {
                        $inner->where('recurrence_type', 'weekdays');
                    }
                })
                // Monthly recurring: same day-of-month as event_date
                ->orWhere(function ($inner) use ($today) {
                    $inner->where('recurrence_type', 'monthly')
                          ->whereDay('event_date', $today->day);
                });
            })
            ->orderBy('start_time')
            ->get();

        if ($events->isEmpty()) {
            $this->info('No events scheduled for today — notification skipped.');
            return self::SUCCESS;
        }

        // Build events list string
        $lines = [];
        foreach ($events as $event) {
            $timeRange = $event->formatted_start_time;
            if ($event->formatted_end_time) {
                $timeRange .= ' – ' . $event->formatted_end_time;
            }
            $line = "🕐 {$timeRange} | {$event->title}";
            if ($event->location) {
                $line .= " ({$event->location})";
            }
            $lines[] = $line;
        }

        $eventsList = implode("\n", $lines);
        $eventCount = $events->count();

        $template = $settings->todays_schedule_message_template
            ?? "📅 Today's Schedule – {date}\n━━━━━━━━━━━━━━━━\n{events_list}\n\nTotal: {event_count} event(s) today.";

        $message = str_replace('{date}',        $today->format('D, d M Y'), $template);
        $message = str_replace('{events_list}', $eventsList,                $message);
        $message = str_replace('{event_count}', (string) $eventCount,       $message);

        $sent = NotificationController::sendNotification($message);

        if ($sent) {
            $this->info("Today's schedule sent — {$eventCount} event(s).");
            Log::info("TodaysSchedule: notification sent with {$eventCount} event(s).");
        } else {
            $this->error('Failed to send today\'s schedule notification.');
            Log::error('TodaysSchedule: Telegram send failed.');
        }

        return self::SUCCESS;
    }
}
