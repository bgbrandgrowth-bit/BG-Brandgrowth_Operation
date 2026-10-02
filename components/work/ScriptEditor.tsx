"use client"

import React from "react"
import { createPortal } from "react-dom"
import {
  FileText, Download, X, Bold, Highlighter, Type, RemoveFormatting, Loader2,
} from "lucide-react"

// ─── Props ────────────────────────────────────────────────────────────────────
export interface ScriptEditorProps {
  open: boolean
  onClose: () => void

  /** Metadata shown in the header */
  deliverableName: string
  clientName?: string | null
  contractTitle?: string | null
  category?: string | null
  /** Shown as "Author:" in metadata row. Defaults to "Staff" */
  authorName?: string | null
  /** ISO date string shown as "Updated:" — falls back to today */
  updatedAt?: string | null

  /** HTML or plain text to pre-fill the editor */
  initialContent?: string
  /** When true: hide toolbar, show <pre> read-only view, hide save button */
  readonly?: boolean

  /** Show the "📤 Visible in Client Portal" badge in the title bar */
  showVisibleBadge?: boolean

  /** Whether a save is in progress */
  saving?: boolean
  /** Label for the primary save button */
  saveLabel?: string
  /** Called with current HTML content when user clicks save */
  onSave?: (htmlContent: string) => void | Promise<void>
}

