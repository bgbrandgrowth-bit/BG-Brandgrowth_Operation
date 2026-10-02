"use client"

import { useState, useEffect, useCallback } from "react"
import { Tag, Plus, Loader2, Edit2, Trash2, RefreshCw } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { appConfirm, appAlert } from "@/lib/app-dialog"
import { financeApi, type ExpenseCategory } from "@/lib/finance-api"

const REPORTING_GROUPS = ["overhead", "direct_cost", "cogs", "payroll", "marketing", "technology", "facilities", "other"]

export default function CategoriesPage() {
  const [categories, setCategories] = useState<ExpenseCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editRecord, setEditRecord] = useState<Partial<ExpenseCategory> | null>(null)
  const [form, setForm] = useState<any>({ name: "", code: "", reporting_group: "other", sort_order: 99, is_active: true })
  const [saving, setSaving] = useState(false)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await financeApi.getCategories()
      if (res?.success) setCategories(res.data ?? [])
      else setError(res?.message ?? "Failed to load")
    } catch { setError("Failed to load") }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  function openCreate() {
    setEditRecord(null)
    setForm({ name: "", code: "", reporting_group: "other", sort_order: 99, is_active: true })
    setFormErrors({})
    setModalOpen(true)
  }

  function openEdit(record: ExpenseCategory) {
    setEditRecord(record)
    setForm({ ...record })
    setFormErrors({})
    setModalOpen(true)
  }

  function setField(k: string, v: any) { setForm((f: any) => ({ ...f, [k]: v })) }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); setSaving(true)
    try {
      const res = editRecord?.id
        ? await financeApi.updateCategory(editRecord.id, form)
        : await financeApi.createCategory(form)
      if (res?.success) { setModalOpen(false); load() }
      else setFormErrors(res?.errors ?? { general: res?.message ?? "Failed to save" })
    } finally { setSaving(false) }
  }

  async function handleDelete(id: number) {
    if (!await appConfirm("Delete this category? This will fail if expense records are linked.")) return
    const res = await financeApi.deleteCategory(id)
    if (res?.success) load()
    else await appAlert(res?.message ?? "Cannot delete")
  }

  const isEdit = !!editRecord?.id

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Expense Categories</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">Manage chart of accounts and classification categories</p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button variant="outline" size="sm" onClick={load} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5">
            <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />Refresh
          </Button>
          <Button size="sm" onClick={openCreate} className="h-7 px-2.5 text-xs gap-1.5"><Plus className="h-3 w-3" />Add Category</Button>
        </div>
      </div>

      <div className="space-y-3">

          {/* Error */}
          {error && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 flex items-center justify-between">
              <span className="text-sm text-destructive">{error}</span>
              <Button variant="ghost" size="sm" onClick={load}>Retry</Button>
            </div>
          )}

          {/* Loading */}
          {loading && (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          )}

          {/* Table */}
          {!loading && (
            <Card>
              <CardHeader><CardTitle>Categories</CardTitle></CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="text-left p-4 font-medium text-sm">#</th>
                        <th className="text-left p-4 font-medium text-sm">Name</th>
                        <th className="text-left p-4 font-medium text-sm">Code</th>
                        <th className="text-left p-4 font-medium text-sm">Reporting Group</th>
                        <th className="text-left p-4 font-medium text-sm">Sort</th>
                        <th className="text-left p-4 font-medium text-sm">Status</th>
                        <th className="text-right p-4 font-medium text-sm">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categories.length === 0 ? (
                        <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">
                          <Tag className="h-8 w-8 mx-auto mb-2 opacity-40" />
                          <p className="font-medium">No categories found</p>
                        </td></tr>
                      ) : categories.map(c => (
                        <tr key={c.id} className="border-b last:border-0 hover:bg-muted/50">
                          <td className="p-4 text-xs text-muted-foreground">{c.id}</td>
                          <td className="p-4 font-medium">{c.name}</td>
                          <td className="p-4 text-xs font-mono">{c.code ?? "—"}</td>
                          <td className="p-4 text-xs capitalize">{c.reporting_group ?? "—"}</td>
                          <td className="p-4 text-xs">{c.sort_order ?? "—"}</td>
                          <td className="p-4">
                            <Badge variant="outline" className={cn("text-[10px]",
                              c.is_active
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-gray-100 text-gray-500 border-gray-200")}>
                              {c.is_active ? "Active" : "Inactive"}
                            </Badge>
                          </td>
                          <td className="p-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button variant="ghost" size="icon" onClick={() => openEdit(c)}>
                                <Edit2 className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDelete(c.id)}>
                                <Trash2 className="h-4 w-4 text-red-400" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

      {/* Add / Edit Dialog */}
      <Dialog open={modalOpen} onOpenChange={open => !open && setModalOpen(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{isEdit ? "Edit Category" : "Add Category"}</DialogTitle>
            <DialogDescription>
              {isEdit ? "Update the category details." : "Fill in the details for the new category."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-2">
              {formErrors.general && <p className="text-sm text-destructive">{formErrors.general}</p>}

              <div className="grid gap-2">
                <Label>Name *</Label>
                <Input value={form.name} onChange={e => setField("name", e.target.value)} required />
                {formErrors.name && <p className="text-xs text-destructive">{formErrors.name}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label>Code</Label>
                  <Input value={form.code ?? ""} onChange={e => setField("code", e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label>Sort Order</Label>
                  <Input type="number" min="0" value={form.sort_order ?? 99} onChange={e => setField("sort_order", Number(e.target.value))} />
                </div>
              </div>

              <div className="grid gap-2">
                <Label>Reporting Group</Label>
                <Select value={form.reporting_group ?? "other"} onValueChange={v => setField("reporting_group", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {REPORTING_GROUPS.map(g => <SelectItem key={g} value={g} className="capitalize">{g.replace(/_/g, " ")}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2">
                <input type="checkbox" id="is_active" checked={form.is_active} onChange={e => setField("is_active", e.target.checked)}
                  className="h-4 w-4 rounded border-input" />
                <Label htmlFor="is_active">Active</Label>
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                {isEdit ? "Save Changes" : "Create Category"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

