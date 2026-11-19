"use client"

import React, { useState, useCallback } from "react"
import { Copy, Check } from "lucide-react"
import { cn } from "@/lib/utils"

export function formatTaskId(id?: number | string | null, taskCode?: string | null): string {
  if (taskCode && typeof taskCode === "string" && taskCode.trim()) {
    return taskCode.trim()
  }
  if (!id && id !== 0) {
    return "TASK-000000"
  }
  const strId = String(id).trim()
  if (strId.startsWith("TASK-")) {
    return strId
  }
  // Check if string matches pt-123 or pt_123 or dt-123
  if (/^pt[-_](\d+)$/i.test(strId)) {
    const num = strId.replace(/^pt[-_]/i, "")
    return `TASK-${num.padStart(6, "0")}`
  }
  if (/^dt[-_](\d+)$/i.test(strId)) {
    const num = strId.replace(/^dt[-_]/i, "")
    return `TASK-D${num.padStart(5, "0")}`
  }
  // If purely numeric
  const numeric = parseInt(strId.replace(/\D/g, ""), 10)
  if (!isNaN(numeric) && numeric > 0) {
    return `TASK-${String(numeric).padStart(6, "0")}`
  }
  return `TASK-${strId}`
}

export interface TaskIdBadgeProps {
  id?: number | string | null
  taskCode?: string | null
  className?: string
  showCopyIcon?: boolean
  size?: "xs" | "sm" | "md"
  title?: string
}

export const TaskIdBadge = React.memo(function TaskIdBadge({
  id,
  taskCode,
  className,
  showCopyIcon = true,
  size = "xs",
  title,
}: TaskIdBadgeProps) {
  const [copied, setCopied] = useState(false)
  const formattedId = formatTaskId(id, taskCode)

  const handleCopy = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(formattedId)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
    } catch (err) {
      console.warn("Failed to copy Task ID:", err)
    }
  }, [formattedId])

  const sizeClasses = {
    xs: "text-[10px] px-1.5 py-0.5 gap-1",
    sm: "text-[11px] px-2 py-0.5 gap-1.5",
    md: "text-xs px-2.5 py-1 gap-1.5 font-semibold",
  }[size]

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={title || (copied ? "Copied!" : `Click to copy Task ID: ${formattedId}`)}
      className={cn(
        "inline-flex items-center font-mono font-bold tracking-tight rounded border transition-all cursor-pointer select-none shrink-0 group",
        copied
          ? "bg-emerald-50 text-emerald-700 border-emerald-300 shadow-2xs"
          : "bg-slate-100 hover:bg-slate-200/80 text-slate-700 hover:text-slate-900 border-slate-200/90 hover:border-slate-300 shadow-2xs",
        sizeClasses,
        className
      )}
      aria-label={`Task ID ${formattedId}, click to copy`}
    >
      <span>{formattedId}</span>
      {showCopyIcon && (
        <span className="shrink-0">
          {copied ? (
            <Check className="w-2.5 h-2.5 text-emerald-600 animate-in fade-in" />
          ) : (
            <Copy className="w-2.5 h-2.5 text-slate-400 group-hover:text-slate-600 transition-colors" />
          )}
        </span>
      )}
    </button>
  )
})
