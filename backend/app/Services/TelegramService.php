<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class TelegramService
{
    private ?string $botToken;
    private ?string $chatId;

    public function __construct()
    {
        $this->botToken = config('services.telegram.bot_token');
        $this->chatId   = config('services.telegram.chat_id');
    }

    /**
     * Send a plain text message to the configured Telegram group.
     */
    public function sendMessage(string $text): bool
    {
        if (empty($this->botToken) || empty($this->chatId)) {
            Log::warning('TelegramService: bot_token or chat_id not configured.');
            return false;
        }

        try {
            $response = Http::timeout(10)->post(
                "https://api.telegram.org/bot{$this->botToken}/sendMessage",
                [
                    'chat_id'    => $this->chatId,
                    'text'       => $text,
                    'parse_mode' => 'HTML',
                ]
            );

            if (!$response->successful()) {
                Log::error('TelegramService: failed to send message.', [
                    'status' => $response->status(),
                    'body'   => $response->body(),
                ]);
                return false;
            }

            return true;
        } catch (\Throwable $e) {
            Log::error('TelegramService: exception sending message.', [
                'error' => $e->getMessage(),
            ]);
            return false;
        }
    }

    /**
     * Send a knowledge-share notification to the group.
     */
    public function notifyKnowledgeShare(
        string $userName,
        string $title,
        string $category,
        string $url
    ): bool {
        $text = "📚 <b>New Knowledge Shared!</b>\n\n"
            . "👤 <b>By:</b> {$userName}\n"
            . "📌 <b>Title:</b> {$title}\n"
            . "🏷️ <b>Category:</b> {$category}\n"
            . "🔗 <b>Link:</b> {$url}";

        return $this->sendMessage($text);
    }
}
