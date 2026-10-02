<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class DevAiController extends Controller
{
    /**
     * POST /api/dev-ai/prompt
     *
     * Accepts: { tool, context, project_context }
     * Returns: { success, result, tool, tokens_used }
     *
     * If OPENAI_API_KEY is configured, the request is forwarded to GPT-4o-mini.
     * Otherwise a structured placeholder response is returned so the UI still
     * functions in environments without an AI key.
     */
    public function prompt(Request $request)
    {
        $request->validate([
            'tool'            => 'required|string|max:100',
            'context'         => 'required|string|max:8000',
            'project_context' => 'nullable|string|max:4000',
        ]);

        $tool           = $request->input('tool');
        $context        = $request->input('context');
        $projectContext = $request->input('project_context', '');

        $systemPrompts = [
            'task-breakdown'       => 'You are an expert project manager. Break the given feature/goal into clear, actionable development tasks with estimated effort.',
            'sprint-planner'       => 'You are a senior Scrum master. Organize the given tasks into a realistic sprint plan with capacity awareness and priority ordering.',
            'research-summarizer'  => 'You are a technical research analyst. Summarize the given research findings into key insights, pros/cons, and a clear recommendation.',
            'code-reviewer'        => 'You are a senior software engineer. Review the provided code for bugs, security issues, performance problems, and best-practice violations.',
            'doc-generator'        => 'You are a technical writer. Generate clear, concise documentation for the given code or feature description.',
            'bug-classifier'       => 'You are a QA engineer. Classify the given bug report by severity, likely root cause, and suggested fix approach.',
        ];

        $systemPrompt = $systemPrompts[$tool] ?? 'You are a helpful AI assistant for a software development team.';

        $apiKey = config('services.openai.key', env('OPENAI_API_KEY'));

        if ($apiKey) {
            return $this->callOpenAi($apiKey, $systemPrompt, $context, $projectContext, $tool);
        }

        return $this->placeholderResponse($tool, $context);
    }

    private function callOpenAi(string $apiKey, string $systemPrompt, string $context, string $projectContext, string $tool)
    {
        $messages = [
            ['role' => 'system', 'content' => $systemPrompt],
        ];

        if ($projectContext) {
            $messages[] = ['role' => 'user', 'content' => "Project context:\n{$projectContext}"];
            $messages[] = ['role' => 'assistant', 'content' => 'Understood. Please provide the details.'];
        }

        $messages[] = ['role' => 'user', 'content' => $context];

        try {
            $response = Http::withToken($apiKey)
                ->timeout(30)
                ->post('https://api.openai.com/v1/chat/completions', [
                    'model'       => 'gpt-4o-mini',
                    'messages'    => $messages,
                    'max_tokens'  => 1500,
                    'temperature' => 0.4,
                ]);

            if ($response->failed()) {
                Log::error('OpenAI API error', ['status' => $response->status(), 'body' => $response->body()]);
                return $this->placeholderResponse($tool, $context, 'OpenAI request failed — showing placeholder.');
            }

            $body       = $response->json();
            $result     = $body['choices'][0]['message']['content'] ?? '';
            $tokensUsed = $body['usage']['total_tokens'] ?? 0;

            return response()->json([
                'success'     => true,
                'result'      => $result,
                'tool'        => $tool,
                'tokens_used' => $tokensUsed,
            ]);
        } catch (\Exception $e) {
            Log::error('DevAiController::prompt OpenAI exception', ['error' => $e->getMessage()]);
            return $this->placeholderResponse($tool, $context, 'AI service unavailable — showing placeholder.');
        }
    }

    private function placeholderResponse(string $tool, string $context, string $note = '')
    {
        $preview = mb_substr($context, 0, 80);
        $noteText = $note ? "\n\n_Note: {$note}_" : "\n\n_Note: No OPENAI_API_KEY configured — this is a placeholder response._";

        $result = match ($tool) {
            'task-breakdown'      => "**Task Breakdown**\n\n1. Research & planning\n2. Implementation\n3. Testing & QA\n4. Documentation\n5. Review & merge\n\n> Input: \"{$preview}…\"{$noteText}",
            'sprint-planner'      => "**Sprint Plan**\n\n- **Week 1**: Setup, core implementation\n- **Week 2**: Integration & testing\n- **Week 3**: Polishing & deployment\n\n> Input: \"{$preview}…\"{$noteText}",
            'research-summarizer' => "**Research Summary**\n\n**Key Insights**: Based on the provided context.\n**Recommendation**: Proceed with the proposed approach.\n\n> Input: \"{$preview}…\"{$noteText}",
            'code-reviewer'       => "**Code Review**\n\n✅ Structure looks good.\n⚠️ Consider adding error handling.\n💡 Suggestion: Add unit tests.\n\n> Input: \"{$preview}…\"{$noteText}",
            'doc-generator'       => "**Documentation**\n\n## Overview\nThis component/feature handles the described functionality.\n\n## Usage\nRefer to inline comments and parameter descriptions.\n\n> Input: \"{$preview}…\"{$noteText}",
            'bug-classifier'      => "**Bug Classification**\n\n- **Severity**: Medium\n- **Likely Root Cause**: Logic error\n- **Suggested Fix**: Review the relevant code path and add validation.\n\n> Input: \"{$preview}…\"{$noteText}",
            default               => "**AI Response**\n\nProcessed request for tool `{$tool}`.\n\n> Input: \"{$preview}…\"{$noteText}",
        };

        return response()->json([
            'success'     => true,
            'result'      => $result,
            'tool'        => $tool,
            'tokens_used' => 0,
        ]);
    }
}
