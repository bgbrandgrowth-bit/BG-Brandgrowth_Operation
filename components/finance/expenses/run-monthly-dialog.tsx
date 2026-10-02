"use client"

import React from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CalendarCheck, Loader2 } from "lucide-react"
import { cn, formatCurrency } from "@/lib/utils"
import type { DbTemplate } from "./expense-form-dialog"

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]

interface RunMonthlyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  runMonth: number
  setRunMonth: (m: number) => void
  runYear: number
  setRunYear: (y: number) => void
  templates: DbTemplate[]
  runSelected: Set<number>
  setRunSelected: React.Dispatch<React.SetStateAction<Set<number>>>
  runAmounts: Record<number, string>
  setRunAmounts: React.Dispatch<React.SetStateAction<Record<number, string>>>
  runError: string | null
  runSaving: boolean
  onSubmit: () => Promise<void>
}

export function RunMonthlyDialog({
  open,
  onOpenChange,
  runMonth,
  setRunMonth,
  runYear,
  setRunYear,
  templates,
  runSelected,
  setRunSelected,
  runAmounts,
  setRunAmounts,
  runError,
  runSaving,
  onSubmit,
}: RunMonthlyDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarCheck className="h-5 w-5 text-primary" />
            Record Templates as Monthly Expenses
          </DialogTitle>
          <DialogDescription>
            Choose the month, then check which templates to apply. One expense record will be created per selected template.
          </DialogDescription>
        </DialogHeader>

        {/* Month / year picker */}
        <div className="grid grid-cols-2 gap-4 py-2">
          <div className="grid gap-2">
            <Label>Month</Label>
            <Select value={String(runMonth)} onValueChange={(v) => setRunMonth(Number(v))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MONTHS.map((m, i) => (
                  <SelectItem key={i + 1} value={String(i + 1)}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Year</Label>
            <Input
              type="number"
              min="2020"
              max="2099"
              value={runYear}
              onChange={(e) => setRunYear(Number(e.target.value))}
            />
          </div>
        </div>

        {/* Template table */}
        <div className="rounded-md border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-b">
                <th className="w-10 p-3"></th>
                <th className="text-left p-3 font-medium">Template</th>
                <th className="text-left p-3 font-medium">Category</th>
                <th className="text-right p-3 font-medium w-40">Amount (USD)</th>
              </tr>
            </thead>
            <tbody>
              {templates.filter((t) => t.is_active).length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-6 text-center text-muted-foreground">
                    No active templates. Add templates first.
                  </td>
                </tr>
              ) : (
                templates
                  .filter((t) => t.is_active)
                  .map((tpl) => (
                    <tr
                      key={tpl.id}
                      className={cn(
                        "border-b last:border-0 transition-colors",
                        runSelected.has(tpl.id) ? "bg-primary/5" : "hover:bg-muted/30"
                      )}
                    >
                      <td className="p-3">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary"
                          checked={runSelected.has(tpl.id)}
                          onChange={() =>
                            setRunSelected((prev) => {
                              const next = new Set(prev)
                              next.has(tpl.id) ? next.delete(tpl.id) : next.add(tpl.id)
                              return next
                            })
                          }
                        />
                      </td>
                      <td className="p-3">
                        <p className="font-medium">{tpl.label}</p>
                        <p className="text-xs text-muted-foreground">{tpl.title}</p>
                      </td>
                      <td className="p-3 text-xs text-muted-foreground">
                        {tpl.category?.name ?? "—"}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-1 justify-end">
                          <span className="text-muted-foreground text-xs">$</span>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            className="w-32 h-8 text-right text-sm"
                            value={runAmounts[tpl.id] ?? ""}
                            onChange={(e) =>
                              setRunAmounts((prev) => ({ ...prev, [tpl.id]: e.target.value }))
                            }
                            onClick={() =>
                              !runSelected.has(tpl.id) &&
                              setRunSelected((prev) => {
                                const n = new Set(prev)
                                n.add(tpl.id)
                                return n
                              })
                            }
                          />
                        </div>
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>

        {/* Total */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            className="text-xs text-muted-foreground underline hover:text-foreground"
            onClick={() => {
              const all = new Set(templates.filter((t) => t.is_active).map((t) => t.id))
              setRunSelected(runSelected.size === all.size ? new Set() : all)
            }}
          >
            {runSelected.size === templates.filter((t) => t.is_active).length ? "Deselect all" : "Select all"}
          </button>
          <p className="text-sm font-semibold">
            Total:{" "}
            <span className="text-primary">
              {formatCurrency(
                templates
                  .filter((t) => runSelected.has(t.id))
                  .reduce((sum, t) => sum + (Number(runAmounts[t.id]) || 0), 0)
              )}
            </span>
          </p>
        </div>

        {runError && <p className="text-sm text-destructive">{runError}</p>}

        <DialogFooter className="pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={runSaving || runSelected.size === 0}>
            {runSaving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
            ✓ Create {runSelected.size > 0 ? `${runSelected.size} ` : ""}Expense
            {runSelected.size !== 1 ? "s" : ""} for {MONTHS[runMonth - 1]} {runYear}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
