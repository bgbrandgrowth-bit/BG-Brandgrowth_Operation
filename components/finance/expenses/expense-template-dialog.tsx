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
import { Loader2, Settings2 } from "lucide-react"
import type { ExpenseCategory } from "@/lib/finance-api"

interface ExpenseTemplateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tplEditId: number | null
  tplForm: {
    label?: string
    title?: string
    amount?: string | number | null
    expense_category_id?: string | number | null
    template_group?: string | null
    payment_method?: string | null
    description?: string | null
    is_active?: boolean
  }
  setTplForm: React.Dispatch<React.SetStateAction<any>>
  categories: ExpenseCategory[]
  tplSaving: boolean
  tplError: string | null
  onSave: () => Promise<void>
}

export function ExpenseTemplateDialog({
  open,
  onOpenChange,
  tplEditId,
  tplForm,
  setTplForm,
  categories,
  tplSaving,
  tplError,
  onSave,
}: ExpenseTemplateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-primary" />
            {tplEditId ? "Edit Template" : "New Template"}
          </DialogTitle>
          <DialogDescription>
            {tplEditId ? "Update this recurring expense template." : "Create a recurring expense template with preset defaults."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>Button Label *</Label>
              <Input
                placeholder="e.g. Canva / Capcut"
                value={tplForm.label ?? ""}
                onChange={(e) => setTplForm((prev: any) => ({ ...prev, label: e.target.value }))}
              />
            </div>
            <div className="grid gap-2">
              <Label>
                Default Amount <span className="text-xs text-muted-foreground">(USD, optional)</span>
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                <Input
                  className="pl-7"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={tplForm.amount ?? ""}
                  onChange={(e) => setTplForm((prev: any) => ({ ...prev, amount: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <div className="grid gap-2">
            <Label>Expense Title *</Label>
            <Input
              placeholder="e.g. Canva & Capcut License"
              value={tplForm.title ?? ""}
              onChange={(e) => setTplForm((prev: any) => ({ ...prev, title: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>Category</Label>
              <Select
                value={tplForm.expense_category_id ? String(tplForm.expense_category_id) : "none"}
                onValueChange={(v) =>
                  setTplForm((prev: any) => ({ ...prev, expense_category_id: v === "none" ? "" : v }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="— none —" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— none —</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>
                Template Group <span className="text-xs text-muted-foreground">(optional)</span>
              </Label>
              <Input
                placeholder="e.g. Subscriptions, Salary"
                value={tplForm.template_group ?? ""}
                onChange={(e) => setTplForm((prev: any) => ({ ...prev, template_group: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>Payment Method</Label>
              <Select
                value={tplForm.payment_method || "none"}
                onValueChange={(v) => setTplForm((prev: any) => ({ ...prev, payment_method: v === "none" ? "" : v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="— default —" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— default —</SelectItem>
                  {["cash", "bank_transfer", "credit_card", "cheque", "online", "other"].map((m) => (
                    <SelectItem key={m} value={m} className="capitalize">
                      {m.replace("_", " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>
                Description <span className="text-xs text-muted-foreground">(optional)</span>
              </Label>
              <Input
                placeholder="Short description…"
                value={tplForm.description ?? ""}
                onChange={(e) => setTplForm((prev: any) => ({ ...prev, description: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="tpl-active"
              className="h-4 w-4 accent-primary"
              checked={!!tplForm.is_active}
              onChange={(e) => setTplForm((prev: any) => ({ ...prev, is_active: e.target.checked }))}
            />
            <label htmlFor="tpl-active" className="text-sm">
              Active (show in quick-fill chips)
            </label>
          </div>

          {tplError && <p className="text-sm text-destructive">{tplError}</p>}
        </div>

        <DialogFooter className="pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSave}
            disabled={tplSaving || !tplForm.label?.trim() || !tplForm.title?.trim()}
          >
            {tplSaving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
            {tplEditId ? "Save Changes" : "Create Template"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
