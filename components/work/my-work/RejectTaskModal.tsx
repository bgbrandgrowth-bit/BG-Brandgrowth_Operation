"use client"

import React from "react"
import { XCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"

interface RejectTaskModalProps {
  taskId: number | null
  taskTitle: string
  rejectReason: string
  rejectLoading: boolean
  onReasonChange: (val: string) => void
  onClose: () => void
  onConfirm: () => void
}

export function RejectTaskModal({
  taskId,
  taskTitle,
  rejectReason,
  rejectLoading,
  onReasonChange,
  onClose,
  onConfirm,
}: RejectTaskModalProps) {
  if (taskId == null) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-red-50 text-red-600 rounded-lg shrink-0">
              <XCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Reject Task</h3>
              <p className="text-xs text-slate-500 line-clamp-1">{taskTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 text-sm font-bold px-2 py-1 rounded cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-700">
            Reason for Rejection <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={3}
            value={rejectReason}
            onChange={e => onReasonChange(e.target.value)}
            placeholder="Please explain why you are rejecting this task (e.g. Overloaded schedule, incorrect requirements, not in scope)..."
            className="w-full rounded-xl border border-slate-300 p-3 text-xs focus:outline-hidden focus:ring-2 focus:ring-red-200 text-slate-800 resize-none bg-slate-50 focus:bg-white"
            autoFocus
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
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
            className="h-8 text-xs bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            disabled={!rejectReason.trim() || rejectLoading}
            onClick={onConfirm}
          >
            {rejectLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <XCircle className="w-3.5 h-3.5" />
            )}
            <span>Confirm Rejection</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
