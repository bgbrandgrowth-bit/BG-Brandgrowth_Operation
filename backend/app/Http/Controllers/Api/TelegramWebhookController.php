<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CrmClient;
use App\Models\NotificationSetting;
use App\Models\Project;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Handles incoming Telegram Bot webhook updates.
 *
 * How it works
 * ─────────────────────────────────────────────────────────────────────────
 * 1. A client opens the Telegram Mini App link (deep-link with their token).
 * 2. The bot receives `/start <portal_token>` and links the chat_id to the
 *    CRM client record.
 * 3. The client can then type /status to see their projects, or /request to
 *    submit a new task request.
 *
 * Register the webhook once with:
 *   POST https://api.telegram.org/bot<TOKEN>/setWebhook
 *        ?url=https://yourdomain.com/api/telegram/webhook
 */
class TelegramWebhookController extends Controller
{
    private function botToken(): ?string
    {
        $settings = NotificationSetting::first();
        return $settings?->telegram_bot_token;
    }

    private function sendMessage(string $chatId, string $text): void
    {
        $token = $this->botToken();
        if (!$token) return;

        Http::post("https://api.telegram.org/bot{$token}/sendMessage", [
            'chat_id'    => $chatId,
            'text'       => $text,
            'parse_mode' => 'HTML',
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // POST /telegram/webhook  (public, no auth — Telegram calls this)
    // ──────────────────────────────────────────────────────────────────────
    public function handle(Request $request)
    {
        try {
            $update  = $request->all();
            $message = $update['message'] ?? $update['callback_query']['message'] ?? null;

            if (!$message) {
                return response()->json(['ok' => true]);
            }

            $chatId = (string) $message['chat']['id'];
            $text   = trim($message['text'] ?? '');
            $from   = $message['from'] ?? [];
            $firstName = $from['first_name'] ?? 'there';

            // ── /start [portal_token] ───────────────────────────────────
            if (str_starts_with($text, '/start')) {
                $parts = explode(' ', $text, 2);
                $token = $parts[1] ?? null;

                if ($token) {
                    $hashed = hash('sha256', $token);
                    $client = CrmClient::where('portal_token', $hashed)
                        ->where('portal_token_expires_at', '>', now())
                        ->first();

                    if ($client) {
                        $client->update(['telegram_chat_id' => $chatId]);
                        $this->sendMessage(
                            $chatId,
                            "👋 Hello <b>{$firstName}</b>!\n\n" .
                            "You are now connected to the <b>{$client->company_name}</b> project portal.\n\n" .
                            "Use the commands below:\n" .
                            "📊 /status — View your project status\n" .
                            "📋 /tasks — View open tasks\n" .
                            "📝 /request — Submit a new request\n" .
                            "❓ /help — Show this menu"
                        );
                        return response()->json(['ok' => true]);
                    }
                }

                // No token → try to look up by existing chat_id
                $client = CrmClient::where('telegram_chat_id', $chatId)->first();
                if ($client) {
                    $this->sendMessage($chatId,
                        "👋 Welcome back, <b>{$firstName}</b>!\n\n" .
                        "You are connected to <b>{$client->company_name}</b>.\n" .
                        "Type /status to see your projects."
                    );
                } else {
                    $this->sendMessage($chatId,
                        "👋 Hi <b>{$firstName}</b>!\n\n" .
                        "To link your account, please use the invite link provided by your account manager.\n\n" .
                        "If you already have a link, open it to get started."
                    );
                }
                return response()->json(['ok' => true]);
            }

            // For all other commands, we need the client record
            $client = CrmClient::where('telegram_chat_id', $chatId)->first();

            if (!$client) {
                $this->sendMessage($chatId,
                    "❌ Your Telegram account is not linked to any client profile.\n" .
                    "Please use the invite link sent by your account manager."
                );
                return response()->json(['ok' => true]);
            }

            // ── /status ─────────────────────────────────────────────────
            if ($text === '/status') {
                $projects = Project::where('crm_client_id', $client->id)
                    ->where('status', 'active')
                    ->withCount([
                        'tasks as pending_tasks'     => fn ($q) => $q->where('status', 'pending'),
                        'tasks as in_progress_tasks' => fn ($q) => $q->where('status', 'in-progress'),
                        'tasks as review_tasks'      => fn ($q) => $q->where('status', 'review'),
                        'tasks as completed_tasks'   => fn ($q) => $q->where('status', 'completed'),
                    ])
                    ->get();

                if ($projects->isEmpty()) {
                    $this->sendMessage($chatId, "📭 No active projects found for <b>{$client->company_name}</b>.");
                    return response()->json(['ok' => true]);
                }

                $msg = "📊 <b>Project Status — {$client->company_name}</b>\n\n";
                foreach ($projects as $p) {
                    $total = $p->pending_tasks + $p->in_progress_tasks + $p->review_tasks + $p->completed_tasks;
                    $pct   = $total > 0 ? round(($p->completed_tasks / $total) * 100) : 0;
                    $msg  .= "🗂 <b>{$p->name}</b>\n";
                    $msg  .= "  ✅ {$p->completed_tasks} done · 🔄 {$p->in_progress_tasks} in-progress · ⏳ {$p->pending_tasks} pending\n";
                    $msg  .= "  Progress: {$pct}%\n\n";
                }

                $this->sendMessage($chatId, $msg);
                return response()->json(['ok' => true]);
            }

            // ── /tasks ─────────────────────────────────────────────────
            if ($text === '/tasks') {
                $openTasks = \App\Models\Task::whereHas('project', fn ($q) => $q->where('crm_client_id', $client->id))
                    ->whereIn('status', ['pending', 'in-progress', 'review'])
                    ->with('project:id,name')
                    ->orderBy('due_date')
                    ->take(10)
                    ->get();

                if ($openTasks->isEmpty()) {
                    $this->sendMessage($chatId, "🎉 No open tasks right now!");
                    return response()->json(['ok' => true]);
                }

                $msg = "📋 <b>Open Tasks — {$client->company_name}</b>\n\n";
                foreach ($openTasks as $t) {
                    $statusIcon = match ($t->status) {
                        'in-progress' => '🔄',
                        'review'      => '👀',
                        default       => '⏳',
                    };
                    $due  = $t->due_date ? ' · due ' . \Carbon\Carbon::parse($t->due_date)->format('M d') : '';
                    $msg .= "{$statusIcon} <b>{$t->title}</b>\n";
                    $msg .= "   [{$t->project->name}]{$due}\n\n";
                }

                if ($openTasks->count() === 10) {
                    $msg .= "…and more. Visit your portal for the full list.";
                }

                $this->sendMessage($chatId, $msg);
                return response()->json(['ok' => true]);
            }

            // ── /request ────────────────────────────────────────────────
            if ($text === '/request') {
                $portalUrl = config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:5000'))
                    . '/client-portal';

                $this->sendMessage(
                    $chatId,
                    "📝 <b>Submit a Request</b>\n\n" .
                    "To submit a project request, please visit your client portal:\n" .
                    "{$portalUrl}\n\n" .
                    "Or type your request in the format:\n" .
                    "<code>REQUEST: [your request description]</code>"
                );
                return response()->json(['ok' => true]);
            }

            // ── Free-text REQUEST: prefix ────────────────────────────────
            if (str_starts_with(strtoupper($text), 'REQUEST:')) {
                $requestTitle = trim(substr($text, 8));
                if (!$requestTitle) {
                    $this->sendMessage($chatId, "Please add a description after REQUEST:\nExample: REQUEST: Add new social media banner");
                    return response()->json(['ok' => true]);
                }

                // Find the first active project for this client
                $project = Project::where('crm_client_id', $client->id)
                    ->where('status', 'active')
                    ->first();

                if (!$project) {
                    $this->sendMessage($chatId, "❌ No active project found to attach this request to.");
                    return response()->json(['ok' => true]);
                }

                // Get or create a user for the client
                $user = \App\Models\User::where('id', $client->user_id)->first();

                \App\Models\Approval::create([
                    'submitted_by' => $user?->id,
                    'project_id'   => $project->id,
                    'project_name' => $project->name,
                    'client_name'  => $client->company_name,
                    'type'         => 'Client Request',
                    'title'        => $requestTitle,
                    'priority'     => 'medium',
                    'status'       => 'pending',
                    'source'       => 'telegram',
                ]);

                $this->sendMessage(
                    $chatId,
                    "✅ <b>Request submitted!</b>\n\n" .
                    "🗂 Project: <b>{$project->name}</b>\n" .
                    "📝 Request: <b>{$requestTitle}</b>\n\n" .
                    "Your account manager will review it shortly."
                );
                return response()->json(['ok' => true]);
            }

            // ── /help ────────────────────────────────────────────────────
            $this->sendMessage(
                $chatId,
                "❓ <b>Available Commands</b>\n\n" .
                "📊 /status — View your project status\n" .
                "📋 /tasks — View open tasks\n" .
                "📝 /request — Submit a new request\n\n" .
                "Or send: <code>REQUEST: [description]</code>"
            );

        } catch (\Throwable $e) {
            Log::error('Telegram webhook error: ' . $e->getMessage());
        }

        return response()->json(['ok' => true]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // POST /telegram/set-webhook  (staff — admin only)
    // Registers this server's URL as the Telegram bot webhook.
    // ──────────────────────────────────────────────────────────────────────
    public function setWebhook(Request $request)
    {
        $token = $this->botToken();
        if (!$token) {
            return response()->json(['success' => false, 'message' => 'Bot token not configured.'], 400);
        }

        $webhookUrl = config('app.url') . '/api/telegram/webhook';

        $response = Http::get("https://api.telegram.org/bot{$token}/setWebhook", [
            'url'             => $webhookUrl,
            'allowed_updates' => ['message', 'callback_query'],
        ]);

        return response()->json([
            'success'     => $response->json('ok'),
            'webhook_url' => $webhookUrl,
            'telegram'    => $response->json(),
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────
    // GET /telegram/mini-app-link/{clientId}  (staff)
    // Returns a Telegram Mini App / deep-link URL for the client.
    // ──────────────────────────────────────────────────────────────────────
    public function miniAppLink(int $clientId)
    {
        $client = CrmClient::findOrFail($clientId);

        $settings = NotificationSetting::first();
        $botUsername = $settings?->telegram_bot_username ?? env('TELEGRAM_BOT_USERNAME');

        if (!$botUsername) {
            return response()->json([
                'success' => false,
                'message' => 'Telegram bot username not configured. Set TELEGRAM_BOT_USERNAME in .env.',
            ], 400);
        }

        // If the client has a portal token, embed it as the start parameter
        $startParam = null;
        if ($client->portal_token && $client->portal_token_expires_at?->isFuture()) {
            // We cannot reverse the hash, so we need the raw token stored temporarily.
            // The portal_token column stores the sha256 hash; we'll need a plain token column too.
            // For now, direct users to use the web portal link instead.
        }

        $botLink = "https://t.me/{$botUsername}";

        return response()->json([
            'success'  => true,
            'bot_link' => $botLink,
            'note'     => 'Ask the client to click Start after clicking this link. ' .
                          'Use generate-invite to get a magic-link that auto-links their account.',
            'client'   => [
                'id'              => $client->id,
                'company_name'    => $client->company_name,
                'telegram_chat_id'=> $client->telegram_chat_id,
                'has_telegram'    => (bool) $client->telegram_chat_id,
            ],
        ]);
    }
}
