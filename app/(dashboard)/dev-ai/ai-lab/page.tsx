"use client"

import { useState, useCallback } from "react"
import { devAiApi, AI_TOOLS, type AiTool } from "@/lib/dev-ai-api"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  Bug, CalendarRange, Code2, FileText, FlaskConical,
  Layers, Loader2, Sparkles, Trash2, X, Clock,
} from "lucide-react"
import { format } from "date-fns"

// ─── Icon map ─────────────────────────────────────────────────────────────────

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Layers:        Layers,
  CalendarRange: CalendarRange,
  FlaskConical:  FlaskConical,
  Code2:         Code2,
  FileText:      FileText,
  Bug:           Bug,
}

const TOOL_COLORS: Record<AiTool, string> = {
  "task-breakdown":      "from-indigo-500 to-indigo-600",
  "sprint-planner":      "from-violet-500 to-violet-600",
  "research-summarizer": "from-teal-500 to-teal-600",
  "code-reviewer":       "from-orange-500 to-orange-600",
  "doc-generator":       "from-blue-500 to-blue-600",
  "bug-classifier":      "from-red-500 to-red-600",
}

const TOOL_LIGHT: Record<AiTool, string> = {
  "task-breakdown":      "bg-indigo-50 border-indigo-200 text-indigo-700",
  "sprint-planner":      "bg-violet-50 border-violet-200 text-violet-700",
  "research-summarizer": "bg-teal-50 border-teal-200 text-teal-700",
  "code-reviewer":       "bg-orange-50 border-orange-200 text-orange-700",
  "doc-generator":       "bg-blue-50 border-blue-200 text-blue-700",
  "bug-classifier":      "bg-red-50 border-red-200 text-red-700",
}

// ─── History entry ────────────────────────────────────────────────────────────

interface HistoryEntry {
  id:        string
  tool:      AiTool
  toolLabel: string
  context:   string
  result:    string
  ts:        number
}

const HISTORY_KEY = "dev-ai-lab-history"
const MAX_HISTORY  = 20

function loadHistory(): HistoryEntry[] {
  if (typeof window === "undefined") return []
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]").slice(0, MAX_HISTORY) } catch { return [] }
}

function saveHistory(entries: HistoryEntry[]) {
  if (typeof window === "undefined") return
  localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY)))
}

// ─── Tool card ────────────────────────────────────────────────────────────────

