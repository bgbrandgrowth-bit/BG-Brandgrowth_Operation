import { apiClient } from './api-client'

// ─── Shared constants ─────────────────────────────────────────────────────────

export const DEV_AI_PROJECT = 'Dev-AI'

export const TASK_TYPES = {
  PROJECT:    'dev-project',
  MILESTONE:  'dev-milestone',
  TASK:       'dev-task',
  NOTE:       'dev-note',
  RESEARCH:   'dev-research',
  AI_TASK:    'dev-ai-task',
} as const

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DevTask {
  id: number
  title: string
  description?: string | null
  status: string
  priority: string
  due_date?: string | null
  task_type?: string | null
  project?: string | null
  user?: { id: number; name: string } | null
  user_id?: number | null
  assigned_to?: number | null
  assigned_to_name?: string | null
  assigner?: { id: number; name: string } | null
  created_at?: string
  updated_at?: string
  subtasks?: DevSubtask[]
}

export interface DevSubtask {
  id: number
  title: string
  status: string
  priority?: string
  due_date?: string | null
  completed?: boolean
}

export interface AiPromptResult {
  result: string
  tool: string
  tokens_used?: number
}

// ─── AI prompt tools ─────────────────────────────────────────────────────────

export type AiTool =
  | 'task-breakdown'
  | 'sprint-planner'
  | 'research-summarizer'
  | 'code-reviewer'
  | 'doc-generator'
  | 'bug-classifier'

export const AI_TOOLS: { key: AiTool; label: string; icon: string; description: string; placeholder: string }[] = [
  {
    key: 'task-breakdown',
    label: 'Task Breakdown',
    icon: 'Layers',
    description: 'Describe a feature or requirement and get a structured task list with priorities.',
    placeholder: 'e.g. Build a user authentication system with OAuth2, remember-me, and 2FA support…',
  },
  {
    key: 'sprint-planner',
    label: 'Sprint Planner',
    icon: 'CalendarRange',
    description: 'Input milestone details, team size, and sprint length to get an allocation plan.',
    placeholder: 'e.g. Milestone: API v2 refactor. Team: 3 devs. Sprint: 2 weeks. Tasks: …',
  },
  {
    key: 'research-summarizer',
    label: 'Research Summarizer',
    icon: 'FlaskConical',
    description: 'Paste research findings and get an executive summary with a recommendation.',
    placeholder: 'Paste your research notes, findings, and observations here…',
  },
  {
    key: 'code-reviewer',
    label: 'Code Reviewer',
    icon: 'Code2',
    description: 'Paste a code snippet and receive feedback with severity tags.',
    placeholder: 'Paste your code snippet here…',
  },
  {
    key: 'doc-generator',
    label: 'Doc Generator',
    icon: 'FileText',
    description: 'Input a function or module description and get a markdown documentation draft.',
    placeholder: 'e.g. Function: processPayment(amount, currency, userId) — handles payment gateway…',
  },
  {
    key: 'bug-classifier',
    label: 'Bug Classifier',
    icon: 'Bug',
    description: 'Describe a bug and get a severity classification with affected area analysis.',
    placeholder: 'Describe the bug, symptoms, and how to reproduce it…',
  },
]

// ─── API client ───────────────────────────────────────────────────────────────

export const devAiApi = {
  /** Run an AI tool against the backend /api/dev-ai/prompt endpoint */
  prompt: (tool: AiTool, context: string, projectContext?: string): Promise<AiPromptResult> =>
    apiClient.request('/dev-ai/prompt', {
      method: 'POST',
      body: JSON.stringify({ tool, context, project_context: projectContext ?? null }),
    }) as Promise<AiPromptResult>,
}
