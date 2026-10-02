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
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import type { ExpenseCategory } from "@/lib/finance-api"

export interface DbTemplate {
  id: number
  label: string
  title: string
  description: string | null
  amount: string | null
  expense_category_id: number | null
  payment_method: string | null
  template_group: string | null
  sort_order: number
  is_active: boolean
  category?: { id: number; name: string } | null
}

interface ExpenseFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isEdit: boolean
  form: {
    title: string
    description?: string | null
    amount: string | number
    expense_category_id: number | string | null
    expense_date: string | null
    vendor_name?: string | null
    payment_method?: string | null
    paid_status: string
  }
  setField: (k: string, v: any) => void
  formErrors: Record<string, string>
  templates: DbTemplate[]
  tplLoading: boolean
  usedTemplate: number | null
  applyTemplate: (tpl: DbTemplate) => void
  categories: ExpenseCategory[]
  saving: boolean
  onSubmit: (e: React.FormEvent) => void
  onManageTemplates: () => void
  paymentMethods: string[]
}

export function ExpenseFormDialog({
  open,
  onOpenChange,
  isEdit,
  form,
  setField,
  formErrors,
  templates,
  tplLoading,
  usedTemplate,
  applyTemplate,
  categories,
  saving,
  onSubmit,
  onManageTemplates,
  paymentMethods,
}: ExpenseFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Expense Record" : "Add Expense Record"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update the expense record details." : "Fill in the details for the new expense."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit}>
          <div className="grid gap-4 py-2">
            {formErrors.general && <p className="text-sm text-destructive">{formErrors.general}</p>}

            {/* Template Picker */}
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">
                  {isEdit ? "Apply template to overwrite fields" : "Quick templates — click to pre-fill"}
                </Label>
                <button
                  type="button"
                  className="text-xs text-primary underline"
                  onClick={onManageTemplates}
                >
                  Manage
                </button>
              </div>
              {tplLoading ? (
                <div className="flex gap-1.5">
                  <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">Loading…</span>
                </div>
              ) : templates.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No templates yet.{" "}
                  <button type="button" className="underline text-primary" onClick={onManageTemplates}>
                    Create one
                  </button>
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {templates
                    .filter((t) => t.is_active)
                    .map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyTemplate(tpl)}
                        className={cn(
                          "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border transition-colors",
                          usedTemplate === tpl.id
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted/60 hover:bg-muted border-border text-foreground"
                        )}
                      >
                        {tpl.label}
                        {tpl.amount ? <span className="opacity-60">${Number(tpl.amount).toFixed(0)}</span> : ""}
                      </button>
                    ))}
                </div>
              )}
            </div>

            <div className="grid gap-2">
              <Label>Title *</Label>
              <Input value={form.title} onChange={(e) => setField("title", e.target.value)} required />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label>Category *</Label>
                <Select
                  value={String(form.expense_category_id ?? "")}
                  onValueChange={(v) => setField("expense_category_id", Number(v))}
                >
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
              <div className="grid gap-2">
                <Label>Amount (USD) *</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) => setField("amount", e.target.value)}
                  required
                />
                {formErrors.amount && <p className="text-xs text-destructive">{formErrors.amount}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label>Expense Date *</Label>
                <Input
                  type="date"
                  value={form.expense_date ?? ""}
                  onChange={(e) => setField("expense_date", e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label>Vendor</Label>
                <Input value={form.vendor_name ?? ""} onChange={(e) => setField("vendor_name", e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label>Payment Method</Label>
                <Select
                  value={form.payment_method ?? "none"}
                  onValueChange={(v) => setField("payment_method", v === "none" ? "" : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="— none —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— none —</SelectItem>
                    {paymentMethods.map((m) => (
                      <SelectItem key={m} value={m} className="capitalize">
                        {m.replace(/_/g, " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Paid Status</Label>
                <Select value={form.paid_status} onValueChange={(v) => setField("paid_status", v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["unpaid", "paid", "partial"].map((s) => (
                      <SelectItem key={s} value={s} className="capitalize">
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Description</Label>
              <Textarea
                value={form.description ?? ""}
                onChange={(e) => setField("description", e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              {isEdit ? "Save Changes" : "Create Expense"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
