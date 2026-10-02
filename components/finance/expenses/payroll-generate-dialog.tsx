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
import { Loader2, Users } from "lucide-react"
import { cn, formatCurrency } from "@/lib/utils"
import type { ExpenseCategory } from "@/lib/finance-api"

interface PayrollGenerateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  payrollDate: string
  setPayrollDate: (d: string) => void
  payrollCatId: number | string
  setPayrollCatId: (id: number) => void
  categories: ExpenseCategory[]
  payrollError: string | null
  staffLoading: boolean
  staffList: any[]
  staffSelected: Set<number>
  setStaffSelected: React.Dispatch<React.SetStateAction<Set<number>>>
  staffAmounts: Record<number, string>
  setStaffAmounts: React.Dispatch<React.SetStateAction<Record<number, string>>>
  staffRemarks: Record<number, string>
  setStaffRemarks: React.Dispatch<React.SetStateAction<Record<number, string>>>
  toggleStaff: (id: number) => void
  payrollSaving: boolean
  onSubmit: () => Promise<void>
}

export function PayrollGenerateDialog({
  open,
  onOpenChange,
  payrollDate,
  setPayrollDate,
  payrollCatId,
  setPayrollCatId,
  categories,
  payrollError,
  staffLoading,
  staffList,
  staffSelected,
  setStaffSelected,
  staffAmounts,
  setStaffAmounts,
  staffRemarks,
  setStaffRemarks,
  toggleStaff,
  payrollSaving,
  onSubmit,
}: PayrollGenerateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Run Staff Payroll
          </DialogTitle>
          <DialogDescription>
            Select staff members and confirm their salary amount. One expense record will be created per person.
          </DialogDescription>
        </DialogHeader>

        {/* Controls row */}
        <div className="grid grid-cols-2 gap-4 py-2">
          <div className="grid gap-2">
            <Label>Expense Date *</Label>
            <Input type="date" value={payrollDate} onChange={(e) => setPayrollDate(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label>Salary Category *</Label>
            <Select value={String(payrollCatId)} onValueChange={(v) => setPayrollCatId(Number(v))}>
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {payrollError && <p className="text-sm text-destructive">{payrollError}</p>}

        {/* Staff table */}
        {staffLoading ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            {/* Select all */}
            <div className="flex items-center justify-between text-xs text-muted-foreground px-1 pb-1">
              <span>
                {staffSelected.size} of {staffList.length} selected
              </span>
              <button
                type="button"
                className="underline hover:text-foreground"
                onClick={() => {
                  if (staffSelected.size === staffList.length) setStaffSelected(new Set())
                  else setStaffSelected(new Set(staffList.map((u: any) => u.id)))
                }}
              >
                {staffSelected.size === staffList.length ? "Deselect all" : "Select all"}
              </button>
            </div>

            {/* Grouped by department, sorted by role */}
            {staffList.length === 0 ? (
              <div className="rounded-md border p-6 text-center text-sm text-muted-foreground">
                No active staff found
              </div>
            ) : (
              <div className="space-y-3">
                {(() => {
                  const deptMap = new Map<string, any[]>()
                  staffList.forEach((u: any) => {
                    const dept = (u.department ?? u.department_name ?? "No Department").trim() || "No Department"
                    if (!deptMap.has(dept)) deptMap.set(dept, [])
                    deptMap.get(dept)!.push(u)
                  })
                  return Array.from(deptMap.entries())
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([dept, members]) => {
                      const sorted = [...members].sort((a, b) => {
                        const ra = (a.position ?? a.position_name ?? "").toLowerCase()
                        const rb = (b.position ?? b.position_name ?? "").toLowerCase()
                        return ra.localeCompare(rb)
                      })
                      const allSel = sorted.every((u) => staffSelected.has(u.id))
                      const deptTotal = sorted
                        .filter((u) => staffSelected.has(u.id))
                        .reduce((s, u) => s + (Number(staffAmounts[u.id]) || 0), 0)

                      return (
                        <div key={dept} className="rounded-md border overflow-hidden">
                          {/* Department header */}
                          <div className="flex items-center justify-between gap-3 border-b bg-muted/40 px-4 py-2.5">
                            <div className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                className="h-4 w-4 accent-primary"
                                checked={allSel}
                                onChange={() => {
                                  const ids = sorted.map((u) => u.id)
                                  setStaffSelected((prev) => {
                                    const next = new Set(prev)
                                    if (allSel) ids.forEach((id) => next.delete(id))
                                    else ids.forEach((id) => next.add(id))
                                    return next
                                  })
                                }}
                              />
                              <span className="text-sm font-semibold">{dept}</span>
                              <span className="text-xs text-muted-foreground">({sorted.length})</span>
                            </div>
                            {deptTotal > 0 && (
                              <span className="text-xs font-semibold tabular-nums text-primary">
                                {formatCurrency(deptTotal)}
                              </span>
                            )}
                          </div>
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b bg-muted/10">
                                <th className="w-10 p-2.5"></th>
                                <th className="p-2.5 text-left text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                  Name
                                </th>
                                <th className="p-2.5 text-left text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                  Position
                                </th>
                                <th className="p-2.5 text-left text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                  Remark
                                </th>
                                <th className="w-36 p-2.5 text-right text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                  Amount (USD)
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {sorted.map((u: any) => (
                                <tr
                                  key={u.id}
                                  className={cn(
                                    "border-b last:border-0 transition-colors",
                                    staffSelected.has(u.id) ? "bg-primary/5" : "hover:bg-muted/30"
                                  )}
                                >
                                  <td className="p-2.5">
                                    <input
                                      type="checkbox"
                                      className="h-4 w-4 accent-primary"
                                      checked={staffSelected.has(u.id)}
                                      onChange={() => toggleStaff(u.id)}
                                    />
                                  </td>
                                  <td className="p-2.5 font-medium">{u.name}</td>
                                  <td className="p-2.5 text-xs text-muted-foreground">
                                    {u.position ?? u.position_name ?? "—"}
                                  </td>
                                  <td className="p-2.5">
                                    <Input
                                      type="text"
                                      className="h-7 text-xs w-32"
                                      placeholder="Optional…"
                                      value={staffRemarks[u.id] ?? ""}
                                      onChange={(e) =>
                                        setStaffRemarks((prev) => ({ ...prev, [u.id]: e.target.value }))
                                      }
                                    />
                                  </td>
                                  <td className="p-2.5">
                                    <div className="flex items-center gap-1 justify-end">
                                      <span className="text-muted-foreground text-xs">$</span>
                                      <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        className="w-28 h-7 text-right text-sm"
                                        value={staffAmounts[u.id] ?? ""}
                                        onChange={(e) =>
                                          setStaffAmounts((prev) => ({ ...prev, [u.id]: e.target.value }))
                                        }
                                        onClick={() => !staffSelected.has(u.id) && toggleStaff(u.id)}
                                      />
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )
                    })
                })()}
              </div>
            )}

            {/* Total */}
            <div className="flex justify-end pt-1">
              <p className="text-sm font-semibold">
                Total Payroll:{" "}
                <span className="text-primary">
                  {formatCurrency(
                    staffList
                      .filter((u) => staffSelected.has(u.id))
                      .reduce((sum, u) => sum + (Number(staffAmounts[u.id]) || 0), 0)
                  )}
                </span>
              </p>
            </div>
          </>
        )}

        <DialogFooter className="pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={payrollSaving || staffLoading}>
            {payrollSaving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
            Create {staffSelected.size > 0 ? `${staffSelected.size} ` : ""}Salary Expense
            {staffSelected.size !== 1 ? "s" : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
