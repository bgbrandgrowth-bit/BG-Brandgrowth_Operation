<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\NotificationSetting;
use App\Models\CrmClient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class NotificationController extends Controller
{
    /**
     * Get notification settings
     */
    public function getSettings()
    {
        $settings = NotificationSetting::first();

        if (!$settings) {
            $settings = NotificationSetting::create([
                'checkin_notification'          => true,
                'checkout_notification'         => true,
                'birthday_notification'         => true,
                'todays_schedule_notification'  => false,
                'internal_alert_notification'         => false,
                'assignment_delivery_notification'    => false,
                'assignment_task_notification'        => false,
                'checkin_message_template'            => '✅ {name} has checked in at {time}',
                'assignment_delivery_message_template' => null,
                'assignment_task_message_template'    => null,
                'checkout_message_template' =>
                    "👋 {name} just clocked out! 🏁\n\n" .
                    "⏰ Time: {time}\n" .
                    "⌛ Hours worked: {hours}\n\n" .
                    "📊 Daily Task Report:\n" .
                    "━━━━━━━━━━━━━━━━\n" .
                    "📝 Total: {total_tasks}\n" .
                    "✅ Completed: {completed_tasks}\n" .
                    "⏳ Pending: {pending_tasks}\n" .
                    "🎯 Completion Rate: {completion_rate}%\n\n" .
                    "✅ Completed Tasks:\n{completed_task_list}\n\n" .
                    "⏳ Pending Tasks:\n{pending_task_list}\n\n" .
                    "Great work today! 💪",
                'birthday_message_template'     => '🎉 Happy Birthday {name}! 🎂',
                'todays_schedule_message_template' =>
                    "📅 Today's Schedule – {date}\n" .
                    "━━━━━━━━━━━━━━━━\n" .
                    "{events_list}\n\n" .
                    "Total: {event_count} event(s) today.",
                'internal_alert_message_template' =>
                    "🚨 <b>INTERNAL ALERT</b>\n" .
                    "━━━━━━━━━━━━━━━━\n" .
                    "{announcement}\n\n" .
                    "Date: {date}\n" .
                    "Time: {time}",
            ]);
        }

        return response()->json([
            'success' => true,
            'data' => $settings,
        ]);
    }

    /**
     * Update notification settings
     */
    public function updateSettings(Request $request)
    {
        $request->validate([
            'telegram_bot_token'                 => 'nullable|string',
            'telegram_group_id'                  => 'nullable|string',
            'internal_alert_group_id'            => 'nullable|string',
            'telegram_bot_username'              => 'nullable|string',
            'checkin_notification'               => 'boolean',
            'checkout_notification'              => 'boolean',
            'birthday_notification'              => 'boolean',
            'todays_schedule_notification'       => 'boolean',
            'internal_alert_notification'        => 'boolean',
            'assignment_delivery_notification'   => 'boolean',
            'assignment_task_notification'       => 'boolean',
            'checkin_message_template'           => 'nullable|string',
            'checkout_message_template'          => 'nullable|string',
            'birthday_message_template'          => 'nullable|string',
            'todays_schedule_message_template'   => 'nullable|string',
            'internal_alert_message_template'    => 'nullable|string',
            'assignment_delivery_message_template' => 'nullable|string',
            'assignment_task_message_template'   => 'nullable|string',
        ]);

        $settings = NotificationSetting::first();

        // Never overwrite credential fields with an empty string — preserve whatever is stored.
        $payload = $request->all();
        if (array_key_exists('telegram_bot_token', $payload) && trim((string) ($payload['telegram_bot_token'] ?? '')) === '') {
            unset($payload['telegram_bot_token']);
        }
        if (array_key_exists('telegram_bot_username', $payload) && trim((string) ($payload['telegram_bot_username'] ?? '')) === '') {
            unset($payload['telegram_bot_username']);
        }

        if (!$settings) {
            $settings = NotificationSetting::create($payload);
        } else {
            $settings->update($payload);
        }

        return response()->json([
            'success' => true,
            'message' => 'Notification settings updated successfully',
            'data' => $settings,
        ]);
    }

    /**
     * Test telegram connection
     */
    public function testTelegram(Request $request)
    {
        $request->validate([
            'bot_token' => 'required|string',
            'group_id' => 'required|string',
        ]);

        try {
            $response = Http::post("https://api.telegram.org/bot{$request->bot_token}/sendMessage", [
                'chat_id' => $request->group_id,
                'text' => '🔔 Test notification from BG Agency Management System',
                'parse_mode' => 'HTML',
            ]);

            if ($response->successful() && $response->json('ok')) {
                return response()->json([
                    'success' => true,
                    'message' => 'Test message sent successfully! Check your Telegram group.',
                ]);
            }

            return response()->json([
                'success' => false,
                'message' => 'Failed to send test message: ' . ($response->json('description') ?? 'Unknown error'),
            ], 400);
        } catch (\Exception $e) {
            Log::error('Telegram test failed: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Connection failed: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Test custom message template
     */
    public function testTemplate(Request $request)
    {
        $request->validate([
            'message'       => 'required|string',
            'template_type' => 'nullable|string|in:checkin,checkout,birthday,todays_schedule,internal_alert,assignment_delivery,assignment_task',
        ]);

        $settings = NotificationSetting::first();

        if (!$settings || !$settings->telegram_bot_token) {
            return response()->json([
                'success' => false,
                'message' => 'Telegram is not configured. Please set up bot token first.',
            ], 400);
        }

        $templateType = (string) ($request->template_type ?? 'custom');
        $chatId = in_array($templateType, ['internal_alert', 'assignment_delivery', 'assignment_task'], true)
            ? (string) ($settings->internal_alert_group_id ?? '')
            : (string) ($settings->telegram_group_id ?? '');

        if ($chatId === '') {
            return response()->json([
                'success' => false,
                'message' => $templateType === 'internal_alert'
                    ? 'Internal alert group is not configured.'
                    : 'Telegram team group is not configured.',
            ], 400);
        }

        try {
            // Replace common placeholders with sample data
            $message = $request->message;
            $message = str_replace('{name}', 'John Doe (Sample)', $message);
            $message = str_replace('{time}', now()->format('h:i A'), $message);
            $message = str_replace('{status}', '⚠️ <b>Status: Late by 12 min</b>', $message);
            $message = str_replace('{date}', now()->format('Y-m-d'), $message);
            $message = str_replace('{announcement}', 'Sample internal announcement for all team members.', $message);
            $message = str_replace('{hours}', '8.5h', $message);
            $message = str_replace('{total_tasks}', '8', $message);
            $message = str_replace('{completed_tasks}', '6', $message);
            $message = str_replace('{pending_tasks}', '2', $message);
            $message = str_replace('{completion_rate}', '75', $message);
            $message = str_replace('{tasks_completed}', '6', $message); // Legacy support
            $message = str_replace('{completed_task_list}', "1. ✅ Design homepage mockup\n2. ✅ Review client proposal\n3. ✅ Team standup meeting\n4. ✅ Update project documentation\n5. ✅ Code review PR #234\n6. ✅ Fix authentication bug", $message);
            $message = str_replace('{pending_task_list}', "1. ⏳ Prepare quarterly report\n2. ⏳ Schedule client call", $message);
            $message = str_replace('{active_deliveries}', "1. Product Promo Video (In Progress, Due: 2026-04-05)\n2. Eid Campaign Poster Set (Pending, Due: 2026-04-08)\n3. Client Testimonial Reel (Review, Due: 2026-04-10)", $message);
            $message = str_replace('[active_deliveries]', "1. Product Promo Video (In Progress, Due: 2026-04-05)\n2. Eid Campaign Poster Set (Pending, Due: 2026-04-08)\n3. Client Testimonial Reel (Review, Due: 2026-04-10)", $message);
            // Assignment placeholders
            $message = str_replace('{staff_name}', 'Jane Smith (Sample)', $message);
            $message = str_replace('[staff_name]', 'Jane Smith (Sample)', $message);
            $message = str_replace('{task_title}',  'Design Homepage Banner', $message);
            $message = str_replace('[task_title]',  'Design Homepage Banner', $message);
            $message = str_replace('{delivery_name}', 'Eid Campaign Poster Set', $message);
            $message = str_replace('[delivery_name]', 'Eid Campaign Poster Set', $message);
            $message = str_replace('{client_name}',  'Sample Client Co.', $message);
            $message = str_replace('[client_name]',  'Sample Client Co.', $message);
            $message = str_replace('{contract}',     'Sample Contract 2026', $message);
            $message = str_replace('[contract]',     'Sample Contract 2026', $message);
            // Today's schedule placeholders
            $message = str_replace('{event_count}', '3', $message);
            $message = str_replace('{events_list}', "🕗 08:00 – 09:00 | Morning Standup (Meeting Room A)\n🕙 10:30 – 11:30 | Client Review – Sample Project\n🕑 14:00 – 15:00 | Team Retrospective", $message);

            $response = Http::post("https://api.telegram.org/bot{$settings->telegram_bot_token}/sendMessage", [
                'chat_id' => $chatId,
                'text' => "📝 Template Test (" . ($request->template_type ?? 'Custom') . ")\n\n" . $message,
                'parse_mode' => 'HTML',
            ]);

            if ($response->successful() && $response->json('ok')) {
                return response()->json([
                    'success' => true,
                    'message' => 'Template test sent successfully! Check your Telegram group.',
                ]);
            }

            return response()->json([
                'success' => false,
                'message' => 'Failed to send template: ' . ($response->json('description') ?? 'Unknown error'),
            ], 400);
        } catch (\Exception $e) {
            Log::error('Telegram template test failed: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to send template: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Send a custom broadcast message to the team Telegram group.
     */
    public function sendTeamMessage(Request $request)
    {
        $request->validate([
            'message' => 'required|string|max:4096',
            'target'  => 'nullable|string|in:team,internal_alert',
        ]);

        $settings = NotificationSetting::first();
        if (!$settings || !$settings->telegram_bot_token) {
            return response()->json(['success' => false, 'message' => 'Telegram is not configured.'], 400);
        }

        $target = (string) ($request->input('target') ?? 'team');
        $chatId = $target === 'internal_alert'
            ? (string) ($settings->internal_alert_group_id ?? '')
            : (string) ($settings->telegram_group_id ?? '');

        if ($chatId === '') {
            return response()->json([
                'success' => false,
                'message' => $target === 'internal_alert'
                    ? 'Internal alert group is not configured.'
                    : 'Team group is not configured.',
            ], 400);
        }

        $sent = static::sendNotificationToChat($chatId, $request->message);

        return $sent
            ? response()->json(['success' => true, 'message' => $target === 'internal_alert' ? 'Message sent to internal alert group.' : 'Message sent to team group.'])
            : response()->json(['success' => false, 'message' => 'Failed to send message.'], 500);
    }

    /**
     * Send an announcement message to the internal alert group using template.
     */
    public function sendInternalAlert(Request $request)
    {
        $request->validate([
            'announcement' => 'required|string|max:4096',
            'template'     => 'nullable|string|max:4096',
        ]);

        $settings = NotificationSetting::first();
        if (!$settings || !$settings->telegram_bot_token || !$settings->internal_alert_group_id) {
            return response()->json(['success' => false, 'message' => 'Internal alert group is not configured.'], 400);
        }

        $template = trim((string) ($request->input('template') ?? ''));
        $sent = static::sendInternalAlertAnnouncement((string) $request->announcement, [], $template !== '' ? $template : null);

        return $sent
            ? response()->json(['success' => true, 'message' => 'Announcement sent to internal alert group.'])
            : response()->json(['success' => false, 'message' => 'Failed to send announcement.'], 500);
    }

    /**
     * Send telegram notification (internal use)
     */
    public static function sendNotification(string $message)
    {
        $settings = NotificationSetting::first();

        if (!$settings || !$settings->telegram_bot_token || !$settings->telegram_group_id) {
            Log::info('Telegram notification skipped: Not configured');
            return false;
        }

        return static::sendNotificationToChat((string) $settings->telegram_group_id, $message);
    }

    public static function sendNotificationToChat(string $chatId, string $message): bool
    {
        $settings = NotificationSetting::first();

        if (!$settings || !$settings->telegram_bot_token || trim($chatId) === '') {
            Log::info('Telegram notification skipped: Missing bot token or chat ID');
            return false;
        }

        try {
            $response = Http::timeout(3)->connectTimeout(2)->post("https://api.telegram.org/bot{$settings->telegram_bot_token}/sendMessage", [
                'chat_id' => $chatId,
                'text' => $message,
                'parse_mode' => 'HTML',
            ]);

            return $response->successful() && $response->json('ok');
        } catch (\Exception $e) {
            Log::error('Telegram notification failed: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Send notification to a specific client's Telegram group
     */
    public static function sendClientNotification(CrmClient $client, string $message): bool
    {
        if (!$client->telegram_group_id) return false;

        $settings = NotificationSetting::first();
        if (!$settings || !$settings->telegram_bot_token) return false;

        try {
            $response = Http::timeout(3)->connectTimeout(2)->post("https://api.telegram.org/bot{$settings->telegram_bot_token}/sendMessage", [
                'chat_id' => $client->telegram_group_id,
                'text'    => $message,
                'parse_mode' => 'HTML',
            ]);
            $ok = $response->successful() && $response->json('ok');
            if (!$ok) {
                Log::warning("Telegram client notification rejected (client {$client->id}, chat {$client->telegram_group_id}, status {$response->status()}): " . $response->body());
            }
            return $ok;
        } catch (\Exception $e) {
            Log::error("Telegram client notification failed (client {$client->id}): " . $e->getMessage());
            return false;
        }
    }

    /**
     * List all CRM clients with their Telegram group notification settings
     */
    public function getClientGroups()
    {
        $clients = CrmClient::select('id', 'company_name', 'contact_name', 'telegram_group_id', 'telegram_notify_requests', 'telegram_notify_deliverables', 'request_message_template', 'delivery_message_template')
            ->whereNull('deleted_at')
            ->orderBy('company_name')
            ->get()
            ->map(fn($c) => [
                'id'                           => $c->id,
                'name'                         => $c->company_name,
                'contact'                      => $c->contact_name,
                'telegram_group_id'            => $c->telegram_group_id,
                'telegram_notify_requests'     => $c->telegram_notify_requests ?? true,
                'telegram_notify_deliverables' => $c->telegram_notify_deliverables ?? true,
                'request_message_template'     => $c->request_message_template,
                'delivery_message_template'    => $c->delivery_message_template,
                'connected'                    => !empty($c->telegram_group_id),
            ]);

        return response()->json(['success' => true, 'data' => $clients]);
    }

    /**
     * Update a client's Telegram group notification settings
     */
    public function updateClientGroup(Request $request, $clientId)
    {
        $request->validate([
            'telegram_group_id'            => 'nullable|string|max:50',
            'telegram_notify_requests'     => 'boolean',
            'telegram_notify_deliverables' => 'boolean',
            'request_message_template'     => 'nullable|string',
            'delivery_message_template'    => 'nullable|string',
        ]);

        $client = CrmClient::findOrFail($clientId);

        $payload = $request->only([
            'telegram_group_id',
            'telegram_notify_requests',
            'telegram_notify_deliverables',
            'request_message_template',
            'delivery_message_template',
        ]);

        // Keep request template fully user-driven.
        if (array_key_exists('request_message_template', $payload) && $payload['request_message_template'] !== null) {
            $tpl = trim((string) $payload['request_message_template']);
            $payload['request_message_template'] = $tpl === '' ? null : $tpl;
        }

        // Same handling for delivery template.
        if (array_key_exists('delivery_message_template', $payload) && $payload['delivery_message_template'] !== null) {
            $tpl = trim((string) $payload['delivery_message_template']);
            $payload['delivery_message_template'] = $tpl === '' ? null : $tpl;
        }

        $client->update($payload);

        return response()->json([
            'success' => true,
            'message' => 'Client notification settings updated.',
            'data'    => [
                'id'                           => $client->id,
                'name'                         => $client->company_name,
                'telegram_group_id'            => $client->telegram_group_id,
                'telegram_notify_requests'     => $client->telegram_notify_requests,
                'telegram_notify_deliverables' => $client->telegram_notify_deliverables,
                'request_message_template'     => $client->request_message_template,
                'delivery_message_template'    => $client->delivery_message_template,
                'connected'                    => !empty($client->telegram_group_id),
            ],
        ]);
    }

    /**
     * Send a test message to a client's Telegram group
     */
    public function testClientGroup(Request $request, $clientId)
    {
        $request->validate([
            'template_type' => 'nullable|string|in:request,delivery',
            'template'      => 'nullable|string',
            'message'       => 'nullable|string',
        ]);

        $settings = NotificationSetting::first();
        if (!$settings || !$settings->telegram_bot_token) {
            return response()->json(['success' => false, 'message' => 'Bot token not configured. Set it in Bot Setup first.'], 400);
        }

        $client = CrmClient::findOrFail($clientId);
        if (!$client->telegram_group_id) {
            return response()->json(['success' => false, 'message' => 'No Telegram group ID set for this client.'], 400);
        }

        $templateType = $request->input('template_type', 'request');
        $inputTemplate = trim((string) ($request->input('template') ?? $request->input('message') ?? ''));

        $defaultDeliveryTemplate =
            "📦 <b>Delivery Update</b>\n" .
            "━━━━━━━━━━━━━━━━\n" .
            "📌 <b>#{delivery_id} - {delivery_name}</b>\n" .
            "📝 Task: <b>{task_name}</b>\n" .
            "👤 Client: {client_name}\n" .
            "📋 Contract: {contract}\n" .
            "📊 Status: <b>{delivery_status}</b>\n" .
            "📅 Due: {due_date}\n" .
            "🏁 Completed: {complete_date}\n" .
            "⏱️ {work_status}";

        if ($templateType === 'delivery') {
            $savedTemplate = trim((string) ($client->delivery_message_template ?? ''));
            $text = $inputTemplate !== ''
                ? $inputTemplate
                : ($savedTemplate !== '' ? $savedTemplate : $defaultDeliveryTemplate);

            $text = strtr($text, [
                '{client_name}'      => $client->company_name,
                '{contract}'         => 'Sample Contract',
                '{request_title}'    => 'Sample Request Title',
                '{request_type}'     => 'video',
                '{request_id}'       => '67890',
                '{deliverable_name}' => 'Sample Deliverable',
                '{delivery_name}'    => 'Sample Deliverable',
                '{delivery_title}'   => 'Sample Deliverable',
                '{delivery_id}'      => '67890',
                '{deliverable_id}'   => '67890',
                '{id}'               => '67890',
                '{task_name}'        => 'Sample Task',
                '{task_title}'       => 'Sample Task',
                '{delivery_type}'    => 'video',
                '{delivery_status}'  => 'In Progress',
                '{status}'           => 'In Progress',
                '{due_date}'         => now()->addDays(2)->toDateString(),
                '{complete_date}'    => now()->addDays(1)->toDateString(),
                '{work_status}'      => 'On Time',
                '[client_name]'      => $client->company_name,
                '[contract]'         => 'Sample Contract',
                '[request_title]'    => 'Sample Request Title',
                '[request_type]'     => 'video',
                '[request_id]'       => '67890',
                '[deliverable_name]' => 'Sample Deliverable',
                '[delivery_name]'    => 'Sample Deliverable',
                '[delivery_title]'   => 'Sample Deliverable',
                '[delivery_id]'      => '67890',
                '[deliverable_id]'   => '67890',
                '[id]'               => '67890',
                '[task_name]'        => 'Sample Task',
                '[task_title]'       => 'Sample Task',
                '[delivery_type]'    => 'video',
                '[delivery_status]'  => 'In Progress',
                '[status]'           => 'In Progress',
                '[due_date]'         => now()->addDays(2)->toDateString(),
                '[complete_date]'    => now()->addDays(1)->toDateString(),
                '[work_status]'      => 'On Time',
            ]);
        } else {
            $savedReqTemplate = trim((string) ($client->request_message_template ?? ''));
            $defaultRequestTemplate =
                "📋 <b>New Request</b>\n" .
                "━━━━━━━━━━━━━━━━\n" .
                "📌 <b>{request_title}</b>\n" .
                "👤 Client: {client_name}\n" .
                "📋 Contract: {contract}\n" .
                "🏷️ Type: {request_type}\n" .
                "🗂️ Category: {service_category}\n" .
                "🛠️ Service: {service}\n" .
                "📊 Status: <b>{status}</b>\n" .
                "⚡ Priority: {priority}\n" .
                "📅 Due: {due_date}";
            $text = $inputTemplate !== ''
                ? $inputTemplate
                : ($savedReqTemplate !== '' ? $savedReqTemplate : $defaultRequestTemplate);

            $text = strtr($text, [
                '{client_name}'      => $client->company_name,
                '{contract}'         => 'Sample Contract',
                '{request_title}'    => 'Sample Request Title',
                '{request_type}'     => 'other',
                '{service}'          => 'Sample Service Name',
                '{service_category}' => 'Sample Service Category',
                '{status}'           => 'Submitted',
                '{priority}'         => 'High',
                '{prioty}'           => 'High',
                '{due_date}'         => now()->addDays(7)->toDateString(),
                '{request_id}'       => '12345',
                '[client_name]'      => $client->company_name,
                '[contract]'         => 'Sample Contract',
                '[request_title]'    => 'Sample Request Title',
                '[request_type]'     => 'other',
                '[service]'          => 'Sample Service Name',
                '[service_category]' => 'Sample Service Category',
                '[status]'           => 'Submitted',
                '[priority]'         => 'High',
                '[prioty]'           => 'High',
                '[due_date]'         => now()->addDays(7)->toDateString(),
                '[request_id]'       => '12345',
            ]);
        }

        try {
            $response = Http::post("https://api.telegram.org/bot{$settings->telegram_bot_token}/sendMessage", [
                'chat_id' => $client->telegram_group_id,
                'text'    => $text,
                'parse_mode' => 'HTML',
            ]);

            if ($response->successful() && $response->json('ok')) {
                return response()->json(['success' => true, 'message' => 'Test message sent to client group.']);
            }

            return response()->json([
                'success' => false,
                'message' => 'Failed: ' . ($response->json('description') ?? 'Unknown error'),
            ], 400);
        } catch (\Exception $e) {
            Log::error("Telegram client group test failed (client {$clientId}): " . $e->getMessage());
            return response()->json(['success' => false, 'message' => 'Connection failed: ' . $e->getMessage()], 500);
        }
    }

    /**
     * Send a templated internal alert announcement to the secondary internal group.
     *
     * @param array<string,string> $extraPlaceholders
     */
    public static function sendInternalAlertAnnouncement(string $announcement, array $extraPlaceholders = [], ?string $templateOverride = null): bool
    {
        $settings = NotificationSetting::first();
        if (!$settings || !$settings->telegram_bot_token || !$settings->internal_alert_group_id) {
            return false;
        }

        if (!($settings->internal_alert_notification ?? false)) {
            return false;
        }

        $template = trim((string) ($templateOverride ?? $settings->internal_alert_message_template ?? ''));
        if ($template === '') {
            $template = "🚨 <b>INTERNAL ALERT</b>\n━━━━━━━━━━━━━━━━\n{announcement}\n\nDate: {date}\nTime: {time}";
        }

        $tokens = [
            '{announcement}'  => $announcement,
            '[announcement]'  => $announcement,
            '{date}'          => now()->toDateString(),
            '[date]'          => now()->toDateString(),
            '{time}'          => now()->format('H:i'),
            '[time]'          => now()->format('H:i'),
        ];

        foreach ($extraPlaceholders as $key => $value) {
            $k = trim((string) $key);
            if ($k === '') {
                continue;
            }
            $tokens['{' . $k . '}'] = (string) $value;
            $tokens['[' . $k . ']'] = (string) $value;
        }

        $message = strtr($template, $tokens);
        return static::sendNotificationToChat((string) $settings->internal_alert_group_id, $message);
    }

    /**
     * Send a typed assignment notification (delivery or task) to the internal alert group.
     *
     * @param 'delivery'|'task' $type
     * @param array<string,string> $vars  Keys: staff_name, delivery_name, task_title, contract, client_name, due_date
     */
    public static function sendAssignmentNotification(string $type, array $vars): bool
    {
        $settings = NotificationSetting::first();

        if (!$settings || !$settings->telegram_bot_token || !$settings->internal_alert_group_id) {
            return false;
        }

        if (!($settings->internal_alert_notification ?? false)) {
            return false;
        }

        if ($type === 'delivery' && !($settings->assignment_delivery_notification ?? false)) {
            return false;
        }

        if ($type === 'task' && !($settings->assignment_task_notification ?? false)) {
            return false;
        }

        $defaultDelivery = "👷 <b>DELIVERY ASSIGNED</b>\n━━━━━━━━━━━━━━━━\nAssigned To: {staff_name}\nDelivery: {delivery_name}\nContract: {contract}\nClient: {client_name}\nDue Date: {due_date}\n\nDate: {date}\nTime: {time}";
        $defaultTask     = "📋 <b>TASK ASSIGNED</b>\n━━━━━━━━━━━━━━━━\nAssigned To: {staff_name}\nTask ID: {task_id}\nTask: {task_title}\nDelivery: {delivery_name}\nContract: {contract}\nClient: {client_name}\nDue Date: {due_date}\n\nDate: {date}\nTime: {time}";

        $template = $type === 'delivery'
            ? (trim((string) ($settings->assignment_delivery_message_template ?? '')) ?: $defaultDelivery)
            : (trim((string) ($settings->assignment_task_message_template     ?? '')) ?: $defaultTask);

        $tokens = [
            '{staff_name}'    => (string) ($vars['staff_name']    ?? '-'),
            '[staff_name]'    => (string) ($vars['staff_name']    ?? '-'),
            '{task_id}'       => (string) ($vars['task_id']       ?? '-'),
            '[task_id]'       => (string) ($vars['task_id']       ?? '-'),
            '{delivery_name}' => (string) ($vars['delivery_name'] ?? '-'),
            '[delivery_name]' => (string) ($vars['delivery_name'] ?? '-'),
            '{task_title}'    => (string) ($vars['task_title']    ?? '-'),
            '[task_title]'    => (string) ($vars['task_title']    ?? '-'),
            '{contract}'      => (string) ($vars['contract']      ?? '-'),
            '[contract]'      => (string) ($vars['contract']      ?? '-'),
            '{client_name}'   => (string) ($vars['client_name']   ?? '-'),
            '[client_name]'   => (string) ($vars['client_name']   ?? '-'),
            '{due_date}'      => (string) ($vars['due_date']      ?? '-'),
            '[due_date]'      => (string) ($vars['due_date']      ?? '-'),
            '{date}'          => now()->toDateString(),
            '[date]'          => now()->toDateString(),
            '{time}'          => now()->format('H:i'),
            '[time]'          => now()->format('H:i'),
        ];

        $message = strtr($template, $tokens);
        return static::sendNotificationToChat((string) $settings->internal_alert_group_id, $message);
    }
}
