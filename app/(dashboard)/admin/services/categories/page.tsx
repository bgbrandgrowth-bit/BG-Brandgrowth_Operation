"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  Plus, Edit2, Trash2, ChevronUp, ChevronDown,
  Palette, PenTool, Video, Share2, TrendingUp, Target, Layers,
  Megaphone, Camera, BarChart2, Star, Zap, Globe, Mail,
  ShoppingBag, Users, Heart, Eye, Cpu, FileText, Award, BookOpen,
  Briefcase, ToggleLeft, ToggleRight,
} from "lucide-react"
import Link from "next/link"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { serviceCategoriesApi, ServiceCategory } from "@/lib/admin-api"

// ─── Icon palette ──────────────────────────────────────────────────────────────

const ICON_OPTIONS: { name: string; component: React.ElementType }[] = [
  { name: "Palette", component: Palette },
  { name: "PenTool", component: PenTool },
  { name: "Video", component: Video },
  { name: "Share2", component: Share2 },
  { name: "TrendingUp", component: TrendingUp },
  { name: "Target", component: Target },
  { name: "Layers", component: Layers },
  { name: "Megaphone", component: Megaphone },
  { name: "Camera", component: Camera },
  { name: "BarChart2", component: BarChart2 },
  { name: "Star", component: Star },
  { name: "Zap", component: Zap },
  { name: "Globe", component: Globe },
  { name: "Mail", component: Mail },
  { name: "ShoppingBag", component: ShoppingBag },
  { name: "Users", component: Users },
  { name: "Heart", component: Heart },
  { name: "Eye", component: Eye },
  { name: "Cpu", component: Cpu },
  { name: "FileText", component: FileText },
  { name: "Award", component: Award },
  { name: "BookOpen", component: BookOpen },
  { name: "Briefcase", component: Briefcase },
]

const COLOUR_PRESETS = [
  "#ec4899", "#8b5cf6", "#6366f1", "#3b82f6", "#0891b2",
  "#10b981", "#f59e0b", "#ef4444", "#f97316", "#84cc16",
  "#06b6d4", "#a855f7", "#14b8a6", "#e11d48", "#0284c7",
]

function getIconComponent(name: string): React.ElementType {
  return ICON_OPTIONS.find(i => i.name === name)?.component ?? Layers
}

// ─── Category Form ─────────────────────────────────────────────────────────────

interface CategoryForm {
  name: string
  description: string
  colour: string
  icon: string
  is_active: boolean
  sort_order: number
  delivery_days: string
}

const emptyForm = (): CategoryForm => ({
  name: "",
  description: "",
  colour: "#6366f1",
  icon: "Layers",
  is_active: true,
  sort_order: 0,
  delivery_days: "",
})

