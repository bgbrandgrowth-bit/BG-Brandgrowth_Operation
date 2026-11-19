"use client"

import React, { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { AlertTriangle, Clock, Calendar, AlertCircle, CheckCircle2 } from "lucide-react"
import { parseLocalDate, getOverdueDays, formatDate } from "@/components/work/my-work/utils"

export interface CompleteOverdueDeliverableModalProps {
  open: boolean
  deliverable: {
    id: number
    name: string
    due_date?: string | null
    original_due_date?: string | null
    [key: string]: any
  } | null
  onClose: () => void
  onConfirm: (reason: string) => Promise<void> | void
}

export function CompleteOverdueDeliverableModal({
  open,
  deliverable,
  onClose,
  onConfirm,
}: CompleteOverdueDeliverableModalProps) {
  const [reason, setReason] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (open) {
      setReason("")
      setSubmitting(false)
      setTouched(false)
    }
  }, [open, deliverable?.id])

  if (!deliverable) return null

  const dueDateStr = deliverable.original_due_date || deliverable.due_date
  const overdueDays = getOverdueDays(dueDateStr)
  const trimmed = reason.trim()
  const isValid = trimmed.length >= 10
  const showError = touched && !isValid

  const handleConfirm = async () => {
    if (!isValid || submitting) return
    setSubmitting(true)
    try {
      await onConfirm(trimmed)
      onClose()
    } catch {
      // Keep modal open on error so user can re-try
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={val => { if (!val && !submitting) onClose() }}>
      <DialogContent className="max-w-md bg-white border border-slate-200 shadow-2xl rounded-xl p-0 overflow-hidden">
        {/* Header with warning accent */}
        <div className="bg-gradient-to-r from-amber-500/10 via-amber-50 to-orange-50/20 border-b border-amber-200/60 p-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-amber-100 border border-amber-300 flex items-center justify-center shrink-0 text-amber-600">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                Overdue Deliverable Completion
              </DialogTitle>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                This deliverable is past its due date. Please provide a mandatory reason before marking it as completed.
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Deliverable Metadata Card */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3.5 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <span className="font-semibold text-slate-800 line-clamp-2">
                #{deliverable.id} — {deliverable.name}
              </span>
              <span className="inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full text-[11px] bg-red-100 text-red-700 border border-red-200 shrink-0">
                <Clock className="w-3 h-3" />
                {overdueDays} day{overdueDays === 1 ? "" : "s"} overdue
              </span>
            </div>

            <div className="flex items-center gap-4 text-slate-500 pt-1 border-t border-slate-200/60">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>Original Deadline:</span>
                <span className="font-medium text-slate-700">{formatDate(dueDateStr)}</span>
              </div>
            </div>
          </div>

          {/* Mandatory Overdue Reason Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="overdue-reason" className="font-semibold text-slate-700 flex items-center gap-1">
                Reason for Overdue <span className="text-red-500">*</span>
              </label>
              <span className={`text-[11px] ${trimmed.length < 10 ? "text-slate-400 font-mono" : "text-emerald-600 font-semibold"}`}>
                {trimmed.length}/10 min characters
              </span>
            </div>

            <textarea
              id="overdue-reason"
              value={reason}
              onChange={e => {
                setReason(e.target.value)
                if (!touched) setTouched(true)
              }}
              onBlur={() => setTouched(true)}
              placeholder="Explain the cause of delay (e.g., client delayed feedback, technical scope adjustment, resource constraint)..."
              rows={4}
              disabled={submitting}
              className={`w-full text-xs rounded-lg border p-3 focus:outline-none focus:ring-2 resize-none transition-all ${
                showError
                  ? "border-red-300 bg-red-50/20 focus:ring-red-200"
                  : "border-slate-300 bg-white focus:border-slate-400 focus:ring-slate-100"
              }`}
              autoFocus
            />

            {showError && (
              <p className="text-[11px] text-red-600 flex items-center gap-1 mt-1 font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                Please provide a meaningful explanation of at least 10 characters.
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={submitting}
            className="h-8 text-xs font-medium cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleConfirm}
            disabled={!isValid || submitting}
            className="h-8 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {submitting ? "Completing..." : "Complete Deliverable"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
export default CompleteOverdueDeliverableModal