function ToolCard({ tool, isSelected, onClick }: {
  tool: typeof AI_TOOLS[number]
  isSelected: boolean
  onClick: () => void
}) {
  const Icon = ICON_MAP[tool.icon] ?? Sparkles
  const gradient = TOOL_COLORS[tool.key]
  const light    = TOOL_LIGHT[tool.key]

  return (
    <button
      onClick={onClick}
      className={`w-full text-left rounded-xl border-2 p-4 transition-all space-y-2 ${
        isSelected
          ? `${light} shadow-md scale-[1.01]`
          : "bg-white border-gray-200 hover:border-gray-300 hover:shadow-sm"
      }`}
    >
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-xl bg-gradient-to-br ${gradient} shrink-0`}>
          <Icon className="h-4 w-4 text-white" />
        </div>
        <div>
          <p className="text-[13px] font-bold text-gray-900 leading-tight">{tool.label}</p>
        </div>
      </div>
      <p className="text-[11px] text-gray-500 leading-relaxed">{tool.description}</p>
    </button>
  )
}

// ─── Prompt Panel ─────────────────────────────────────────────────────────────

function PromptPanel({
  tool,
  history,
  onResult,
  onClose,
}: {
  tool: typeof AI_TOOLS[number]
  history: HistoryEntry[]
  onResult: (entry: HistoryEntry) => void
  onClose: () => void
}) {
  const [context,  setContext]  = useState("")
  const [result,   setResult]   = useState<string | null>(null)
  const [loading,  setLoading]  = useState(false)
  const [err,      setErr]      = useState<string | null>(null)

  const gradient = TOOL_COLORS[tool.key]
  const Icon = ICON_MAP[tool.icon] ?? Sparkles

  const toolHistory = history.filter(h => h.tool === tool.key)

  async function run() {
    if (!context.trim()) return
    setErr(null); setLoading(true); setResult(null)
    try {
      const res = await devAiApi.prompt(tool.key, context)
      setResult(res.result)
      onResult({
        id:        `${Date.now()}-${tool.key}`,
        tool:      tool.key,
        toolLabel: tool.label,
        context:   context.trim(),
        result:    res.result,
        ts:        Date.now(),
      })
    } catch (e: any) {
      setErr(e?.message ?? "AI request failed. Please check your connection and try again.")
    } finally { setLoading(false) }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Panel header */}
      <div className={`bg-gradient-to-r ${gradient} px-5 py-4 text-white flex items-center justify-between`}>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-white/20">
            <Icon className="h-4 w-4 text-white" />
          </div>
          <div>
            <h2 className="text-sm font-bold">{tool.label}</h2>
            <p className="text-[10px] text-white/70">AI-powered · Dev-AI Hub</p>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20 transition-colors">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Panel body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {/* Input */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
          <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Your Input</p>
          <Textarea
            value={context}
            onChange={e => setContext(e.target.value)}
            placeholder={tool.placeholder}
            rows={6}
            className="text-xs resize-none"
            autoFocus
          />
          {err && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              <p className="text-[11px] text-red-600">{err}</p>
            </div>
          )}
          <Button
            onClick={run}
            disabled={loading || !context.trim()}
            className={`w-full gap-2 bg-gradient-to-r ${gradient} text-white border-0 hover:opacity-90`}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? "Generating…" : `Run ${tool.label}`}
          </Button>
        </div>

        {/* Result */}
        {result && (
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Result</p>
              <button
                onClick={() => navigator.clipboard.writeText(result)}
                className="text-[10px] text-indigo-600 hover:underline"
              >
                Copy
              </button>
            </div>
            <pre className="text-[11px] text-gray-700 whitespace-pre-wrap leading-relaxed font-sans bg-gray-50 rounded-lg p-3">
              {result}
            </pre>
          </div>
        )}

        {/* History for this tool */}
        {toolHistory.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Recent · {tool.label}</p>
            {toolHistory.slice(0, 5).map(h => (
              <div key={h.id} className="border border-gray-100 rounded-lg p-3 space-y-1.5 cursor-pointer hover:border-indigo-200 hover:bg-indigo-50/30 transition-colors"
                onClick={() => { setContext(h.context); setResult(h.result) }}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] text-gray-500 flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {format(new Date(h.ts), "MMM d, h:mm a")}
                  </p>
                </div>
                <p className="text-[11px] text-gray-600 line-clamp-2">{h.context}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AiLabPage() {
  const [selectedTool, setSelectedTool] = useState<AiTool | null>(null)
  const [history,      setHistory]      = useState<HistoryEntry[]>(() => loadHistory())

  const activeTool = AI_TOOLS.find(t => t.key === selectedTool)

  function handleResult(entry: HistoryEntry) {
    setHistory(prev => {
      const updated = [entry, ...prev.filter(h => h.id !== entry.id)].slice(0, MAX_HISTORY)
      saveHistory(updated)
      return updated
    })
  }

  function clearHistory() {
    setHistory([])
    saveHistory([])
  }

  return (
    <div className="main-content flex h-screen overflow-hidden bg-[#F8FAFC]">

      {/* ── Left: Tool Grid ─────────────────────────────────────────── */}
      <div className={`flex flex-col transition-all duration-300 ${activeTool ? "w-80 lg:w-96 shrink-0" : "flex-1"} border-r border-gray-200 bg-white overflow-y-auto`}>

        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-gray-900">AI Lab</h1>
              <p className="text-[10px] text-gray-400">{AI_TOOLS.length} AI-powered tools</p>
            </div>
          </div>
          <p className="mt-2.5 text-[11px] text-gray-500 leading-relaxed">
            Select a tool to assist with development, research, documentation, and more. All results are scoped to your Dev-AI workspace context.
          </p>
        </div>

        {/* Tool cards */}
        <div className={`p-4 flex-1 ${activeTool ? "space-y-2" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"}`}>
          {AI_TOOLS.map(tool => (
            <ToolCard
              key={tool.key}
              tool={tool}
              isSelected={selectedTool === tool.key}
              onClick={() => setSelectedTool(prev => prev === tool.key ? null : tool.key)}
            />
          ))}
        </div>

        {/* History summary */}
        {history.length > 0 && !activeTool && (
          <div className="px-4 pb-4">
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Recent Activity</p>
                <button onClick={clearHistory} className="flex items-center gap-1 text-[10px] text-gray-400 hover:text-red-500 transition-colors">
                  <Trash2 className="h-3 w-3" /> Clear
                </button>
              </div>
              {history.slice(0, 5).map(h => {
                const HIcon = ICON_MAP[AI_TOOLS.find(t => t.key === h.tool)?.icon ?? ""] ?? Sparkles
                return (
                  <div key={h.id}
                    onClick={() => setSelectedTool(h.tool)}
                    className="flex items-start gap-2 cursor-pointer hover:bg-white rounded-lg p-2 -mx-2 transition-colors">
                    <div className={`p-1.5 rounded-lg bg-gradient-to-br ${TOOL_COLORS[h.tool]} shrink-0`}>
                      <HIcon className="h-3 w-3 text-white" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-semibold text-gray-700">{h.toolLabel}</p>
                      <p className="text-[10px] text-gray-400 truncate">{h.context}</p>
                      <p className="text-[9px] text-gray-300 mt-0.5">{format(new Date(h.ts), "MMM d, h:mm a")}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── Right: Prompt Panel ─────────────────────────────────────── */}
      {activeTool && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <PromptPanel
            tool={activeTool}
            history={history}
            onResult={handleResult}
            onClose={() => setSelectedTool(null)}
          />
        </div>
      )}

      {/* Empty state if no tool open */}
      {!activeTool && (
        <div className="hidden" />
      )}
    </div>
  )
}