function CategoryFormModal({
  open, editing, onClose, onSaved,
}: {
  open: boolean
  editing: ServiceCategory | null
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState<CategoryForm>(emptyForm())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (open) {
      if (editing) {
        setForm({
          name: editing.name,
          description: editing.description ?? "",
          colour: editing.colour,
          icon: editing.icon,
          is_active: editing.is_active,
          sort_order: editing.sort_order,
          delivery_days: editing.delivery_days != null ? String(editing.delivery_days) : "",
        })
      } else {
        setForm(emptyForm())
      }
      setError("")
    }
  }, [open, editing])

  const handleSave = async () => {
    setError("")
    if (!form.name.trim()) { setError("Name is required"); return }
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        colour: form.colour,
        icon: form.icon,
        is_active: form.is_active,
        sort_order: form.sort_order,
        delivery_days: form.delivery_days.trim() ? Number(form.delivery_days) : null,
      }
      if (editing) {
        await serviceCategoriesApi.update(editing.id, payload)
      } else {
        await serviceCategoriesApi.create(payload)
      }
      onSaved()
    } catch (e: unknown) {
      setError((e as { message?: string })?.message ?? "Failed to save category")
    } finally {
      setSaving(false)
    }
  }

  const PreviewIcon = getIconComponent(form.icon)

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Category" : "New Category"}</DialogTitle>
        </DialogHeader>

        {/* Live preview */}
        <div className="flex items-center gap-3 p-3 rounded-lg border" style={{ borderColor: `${form.colour}40`, background: `${form.colour}10` }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: form.colour }}>
            <PreviewIcon className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-semibold text-sm" style={{ color: form.colour }}>{form.name || "Category Name"}</p>
            <p className="text-xs text-muted-foreground">{form.description || "No description"}</p>
          </div>
        </div>

        <div className="space-y-4">
          {/* Name */}
          <div>
            <label className="block text-sm font-medium mb-1">Name <span className="text-destructive">*</span></label>
            <input
              value={form.name}
              onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Social Media"
              className="w-full border rounded-md px-3 py-2 text-sm bg-background"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <input
              value={form.description}
              onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
              placeholder="Short description (optional)"
              className="w-full border rounded-md px-3 py-2 text-sm bg-background"
            />
          </div>

          {/* Colour */}
          <div>
            <label className="block text-sm font-medium mb-2">Colour</label>
            <div className="flex flex-wrap gap-2 mb-2">
              {COLOUR_PRESETS.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm(p => ({ ...p, colour: c }))}
                  title={c}
                  className="w-6 h-6 rounded-full border-2 transition-all"
                  style={{ background: c, borderColor: form.colour === c ? "#000" : "transparent" }}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={form.colour}
                onChange={e => setForm(p => ({ ...p, colour: e.target.value }))}
                className="w-10 h-10 rounded border cursor-pointer"
              />
              <input
                value={form.colour}
                onChange={e => setForm(p => ({ ...p, colour: e.target.value }))}
                placeholder="#6366f1"
                className="border rounded-md px-3 py-2 text-sm bg-background font-mono w-28"
              />
            </div>
          </div>

          {/* Icon */}
          <div>
            <label className="block text-sm font-medium mb-2">Icon</label>
            <div className="flex flex-wrap gap-1.5">
              {ICON_OPTIONS.map(({ name, component: Icon }) => (
                <button
                  key={name}
                  type="button"
                  title={name}
                  onClick={() => setForm(p => ({ ...p, icon: name }))}
                  className="w-9 h-9 rounded-lg border flex items-center justify-center transition-all"
                  style={{
                    background: form.icon === name ? form.colour : undefined,
                    borderColor: form.icon === name ? form.colour : undefined,
                    color: form.icon === name ? "white" : undefined,
                  }}
                >
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>

          {/* Sort order + Active */}
          <div className="flex items-center gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Sort Order</label>
              <input
                type="number"
                value={form.sort_order}
                onChange={e => setForm(p => ({ ...p, sort_order: Number(e.target.value) }))}
                className="w-20 border rounded-md px-3 py-2 text-sm bg-background"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Min Delivery Days
                <span className="text-xs font-normal text-muted-foreground ml-1">(optional)</span>
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={form.delivery_days}
                onChange={e => setForm(p => ({ ...p, delivery_days: e.target.value }))}
                placeholder="e.g. 7"
                className="w-24 border rounded-md px-3 py-2 text-sm bg-background"
              />
            </div>
            <div className="flex items-center gap-2 pt-5">
              <button
                type="button"
                onClick={() => setForm(p => ({ ...p, is_active: !p.is_active }))}
                className="focus:outline-none"
              >
                {form.is_active
                  ? <ToggleRight className="w-6 h-6 text-green-500" />
                  : <ToggleLeft className="w-6 h-6 text-muted-foreground" />
                }
              </button>
              <span className="text-sm">{form.is_active ? "Active" : "Inactive"}</span>
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : editing ? "Save Changes" : "Create Category"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ─── Delete confirm ────────────────────────────────────────────────────────────

function DeleteCategoryDialog({
  open, category, onClose, onDeleted,
}: {
  open: boolean
  category: ServiceCategory | null
  onClose: () => void
  onDeleted: () => void
}) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")

  const handleDelete = async () => {
    if (!category) return
    setDeleting(true); setError("")
    try {
      await serviceCategoriesApi.delete(category.id)
      onDeleted()
    } catch (e: unknown) {
      setError((e as { message?: string })?.message ?? "Cannot delete this category")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Delete Category</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Are you sure you want to delete <strong>{category?.name}</strong>?
          This cannot be undone.
        </p>
        {error && <p className="text-sm text-destructive mt-1">{error}</p>}
        <div className="flex justify-end gap-2 mt-2">
          <Button variant="outline" onClick={onClose} disabled={deleting}>Cancel</Button>
          <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
            {deleting ? "Deleting…" : "Delete"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function CategoriesPage() {
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [loading, setLoading] = useState(true)

  const [formOpen, setFormOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<ServiceCategory | null>(null)

  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletingCat, setDeletingCat] = useState<ServiceCategory | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await serviceCategoriesApi.getList()
      setCategories(res.data ?? [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useAutoRefresh(load, 30_000)

  const openAdd = () => { setEditingCat(null); setFormOpen(true) }
  const openEdit = (cat: ServiceCategory) => { setEditingCat(cat); setFormOpen(true) }
  const openDelete = (cat: ServiceCategory) => { setDeletingCat(cat); setDeleteOpen(true) }

  const toggleActive = async (cat: ServiceCategory) => {
    await serviceCategoriesApi.update(cat.id, { is_active: !cat.is_active })
    load()
  }

  const move = async (cat: ServiceCategory, dir: "up" | "down") => {
    const sorted = [...categories].sort((a, b) => a.sort_order - b.sort_order)
    const idx = sorted.findIndex(c => c.id === cat.id)
    const swapIdx = dir === "up" ? idx - 1 : idx + 1
    if (swapIdx < 0 || swapIdx >= sorted.length) return
    // Swap positions
    const reordered = [...sorted]
    ;[reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]]
    // Send new ID order to backend
    await serviceCategoriesApi.reorder(reordered.map(c => c.id))
    // Optimistic: assign sequential sort_order values
    setCategories(prev => {
      const updated = { ...Object.fromEntries(prev.map(c => [c.id, c])) }
      reordered.forEach((c, i) => { updated[c.id] = { ...updated[c.id], sort_order: i } })
      return Object.values(updated).sort((a, b) => a.sort_order - b.sort_order)
    })
  }

  const sorted = [...categories].sort((a, b) => a.sort_order - b.sort_order)
  const totalActive = categories.filter(c => c.is_active).length
  const totalServices = categories.reduce((s, c) => s + (c.services_count ?? 0), 0)

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-border/40">
        <div>
          <h2 className="text-sm md:text-base font-bold text-foreground leading-tight">Service Categories</h2>
          <p className="text-[11px] text-muted-foreground">
            Manage categories used for service catalog, request forms, and client portal
          </p>
        </div>
        <Button size="sm" onClick={openAdd} className="h-7 px-2.5 text-xs gap-1.5">
          <Plus className="w-3.5 h-3.5" />
          New Category
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-lg border bg-card/80 px-3 py-2 border-l-2 border-l-primary shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Total Categories</p>
          <p className="text-sm font-bold text-foreground leading-none mt-1">{categories.length}</p>
        </div>
        <div className="rounded-lg border bg-card/80 px-3 py-2 border-l-2 border-l-emerald-500 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Active</p>
          <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 leading-none mt-1">{totalActive}</p>
        </div>
        <div className="rounded-lg border bg-card/80 px-3 py-2 border-l-2 border-l-blue-500 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Total Services</p>
          <p className="text-sm font-bold text-blue-600 dark:text-blue-400 leading-none mt-1">{totalServices}</p>
        </div>
      </div>

      {/* Categories table */}
      <Card className="border shadow-none bg-card">
        <div className="px-3 py-2 border-b border-border/50">
          <CardTitle className="text-xs font-semibold">All Categories</CardTitle>
          <CardDescription className="text-[11px]">Use arrows to reorder categories. Changes apply across the service catalog.</CardDescription>
        </div>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-8 text-center text-xs text-muted-foreground">Loading categories…</div>
          ) : sorted.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-xs text-muted-foreground mb-2">No categories yet. Create your first one.</p>
              <Button size="sm" onClick={openAdd} className="h-7 px-2.5 text-xs"><Plus className="w-3 h-3 mr-1" />New Category</Button>
            </div>
          ) : (
            <div className="divide-y divide-border/40">
              {sorted.map((cat, idx) => {
                const Icon = getIconComponent(cat.icon)
                return (
                  <div key={cat.id} className={`flex items-center gap-2.5 py-1.5 px-3 hover:bg-muted/30 transition-colors ${cat.is_active ? "" : "opacity-50"}`}>

                    {/* Reorder */}
                    <div className="flex flex-col">
                      <button
                        onClick={() => move(cat, "up")}
                        disabled={idx === 0}
                        className="p-0.5 rounded hover:bg-muted disabled:opacity-20 leading-none"
                      >
                        <ChevronUp className="w-3 h-3 text-muted-foreground" />
                      </button>
                      <button
                        onClick={() => move(cat, "down")}
                        disabled={idx === sorted.length - 1}
                        className="p-0.5 rounded hover:bg-muted disabled:opacity-20 leading-none"
                      >
                        <ChevronDown className="w-3 h-3 text-muted-foreground" />
                      </button>
                    </div>

                    {/* Icon + name */}
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: cat.colour }}>
                      <Icon className="w-3.5 h-3.5 text-white" />
                    </div>

                    <div className="flex-1 min-w-0 leading-tight">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-xs text-foreground">{cat.name}</span>
                        <span className="text-[10px] text-muted-foreground font-mono">{cat.slug}</span>
                      </div>
                      {cat.description && (
                        <p className="text-[10.5px] text-muted-foreground truncate">{cat.description}</p>
                      )}
                    </div>

                    {/* Counts */}
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Link href={`/admin/services/request-fields`} title="Request fields">
                        <Badge variant="secondary" className="font-normal text-[10px] h-5 px-1.5 cursor-pointer hover:bg-muted">
                          {cat.request_fields_count ?? 0} fields
                        </Badge>
                      </Link>
                      <Badge variant="secondary" className="font-normal text-[10px] h-5 px-1.5">
                        {cat.services_count ?? 0} services
                      </Badge>
                      {cat.delivery_days != null && (
                        <Badge variant="outline" className="font-normal text-[10px] h-5 px-1.5 text-orange-600 border-orange-300 bg-orange-50 dark:bg-orange-950/20">
                          {cat.delivery_days}d min
                        </Badge>
                      )}
                    </div>

                    {/* Colour swatch */}
                    <div
                      className="w-3.5 h-3.5 rounded-full border border-border shrink-0"
                      style={{ background: cat.colour }}
                      title={cat.colour}
                    />

                    {/* Status toggle */}
                    <button onClick={() => toggleActive(cat)} className="focus:outline-none shrink-0" title={cat.is_active ? "Deactivate" : "Activate"}>
                      {cat.is_active
                        ? <ToggleRight className="w-4.5 h-4.5 text-emerald-500" />
                        : <ToggleLeft className="w-4.5 h-4.5 text-muted-foreground" />
                      }
                    </button>

                    {/* Actions */}
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => openEdit(cat)}>
                      <Edit2 className="w-3 h-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 hover:text-destructive"
                      onClick={() => openDelete(cat)}
                      disabled={(cat.services_count ?? 0) > 0}
                      title={(cat.services_count ?? 0) > 0 ? "Cannot delete — has active services" : "Delete"}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
      {/* Modals */}
      <CategoryFormModal
        open={formOpen}
        editing={editingCat}
        onClose={() => { setFormOpen(false); setEditingCat(null) }}
        onSaved={() => { setFormOpen(false); setEditingCat(null); load() }}
      />
      <DeleteCategoryDialog
        open={deleteOpen}
        category={deletingCat}
        onClose={() => { setDeleteOpen(false); setDeletingCat(null) }}
        onDeleted={() => { setDeleteOpen(false); setDeletingCat(null); load() }}
      />
    </div>
  )
}
