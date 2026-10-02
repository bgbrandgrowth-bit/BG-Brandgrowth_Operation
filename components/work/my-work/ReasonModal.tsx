"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface ReasonModalProps {
  open: boolean
  targetStatus: "failed" | "obs" | null
  reasonText: string
  onReasonChange: (val: string) => void
  onClose: () => void
  onConfirm: () => void
}

export function ReasonModal({
  open,
  targetStatus,
  reasonText,
  onReasonChange,
  onClose,
  onConfirm,
}: ReasonModalProps) {
  if (!open || !targetStatus) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Provide Reason for {targetStatus === "failed" ? "Failure" : "OBS"}
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Please explain why this task is {targetStatus === "failed" ? "being marked as Failed" : "blocked/stuck (OBS)"}.
          </p>
        </div>
        <textarea
          value={reasonText}
          onChange={e => onReasonChange(e.target.value)}
          placeholder="Enter the reason..."
          rows={3}
          className="w-full text-xs rounded-lg border border-slate-300 bg-slate-50 p-2.5 focus:bg-white focus:border-slate-400 focus:outline-none resize-none"
          autoFocus
        />
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs cursor-pointer"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            className={cn(
              "h-8 text-xs text-white font-medium cursor-pointer",
              targetStatus === "failed" ? "bg-red-600 hover:bg-red-700" : "bg-purple-600 hover:bg-purple-700"
            )}
            disabled={!reasonText.trim()}
            onClick={onConfirm}
          >
            Confirm
          </Button>
        </div>
      </div>
    </div>
  )
}
