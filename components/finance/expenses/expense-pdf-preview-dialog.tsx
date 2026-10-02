"use client"

import React from "react"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Download, FileText, Loader2, X } from "lucide-react"

interface ExpensePdfPreviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  url: string
  name: string
}

export function ExpensePdfPreviewDialog({
  open,
  onOpenChange,
  url,
  name,
}: ExpensePdfPreviewDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onOpenChange(false)
          if (url) {
            URL.revokeObjectURL(url)
          }
        }
      }}
    >
      <DialogContent className="max-w-6xl w-[96vw] h-[94vh] flex flex-col p-0 gap-0 overflow-hidden rounded-xl shadow-2xl">
        {/* Toolbar */}
        <div className="flex-none flex items-center justify-between gap-3 border-b bg-gradient-to-r from-slate-900 to-slate-800 px-5 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/20 flex-shrink-0">
              <FileText className="h-4 w-4 text-rose-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{name}</p>
              <p className="text-[10px] text-slate-400">PDF · Expense Report</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 h-8 border-slate-600 text-slate-200 hover:bg-slate-700 hover:text-white"
              onClick={() => {
                const a = document.createElement("a")
                a.href = url
                a.download = name
                document.body.appendChild(a)
                a.click()
                a.remove()
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </Button>
            <button
              onClick={() => {
                onOpenChange(false)
                if (url) {
                  URL.revokeObjectURL(url)
                }
              }}
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-700 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* PDF frame */}
        <div className="flex-1 overflow-hidden bg-slate-700">
          {url ? (
            <iframe
              src={url}
              className="w-full h-full border-0"
              title="PDF Preview"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
            </div>
          )}
        </div>

        {/* Status bar */}
        <div className="flex-none flex items-center justify-between border-t bg-slate-800 px-5 py-2">
          <span className="text-[10px] text-slate-400 font-medium">Preview — document ready</span>
          <span className="text-[10px] text-slate-500">
            Generated {new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
