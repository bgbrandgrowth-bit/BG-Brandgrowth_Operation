"use client"

import React, { useState, useCallback } from "react"
import { Copy, Check } from "lucide-react"
import { cn } from "@/lib/utils"

export function formatDeliverableId(id?: number | string | null): string {
  if (id === null || id === undefined || id === "") {
    return "#---"
  }
  const strId = String(id).trim()
  if (strId.startsWith("#")) {
    return strId
  }
  return `#${strId}`
}

export interface DeliverableIdBadgeProps {
  id?: number | string | null
  className?: string
  showCopyIcon?: boolean
  size?: "xs" | "sm" | "md"
  title?: string
}

export const DeliverableIdBadge = React.memo(function DeliverableIdBadge({
  id,
  className,
  showCopyIcon = false,
  size = "xs",
  title,
}: DeliverableIdBadgeProps) {
  const [copied, setCopied] = useState(false)
  const formattedId = formatDeliverableId(id)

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
      console.warn("Failed to copy Deliverable ID:", err)
    }
  }, [formattedId])

  const sizeClasses = {
    xs: "text-[10px] px-1.5 py-0.5 gap-1 font-mono font-bold leading-none",
    sm: "text-[11px] px-2 py-0.5 gap-1.5 font-mono font-bold",
    md: "text-xs px-2.5 py-1 gap-1.5 font-mono font-bold",
  }[size]

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={title || (copied ? "Copied!" : `Click to copy Deliverable ID: ${formattedId}`)}
      className={cn(
        "inline-flex items-center tracking-tight rounded border transition-all cursor-pointer select-none shrink-0 group",
        copied
          ? "bg-emerald-50 text-emerald-700 border-emerald-300 shadow-2xs"
          : "bg-slate-100 hover:bg-slate-200/80 text-slate-700 hover:text-slate-900 border-slate-200/90 hover:border-slate-300 shadow-2xs",
        sizeClasses,
        className
      )}
      aria-label={`Deliverable ID ${formattedId}, click to copy`}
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
