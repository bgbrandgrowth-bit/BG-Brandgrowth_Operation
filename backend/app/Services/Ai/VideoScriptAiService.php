<?php

namespace App\Services\Ai;

use App\Models\User;
use App\Models\UserAiProviderSetting;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class VideoScriptAiService
{
    public function getUserSetting(User $user): ?UserAiProviderSetting
    {
        return UserAiProviderSetting::where('user_id', $user->id)->first();
    }

    public function upsertUserSetting(User $user, array $data): UserAiProviderSetting
    {
        return UserAiProviderSetting::updateOrCreate(
            ['user_id' => $user->id],
            [
                'provider'          => $data['provider'] ?? 'openai',
                'model'             => $data['model'] ?? null,
                'api_key'           => $data['api_key'] ?? null,
                'fallback_provider' => $data['fallback_provider'] ?? null,
                'fallback_model'    => $data['fallback_model'] ?? null,
                'is_active'         => (bool)($data['is_active'] ?? true),
            ]
        );
    }

    public function maskApiKey(?string $key): ?string
    {
        if (!$key) {
            return null;
        }

        $len = strlen($key);
        if ($len <= 8) {
            return str_repeat('*', $len);
        }

        return substr($key, 0, 4) . str_repeat('*', max(4, $len - 8)) . substr($key, -4);
    }

    public function generate(array $input, ?User $user = null): array
    {
        $providers = $this->buildProviderChain($input, $user);

        if (empty($providers)) {
            throw new RuntimeException('AI provider is not configured. Add a personal API key or set default server keys.');
        }

        $lastError = null;
        foreach ($providers as $provider) {
            try {
                $raw = match ($provider['provider']) {
                    'openai' => $this->callOpenAi($provider['model'], $provider['api_key'], $input),
                    'gemini' => $this->callGemini($provider['model'], $provider['api_key'], $input),
                    default  => throw new RuntimeException('Unsupported provider: ' . $provider['provider']),
                };

                $normalized = $this->normalizeResult($raw);
                $normalized['_meta'] = [
                    'provider' => $provider['provider'],
                    'model'    => $provider['model'],
                ];

                return $normalized;
            } catch (\Throwable $e) {
                $lastError = $e;
            }
        }

        throw new RuntimeException($lastError?->getMessage() ?: 'AI generation failed for all providers.');
    }

    private function buildProviderChain(array $input, ?User $user): array
    {
        $chain = [];

        // One-off request override (not persisted unless caller saves separately)
        if (!empty($input['provider']) && !empty($input['api_key'])) {
            $chain[] = [
                'provider' => strtolower((string)$input['provider']),
                'model'    => (string)(($input['model'] ?? '') ?: $this->defaultModelFor((string)$input['provider'])),
                'api_key'  => (string)$input['api_key'],
            ];
        }

        // User saved setting
        if ($user && ($input['use_personal_key'] ?? true)) {
            $setting = $this->getUserSetting($user);
            if ($setting && $setting->is_active && $setting->api_key) {
                $chain[] = [
                    'provider' => strtolower((string)$setting->provider),
                    'model'    => trim((string)($setting->model ?: $this->defaultModelFor((string)$setting->provider))),
                    'api_key'  => (string)$setting->api_key,
                ];

                if ($setting->fallback_provider && $setting->fallback_model && $setting->api_key) {
                    $chain[] = [
                        'provider' => strtolower((string)$setting->fallback_provider),
                        'model'    => (string)$setting->fallback_model,
                        'api_key'  => (string)$setting->api_key,
                    ];
                }
            }
        }

        // Server default primary / fallback
        $primaryProvider = strtolower((string)config('services.ai.primary_provider', ''));
        $primaryModel = (string)config('services.ai.primary_model', '');
        $primaryKey = (string)config('services.ai.primary_api_key', '');
        if ($primaryProvider && $primaryModel && $primaryKey) {
            $chain[] = [
                'provider' => $primaryProvider,
                'model'    => $primaryModel,
                'api_key'  => $primaryKey,
            ];
        }

        $fallbackProvider = strtolower((string)config('services.ai.fallback_provider', ''));
        $fallbackModel = (string)config('services.ai.fallback_model', '');
        $fallbackKey = (string)config('services.ai.fallback_api_key', '');
        if ($fallbackProvider && $fallbackModel && $fallbackKey) {
            $chain[] = [
                'provider' => $fallbackProvider,
                'model'    => $fallbackModel,
                'api_key'  => $fallbackKey,
            ];
        }

        // Remove duplicates while preserving order.
        $seen = [];
        $deduped = [];
        foreach ($chain as $item) {
            $hash = $item['provider'] . '|' . $item['model'] . '|' . md5($item['api_key']);
            if (!isset($seen[$hash])) {
                $seen[$hash] = true;
                $deduped[] = $item;
            }
        }

        return $deduped;
    }

    private function defaultModelFor(string $provider): string
    {
        return match (strtolower($provider)) {
            'gemini' => 'gemini-2.5-flash',
            default  => 'gpt-4.1-mini',
        };
    }

    private function callOpenAi(string $model, string $apiKey, array $input): array
    {
        $prompt = $this->buildPrompt($input);

        $res = Http::timeout(60)
            ->withToken($apiKey)
            ->post('https://api.openai.com/v1/chat/completions', [
                'model' => $model,
                'temperature' => 0.35,
                'response_format' => ['type' => 'json_object'],
                'messages' => [
                    ['role' => 'system', 'content' => 'You are a professional video script writer specialising in the Cambodia market. Always write script content in the exact language specified in the user prompt. Return JSON only.'],
                    ['role' => 'user', 'content' => $prompt],
                ],
            ]);

        if (!$res->successful()) {
            throw new RuntimeException('OpenAI request failed: ' . $res->status() . ' ' . $res->body());
        }

        $content = (string) data_get($res->json(), 'choices.0.message.content', '');
        $json = json_decode($this->stripMarkdownJson($content), true);
        if (!is_array($json)) {
            throw new RuntimeException('OpenAI returned invalid JSON payload.');
        }

        return $json;
    }

    private function callGemini(string $model, string $apiKey, array $input): array
    {
        $prompt = $this->buildPrompt($input);

        // Normalise: strip any accidental "models/" prefix and whitespace.
        $model = trim(preg_replace('#^models/#i', '', trim($model)));

        // Validate model name — must be alphanum + hyphens/dots/underscores only.
        // Any other value (e.g. empty string or sentinel "__default__") falls back to default.
        if (!preg_match('/^[a-z][a-z0-9._\-]*$/i', $model)) {
            $model = 'gemini-2.5-flash';
        }

        // Pass API key via header — avoids URL encoding issues with base64-padded keys.
        $url = sprintf(
            'https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent',
            $model
        );

        $payload = [
            'contents' => [
                [
                    'parts' => [
                        ['text' => 'You are a professional video script writer specialising in the Cambodia market. Always write script content in the exact language specified in the user prompt. Return JSON only.'],
                        ['text' => $prompt],
                    ],
                ],
            ],
            'generationConfig' => [
                'temperature' => 0.35,
            ],
        ];

        $headers = [
            'x-goog-api-key' => $apiKey,
            'Content-Type'   => 'application/json',
        ];

        $res = Http::timeout(60)->withHeaders($headers)->post($url, $payload);

        // On 429 rate-limit: extract the suggested retryDelay and retry once.
        if ($res->status() === 429) {
            $retryAfterSec = $this->parseGeminiRetryDelay($res->json());
            if ($retryAfterSec > 0 && $retryAfterSec <= 30) {
                sleep((int) ceil($retryAfterSec));
                $res = Http::timeout(60)->withHeaders($headers)->post($url, $payload);
            }
        }

        if (!$res->successful()) {
            throw new RuntimeException($this->buildGeminiError($res->status(), $res->json(), $model));
        }

        $content = (string) data_get($res->json(), 'candidates.0.content.parts.0.text', '');
        $json = json_decode($this->stripMarkdownJson($content), true);
        if (!is_array($json)) {
            throw new RuntimeException('Gemini returned invalid JSON payload.');
        }

        return $json;
    }

    private function parseGeminiRetryDelay(?array $body): float
    {
        // RetryInfo.retryDelay is a string like "16s" or "16.279s"
        $delay = data_get($body, 'error.details', []);
        foreach ((array) $delay as $detail) {
            if (($detail['@type'] ?? '') === 'type.googleapis.com/google.rpc.RetryInfo') {
                $raw = (string)($detail['retryDelay'] ?? '');
                if (preg_match('/^([\d.]+)s?$/', $raw, $m)) {
                    return (float)$m[1];
                }
            }
        }
        return 0;
    }

    private function buildGeminiError(int $status, ?array $body, string $model): string
    {
        $apiMessage = (string) data_get($body, 'error.message', '');

        if ($status === 429) {
            $retryDelay = $this->parseGeminiRetryDelay($body);
            $wait = $retryDelay > 0 ? ' Please wait ' . (int) ceil($retryDelay) . ' seconds and try again.' : '';
            $hint = strpos($apiMessage, 'free_tier') !== false || strpos($apiMessage, 'free tier') !== false
                ? ' You are on the Gemini free tier — consider switching to a paid plan or using a lighter model (e.g. gemini-2.0-flash-lite).'
                : '';
            return 'Gemini rate limit exceeded.' . $wait . $hint;
        }

        // For other errors return the API message if it's short enough, else a generic message.
        if ($apiMessage && strlen($apiMessage) < 300) {
            return 'Gemini error: ' . $apiMessage;
        }

        return 'Gemini request failed with HTTP ' . $status . '.';
    }

    private function buildPrompt(array $input): string
    {
        $brief      = (string)($input['brief'] ?? '');
        $title      = (string)($input['title'] ?? 'Khmer Video Script');
        $audience   = (string)($input['audience'] ?? 'Cambodian audience');
        $tone       = (string)($input['tone'] ?? 'professional and clear');
        $langCode   = strtolower(trim((string)($input['language'] ?? 'km')));
        $cta        = (string)($input['cta'] ?? 'Contact us for more details');
        $durationSec = (int)($input['duration_sec'] ?? 45);
        $videoType  = (string)($input['video_type'] ?? 'explainer');

        $langMap = [
            'km'    => 'Khmer (ភាសាខ្មែរ)',
            'en'    => 'English',
            'km-en' => 'Khmer (ភាសាខ្មែរ) with English subtitles/notes',
        ];
        $langLabel = $langMap[$langCode] ?? 'Khmer (ភាសាខ្មែរ)';

        // Language is the most critical instruction — state it first and unambiguously.
        $languageDirective = match ($langCode) {
            'km'    => "CRITICAL: You MUST write ALL dialogue, scene descriptions, titles, names, and script_text fields entirely in Khmer script (ភាសាខ្មែរ). Do NOT use any English or romanised text in the script content.",
            'en'    => "CRITICAL: You MUST write ALL dialogue, scene descriptions, and script_text fields in English.",
            'km-en' => "CRITICAL: You MUST write all dialogue and script_text in Khmer script (ភាសាខ្មែរ). Add English translations in parentheses after each Khmer line.",
            default => "CRITICAL: You MUST write ALL dialogue and script content in Khmer script (ភាសាខ្មែរ).",
        };

        return "{$languageDirective}\n\n"
            . "Generate a structured video production script for the Cambodia market.\n"
            . "Script language: {$langLabel}\n"
            . "Requirements:\n"
            . "- Title: {$title}\n"
            . "- Brief: {$brief}\n"
            . "- Audience: {$audience}\n"
            . "- Tone: {$tone}\n"
            . "- CTA: {$cta}\n"
            . "- Target duration (seconds): {$durationSec}\n"
            . "- Video type: {$videoType}\n"
            . "- Include speaker attributions in scene script as 'Speaker: dialogue'.\n"
            . "Return JSON only with this shape:\n"
            . "{\n"
            . "  \"title\": string,\n"
            . "  \"brief\": string,\n"
            . "  \"video_type\": string,\n"
            . "  \"director\": string|null,\n"
            . "  \"format\": string|null,\n"
            . "  \"duration_min\": number|null,\n"
            . "  \"scenes\": [\n"
            . "    {\n"
            . "      \"scene_number\": number,\n"
            . "      \"name\": string,\n"
            . "      \"description\": string|null,\n"
            . "      \"script_text\": string|null,\n"
            . "      \"location_name\": string|null,\n"
            . "      \"time_of_day\": \"dawn\"|\"morning\"|\"afternoon\"|\"evening\"|\"night\"|null,\n"
            . "      \"interior_exterior\": \"INT\"|\"EXT\"|\"INT/EXT\"|null,\n"
            . "      \"duration_min\": number|null,\n"
            . "      \"shots\": [\n"
            . "        {\n"
            . "          \"shot_number\": number,\n"
            . "          \"shot_type\": string|null,\n"
            . "          \"camera_angle\": string|null,\n"
            . "          \"camera_movement\": string|null,\n"
            . "          \"duration_sec\": number|null,\n"
            . "          \"description\": string|null,\n"
            . "          \"notes\": string|null\n"
            . "        }\n"
            . "      ]\n"
            . "    }\n"
            . "  ],\n"
            . "  \"cast\": [\n"
            . "    {\n"
            . "      \"name\": string,\n"
            . "      \"character_name\": string|null,\n"
            . "      \"role\": string|null,\n"
            . "      \"scene_numbers\": number[]\n"
            . "    }\n"
            . "  ],\n"
            . "  \"props\": [\n"
            . "    {\n"
            . "      \"name\": string,\n"
            . "      \"quantity\": number|null,\n"
            . "      \"responsible_person\": string|null,\n"
            . "      \"scene_number\": number|null,\n"
            . "      \"notes\": string|null\n"
            . "    }\n"
            . "  ],\n"
            . "  \"locations\": [\n"
            . "    {\n"
            . "      \"name\": string,\n"
            . "      \"address\": string|null,\n"
            . "      \"notes\": string|null\n"
            . "    }\n"
            . "  ],\n"
            . "  \"checklist\": [\n"
            . "    {\n"
            . "      \"title\": string,\n"
            . "      \"phase\": \"pre_production\"|\"production\"|\"post_production\",\n"
            . "      \"notes\": string|null\n"
            . "    }\n"
            . "  ]\n"
            . "}";
    }

    private function stripMarkdownJson(string $value): string
    {
        $trim = trim($value);
        if (str_starts_with($trim, '```')) {
            $trim = preg_replace('/^```(?:json)?\s*/i', '', $trim) ?? $trim;
            $trim = preg_replace('/\s*```$/', '', $trim) ?? $trim;
        }

        return trim($trim);
    }

    private function normalizeResult(array $raw): array
    {
        $normalized = [
            'title'        => (string)($raw['title'] ?? 'AI Video Script Draft'),
            'brief'        => isset($raw['brief']) ? (string)$raw['brief'] : null,
            'video_type'   => (string)($raw['video_type'] ?? 'other'),
            'director'     => isset($raw['director']) ? (string)$raw['director'] : null,
            'format'       => isset($raw['format']) ? (string)$raw['format'] : null,
            'duration_min' => isset($raw['duration_min']) ? (int)$raw['duration_min'] : null,
            'scenes'       => [],
            'cast'         => [],
            'props'        => [],
            'locations'    => [],
            'checklist'    => [],
        ];

        $allowedShotTypes = ['wide', 'medium', 'close_up', 'extreme_close_up', 'aerial', 'POV', 'over_shoulder', 'cutaway', 'other'];
        $allowedAngles = ['eye_level', 'high_angle', 'low_angle', 'dutch_angle', 'birds_eye', 'worms_eye'];
        $allowedMoves = ['static', 'pan', 'tilt', 'zoom', 'dolly', 'tracking', 'handheld', 'crane', 'steadicam'];
        $allowedTod = ['dawn', 'morning', 'afternoon', 'evening', 'night'];
        $allowedIntExt = ['INT', 'EXT', 'INT/EXT'];
        $allowedPhase = ['pre_production', 'production', 'post_production'];

        foreach (($raw['scenes'] ?? []) as $idx => $scene) {
            if (!is_array($scene)) {
                continue;
            }

            $sceneNumber = (int)($scene['scene_number'] ?? ($idx + 1));
            $shots = [];
            foreach (($scene['shots'] ?? []) as $shotIdx => $shot) {
                if (!is_array($shot)) {
                    continue;
                }

                $shotType = isset($shot['shot_type']) && in_array($shot['shot_type'], $allowedShotTypes, true)
                    ? $shot['shot_type']
                    : null;
                $angle = isset($shot['camera_angle']) && in_array($shot['camera_angle'], $allowedAngles, true)
                    ? $shot['camera_angle']
                    : null;
                $move = isset($shot['camera_movement']) && in_array($shot['camera_movement'], $allowedMoves, true)
                    ? $shot['camera_movement']
                    : null;

                $shots[] = [
                    'shot_number'     => (int)($shot['shot_number'] ?? ($shotIdx + 1)),
                    'shot_type'       => $shotType,
                    'camera_angle'    => $angle,
                    'camera_movement' => $move,
                    'duration_sec'    => isset($shot['duration_sec']) ? max(1, (int)$shot['duration_sec']) : null,
                    'description'     => isset($shot['description']) ? (string)$shot['description'] : null,
                    'notes'           => isset($shot['notes']) ? (string)$shot['notes'] : null,
                ];
            }

            $tod = isset($scene['time_of_day']) && in_array($scene['time_of_day'], $allowedTod, true)
                ? $scene['time_of_day']
                : null;
            $intExt = isset($scene['interior_exterior']) && in_array($scene['interior_exterior'], $allowedIntExt, true)
                ? $scene['interior_exterior']
                : null;

            $normalized['scenes'][] = [
                'scene_number'      => $sceneNumber,
                'name'              => isset($scene['name']) ? (string)$scene['name'] : null,
                'description'       => isset($scene['description']) ? (string)$scene['description'] : null,
                'script_text'       => isset($scene['script_text']) ? (string)$scene['script_text'] : null,
                'location_name'     => isset($scene['location_name']) ? (string)$scene['location_name'] : null,
                'time_of_day'       => $tod,
                'interior_exterior' => $intExt,
                'duration_min'      => isset($scene['duration_min']) ? max(1, (int)$scene['duration_min']) : null,
                'shots'             => $shots,
            ];
        }

        foreach (($raw['cast'] ?? []) as $cast) {
            if (!is_array($cast) || empty($cast['name'])) {
                continue;
            }
            $sceneNumbers = array_values(array_filter(array_map('intval', (array)($cast['scene_numbers'] ?? []))));
            $normalized['cast'][] = [
                'name'           => (string)$cast['name'],
                'character_name' => isset($cast['character_name']) ? (string)$cast['character_name'] : null,
                'role'           => isset($cast['role']) ? (string)$cast['role'] : null,
                'scene_numbers'  => $sceneNumbers,
            ];
        }

        foreach (($raw['props'] ?? []) as $prop) {
            if (!is_array($prop) || empty($prop['name'])) {
                continue;
            }
            $normalized['props'][] = [
                'name'               => (string)$prop['name'],
                'quantity'           => isset($prop['quantity']) ? max(1, (int)$prop['quantity']) : 1,
                'responsible_person' => isset($prop['responsible_person']) ? (string)$prop['responsible_person'] : null,
                'scene_number'       => isset($prop['scene_number']) ? (int)$prop['scene_number'] : null,
                'notes'              => isset($prop['notes']) ? (string)$prop['notes'] : null,
            ];
        }

        foreach (($raw['locations'] ?? []) as $loc) {
            if (!is_array($loc) || empty($loc['name'])) {
                continue;
            }
            $normalized['locations'][] = [
                'name'    => (string)$loc['name'],
                'address' => isset($loc['address']) ? (string)$loc['address'] : null,
                'notes'   => isset($loc['notes']) ? (string)$loc['notes'] : null,
            ];
        }

        foreach (($raw['checklist'] ?? []) as $item) {
            if (!is_array($item) || empty($item['title'])) {
                continue;
            }
            $phase = isset($item['phase']) && in_array($item['phase'], $allowedPhase, true)
                ? $item['phase']
                : 'pre_production';
            $normalized['checklist'][] = [
                'title' => (string)$item['title'],
                'phase' => $phase,
                'notes' => isset($item['notes']) ? (string)$item['notes'] : null,
            ];
        }

        return $normalized;
    }
}
