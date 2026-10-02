"use client"

import React from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Loader2 } from "lucide-react"

interface ExpenseRejectDialogProps {
  rejectId: number | null
  onClose: () => void
  rejectNotes: string
  onRejectNotesChange: (notes: string) => void
  rejecting: boolean
  onSubmit: () => Promise<void>
}

export function ExpenseRejectDialog({
  rejectId,
  onClose,
  rejectNotes,
  onRejectNotesChange,
  rejecting,
  onSubmit,
}: ExpenseRejectDialogProps) {
  return (
    <Dialog open={rejectId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Reject Expense</DialogTitle>
          <DialogDescription>Optionally provide a reason for rejection.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2 py-2">
          <Label>Rejection Notes (optional)</Label>
          <Textarea
            value={rejectNotes}
            onChange={(e) => onRejectNotesChange(e.target.value)}
            rows={3}
            placeholder="Reason for rejection…"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={rejecting} onClick={onSubmit}>
            {rejecting && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
            Reject
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