// ─── Component ────────────────────────────────────────────────────────────────
export function ScriptEditor({
  open,
  onClose,
  deliverableName,
  clientName,
  contractTitle,
  category,
  authorName = "Staff",
  updatedAt,
  initialContent = "",
  readonly = false,
  showVisibleBadge = false,
  saving = false,
  saveLabel = "Save Changes",
  onSave,
}: ScriptEditorProps) {
  const editorRef = React.useRef<HTMLDivElement>(null)
  const [text, setText] = React.useState(initialContent)

  // Sync inner HTML whenever the modal opens or initialContent changes
  React.useEffect(() => {
    if (open) {
      // Always sync text state — editorRef.current is null in readonly mode
      setText(initialContent)
      if (editorRef.current) {
        editorRef.current.innerHTML = initialContent
        if (!readonly) editorRef.current.focus()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialContent])

  if (!open) return null

  const safeFilename = `${(deliverableName || "script").replace(/[^a-zA-Z0-9\s-]/g, "").trim()}-Script.txt`
  const plainText = text
    .replace(/<div[^>]*>/gi, "\n")   // opening <div> → newline (preserves line breaks)
    .replace(/<\/div>/gi, "")        // closing </div> → removed (newline already added above)
    .replace(/<p[^>]*>/gi, "\n")     // opening <p> → newline
    .replace(/<\/p>/gi, "")          // closing </p> → removed
    .replace(/<br\s*\/?>/gi, "\n")   // <br> → newline
    .replace(/<[^>]+>/g, "")         // strip all remaining tags
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n")      // collapse 3+ blank lines to 2
    .trim()
  const charCount = plainText.length
  const wordCount = plainText.trim() ? plainText.trim().split(/\s+/).length : 0

  const handleDownload = () => {
    const blob = new Blob([plainText], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = safeFilename
    a.click()
    URL.revokeObjectURL(url)
  }

  const content = (
    <div
      className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      style={{ zIndex: 2147483647, pointerEvents: 'auto' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="flex flex-col w-[92vw] max-w-4xl h-[88vh] rounded-xl overflow-hidden shadow-2xl border border-slate-700">

        {/* ── Title bar ── */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#1e2431] select-none shrink-0">
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-sm font-semibold text-white">Edit Script</span>
            <span className="text-xs text-slate-400 truncate max-w-[260px]">→ {deliverableName}</span>
          </div>
          <div className="flex items-center gap-2">
            {showVisibleBadge && (
              <span
                className="text-[10px] text-emerald-400 flex items-center gap-1"
                title="Visible in Client Portal: Request Inbox (Script) and Delivery Detail (Notes & Scripts)"
              >
                📤 Visible in Client Portal
              </span>
            )}
            <button
              onClick={handleDownload}
              className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white text-xs transition-colors"
              title="Download as .txt"
            >
              <Download className="w-3.5 h-3.5" /> .txt
            </button>
            <button
              onClick={onClose}
              className="h-7 w-7 inline-flex items-center justify-center rounded bg-slate-700 hover:bg-red-600 text-white transition-colors"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ── File tab ── */}
        <div className="flex items-center bg-[#252b3b] border-b border-slate-700 px-3 pt-2 shrink-0">
          <div className="px-4 py-1.5 bg-[#1e2431] border border-b-0 border-slate-600 rounded-t text-xs text-white font-medium flex items-center gap-1.5">
            <FileText className="w-3 h-3 text-sky-400" />
            {safeFilename}
            <span className="ml-1 text-slate-500 text-[10px]">{charCount} chars</span>
          </div>
        </div>

        {/* ── Metadata row ── */}
        <div className="shrink-0 bg-[#141922] border-b border-slate-700 px-4 py-2.5 font-mono text-[11px] leading-relaxed select-none">
          <div className="flex flex-wrap gap-x-6 gap-y-0.5">
            <span>
              <span className="text-slate-500">Deliverable:</span>{" "}
              <span className="text-emerald-400 font-semibold">{deliverableName}</span>
            </span>
            {clientName && (
              <span>
                <span className="text-slate-500">Client:</span>{" "}
                <span className="text-sky-400">{clientName}</span>
              </span>
            )}
            {contractTitle && (
              <span>
                <span className="text-slate-500">Contract:</span>{" "}
                <span className="text-slate-300">{contractTitle}</span>
              </span>
            )}
            {category && (
              <span>
                <span className="text-slate-500">Category:</span>{" "}
                <span className="text-slate-300">{category}</span>
              </span>
            )}
            {updatedAt ? (
              <span>
                <span className="text-slate-500">Updated:</span>{" "}
                <span className="text-slate-300">{updatedAt.slice(0, 10)}</span>
              </span>
            ) : (
              <span>
                <span className="text-slate-500">Date:</span>{" "}
                <span className="text-slate-300">{new Date().toISOString().slice(0, 10)}</span>
              </span>
            )}
            {authorName && (
              <span>
                <span className="text-slate-500">Author:</span>{" "}
                <span className="text-amber-400 font-semibold">{authorName}</span>
              </span>
            )}
          </div>
        </div>

        {/* ── Formatting toolbar — hidden in readonly ── */}
        {!readonly && (
          <div className="shrink-0 flex items-center gap-1 px-3 py-1.5 bg-[#1a2030] border-b border-slate-700 flex-wrap">
            <button
              onMouseDown={e => { e.preventDefault(); document.execCommand("bold") }}
              className="h-7 w-7 inline-flex items-center justify-center rounded hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
              title="Bold (Ctrl+B)"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>

            <div className="w-px h-5 bg-slate-700 mx-0.5" />

            <span className="text-[10px] text-slate-500 mr-0.5 flex items-center gap-1">
              <Highlighter className="w-3 h-3" />
            </span>
            {[
              { color: "#fde047", label: "Yellow highlight" },
              { color: "#86efac", label: "Green highlight" },
              { color: "#93c5fd", label: "Blue highlight" },
              { color: "#fca5a5", label: "Red highlight" },
            ].map(({ color, label }) => (
              <button
                key={color}
                onMouseDown={e => { e.preventDefault(); document.execCommand("hiliteColor", false, color) }}
                className="h-5 w-5 rounded border border-slate-600 hover:scale-110 transition-transform shrink-0"
                style={{ backgroundColor: color }}
                title={label}
              />
            ))}

            <div className="w-px h-5 bg-slate-700 mx-0.5" />

            <span className="text-[10px] text-slate-500 mr-0.5 flex items-center gap-1">
              <Type className="w-3 h-3" />
            </span>
            {[
              { color: "#f8fafc", label: "White" },
              { color: "#fbbf24", label: "Amber" },
              { color: "#34d399", label: "Green" },
              { color: "#60a5fa", label: "Blue" },
              { color: "#f87171", label: "Red" },
            ].map(({ color, label }) => (
              <button
                key={color}
                onMouseDown={e => { e.preventDefault(); document.execCommand("foreColor", false, color) }}
                className="h-5 w-5 rounded-full border border-slate-600 hover:scale-110 transition-transform shrink-0"
                style={{ backgroundColor: color }}
                title={`Text color: ${label}`}
              />
            ))}

            <div className="w-px h-5 bg-slate-700 mx-0.5" />

            <span className="text-[10px] text-slate-500 mr-0.5">Size</span>
            {[
              { size: "2", px: 10, label: "Small" },
              { size: "3", px: 12, label: "Normal" },
              { size: "5", px: 18, label: "Large" },
              { size: "6", px: 22, label: "X-Large" },
            ].map(({ size, px, label }) => (
              <button
                key={size}
                onMouseDown={e => { e.preventDefault(); document.execCommand("fontSize", false, size) }}
                className="h-6 px-1.5 rounded text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
                style={{ fontSize: px }}
                title={label}
              >A</button>
            ))}

            <div className="w-px h-5 bg-slate-700 mx-0.5" />

            <button
              onMouseDown={e => { e.preventDefault(); document.execCommand("removeFormat") }}
              className="h-7 px-2 inline-flex items-center gap-1 rounded hover:bg-slate-700 text-slate-400 hover:text-white transition-colors text-[10px]"
              title="Clear formatting"
            >
              <RemoveFormatting className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
        )}

        {/* ── Content area ── */}
        <div className="flex-1 bg-[#1e2431] min-h-0 overflow-y-auto">
          {readonly ? (
            <pre className="min-h-full text-[13px] text-slate-300 font-mono leading-[1.6rem] px-4 pt-3 pb-8 whitespace-pre-wrap break-words">
              {plainText || "No script available."}
            </pre>
          ) : (
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onInput={() => { if (editorRef.current) setText(editorRef.current.innerHTML) }}
              onKeyDown={e => {
                if (e.key === "Tab") {
                  e.preventDefault()
                  document.execCommand("insertText", false, "    ")
                }
              }}
              data-placeholder="// Write your script, notes, or instructions here..."
              spellCheck={false}
              className="min-h-full text-[13px] text-slate-100 font-mono leading-[1.6rem] focus:outline-none px-4 pt-3 pb-8 empty:before:content-[attr(data-placeholder)] empty:before:text-slate-600 empty:before:pointer-events-none"
            />
          )}
        </div>

        {/* ── Status bar + action buttons ── */}
        <div className="flex items-center justify-between px-4 py-2 bg-[#1a2030] border-t border-slate-700 shrink-0">
          <div className="flex items-center gap-4 text-[11px] text-slate-500 font-mono">
            <span>Characters: {charCount}</span>
            <span>Words: {wordCount}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="h-8 px-4 rounded border border-slate-600 text-xs text-slate-300 hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            {!readonly && onSave && (
              <button
                onClick={() => void onSave(plainText)}
                disabled={saving || plainText.trim().length === 0}
                className="h-8 px-5 rounded bg-sky-600 hover:bg-sky-500 disabled:bg-slate-700 disabled:text-slate-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {saveLabel}
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  )

  if (typeof document === "undefined") return null

  return createPortal(content, document.body)
}
