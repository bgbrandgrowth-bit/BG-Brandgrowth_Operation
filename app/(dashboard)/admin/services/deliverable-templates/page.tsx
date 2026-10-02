"use client"

import { useEffect, useRef, useState } from "react"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import {
  Plus, Search, Pencil, Trash2, RefreshCw,
  Layers, ChevronDown, ChevronRight,
  CheckCircle2, XCircle, RotateCcw,
  Download, Upload, AlertCircle,
} from "lucide-react"
import { deliverableTemplateApi, type DeliverableTemplate, type TplCategory } from "@/lib/deliverable-template-api"
import { serviceCategoriesApi, type ServiceCategory } from "@/lib/admin-api"
import { DeleteConfirmDialog } from "@/components/admin/delete-confirm-dialog"

const DEFAULT_WORK_DAYS_PER_WEEK = Number(process.env.NEXT_PUBLIC_WORK_DAYS_PER_WEEK ?? "5.5")
const DEFAULT_WORK_HOURS_PER_DAY = Number(process.env.NEXT_PUBLIC_WORK_HOURS_PER_DAY ?? "8")

export default function DeliverableTemplatesPage() {
  const [templates, setTemplates]         = useState<DeliverableTemplate[]>([])
  const [trashed, setTrashed]             = useState<DeliverableTemplate[]>([])
  const [categories, setCategories]       = useState<ServiceCategory[]>([])
  const [loading, setLoading]             = useState(true)
  const [search, setSearch]               = useState("")
  const [expandedId, setExpandedId]       = useState<number | null>(null)
  const [showTrashed, setShowTrashed]     = useState(false)

  // Form state
  const [formOpen, setFormOpen]           = useState(false)
  const [editing, setEditing]             = useState<DeliverableTemplate | null>(null)
  const [formName, setFormName]           = useState("")
  const [formCategory, setFormCategory]   = useState<TplCategory>("")
  const [formDescription, setFormDescription] = useState("")
  const [formActive, setFormActive]       = useState(true)
  const [formDeliveryDays, setFormDeliveryDays] = useState<string>("")
  const [workDaysPerWeek, setWorkDaysPerWeek] = useState<string>(String(DEFAULT_WORK_DAYS_PER_WEEK))
  const [workHoursPerDay, setWorkHoursPerDay] = useState<string>(String(DEFAULT_WORK_HOURS_PER_DAY))
  const [formGroups, setFormGroups]       = useState<Array<{
    name: string
     tasks: Array<{ title: string; responsible_role: string; estimated_hours: string; subtasks: Array<{ title: string }> }>
  }>>([])
  const [formSaving, setFormSaving]       = useState(false)

  // Delete state
  const [deleting, setDeleting]           = useState<DeliverableTemplate | null>(null)
  const [deleteOpen, setDeleteOpen]       = useState(false)

  // Restore
  const [restoring, setRestoring]         = useState<number | null>(null)

  // CSV import
  const importRef                          = useRef<HTMLInputElement>(null)
  const [importing, setImporting]          = useState(false)
  const [importResult, setImportResult]    = useState<{ created: number; failed: number; errors: string[] } | null>(null)
  const [importResultOpen, setImportResultOpen] = useState(false)

  useEffect(() => { loadAll() }, [])

  useEffect(() => {
    try {
      const wd = localStorage.getItem("tpl_work_days_per_week")
      const wh = localStorage.getItem("tpl_work_hours_per_day")
      if (wd) setWorkDaysPerWeek(wd)
      if (wh) setWorkHoursPerDay(wh)
    } catch {
      // no-op (private mode / unavailable storage)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem("tpl_work_days_per_week", workDaysPerWeek)
      localStorage.setItem("tpl_work_hours_per_day", workHoursPerDay)
    } catch {
      // no-op
    }
  }, [workDaysPerWeek, workHoursPerDay])

  const loadAll = async () => {
    setLoading(true)
    try {
      const [tplRes, catRes, trashedRes] = await Promise.all([
        deliverableTemplateApi.getAll(),
        serviceCategoriesApi.getList(true),
        deliverableTemplateApi.getTrashed(),
      ])
      if (tplRes?.success)     setTemplates(tplRes.data ?? [])
      const cats = (catRes as any)?.data ?? []
      setCategories(Array.isArray(cats) ? cats : [])
      if (trashedRes?.success) setTrashed(trashedRes.data ?? [])
    } catch (e) {
      console.error("Failed to load deliverable templates:", e)
    } finally {
      setLoading(false)
    }
  }

  useAutoRefresh(loadAll, 60_000)

  const openForm = (t?: DeliverableTemplate | null) => {
    if (t) {
      setEditing(t)
      setFormName(t.name)
      setFormCategory(t.category)
      setFormDescription(t.description ?? "")
      setFormActive(t.is_active)
      setFormDeliveryDays(t.delivery_days != null ? String(t.delivery_days) : "")
      setFormGroups(t.groups.map(g => ({
        name: g.name,
        tasks: g.tasks.map(tk => ({
          title: tk.title,
          responsible_role: tk.responsible_role ?? "",
            estimated_hours: tk.estimated_hours != null ? String(tk.estimated_hours) : "",
            subtasks: (tk.subtasks ?? []).map(s => ({ title: s.title })),
        })),
      })))
    } else {
      setEditing(null)
      setFormName("")
      setFormCategory(categories[0]?.slug ?? "")
      setFormDeliveryDays("")
      setFormDescription("")
      setFormActive(true)
      setFormGroups([{ name: "Phase 1", tasks: [{ title: "", responsible_role: "", estimated_hours: "", subtasks: [] }] }])
    }
    setFormOpen(true)
  }

  const handleSubmit = async () => {
    if (!formName.trim()) return
    setFormSaving(true)
    try {
      const parsedDeliveryDays = Number(formDeliveryDays)
      const normalizedDeliveryDays = Number.isFinite(parsedDeliveryDays) && parsedDeliveryDays >= 1
        ? Math.round(parsedDeliveryDays)
        : null

      const payload = {
        name: formName.trim(),
        category: formCategory,
        description: formDescription.trim() || undefined,
        is_active: formActive,
        delivery_days: normalizedDeliveryDays,
        groups: formGroups.filter(g => g.name.trim()).map((g, gi) => ({
          name: g.name,
          responsible_role: null as null,
          order_index: gi,
          tasks: g.tasks.filter(t => t.title.trim()).map((t, ti) => ({
            title: t.title,
            responsible_role: t.responsible_role || null as null,
              estimated_hours: t.estimated_hours ? Number(t.estimated_hours) : null,
            order_index: ti,
            subtasks: (t.subtasks ?? []).filter(s => s.title.trim()).map((s, si) => ({
              title: s.title,
              order_index: si,
            })),
          })),
        })),
      }
      if (editing) {
        await deliverableTemplateApi.update(editing.id, payload as any)
      } else {
        await deliverableTemplateApi.create(payload as any)
      }
      setFormOpen(false)
      await loadAll()
    } catch (e) {
      console.error(e)
    } finally {
      setFormSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    await deliverableTemplateApi.delete(deleting.id)
    setDeleting(null)
    await loadAll()
  }

  const handleToggle = async (t: DeliverableTemplate) => {
    try {
      await deliverableTemplateApi.update(t.id, { is_active: !t.is_active })
      setTemplates(prev => prev.map(x => x.id === t.id ? { ...x, is_active: !t.is_active } : x))
    } catch (e) { console.error(e) }
  }

  // ── CSV helpers ──────────────────────────────────────────────────────────
  const parseCSVLine = (line: string): string[] => {
    const result: string[] = []
    let current = ""
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { current += '"'; i++ }
        else inQuotes = !inQuotes
      } else if (ch === ',' && !inQuotes) {
        result.push(current); current = ""
      } else {
        current += ch
      }
    }
    result.push(current)
    return result
  }

  const csvCell = (v: string) => `"${v.replace(/"/g, '""')}"`

  const exportCSV = () => {
    const header = ["template_name","category","description","is_active","group_name","task_title","task_role","checklist_item"]
    const rows: string[][] = [header]
    for (const tpl of filtered) {
      const base = [tpl.name, tpl.category, tpl.description ?? "", tpl.is_active ? "1" : "0"]
      if (!tpl.groups || tpl.groups.length === 0) {
        rows.push([...base, "", "", "", ""]); continue
      }
      for (const grp of tpl.groups) {
        if (!grp.tasks || grp.tasks.length === 0) {
          rows.push([...base, grp.name, "", "", ""]); continue
        }
        for (const task of grp.tasks) {
          if (!task.subtasks || task.subtasks.length === 0) {
            rows.push([...base, grp.name, task.title, task.responsible_role ?? "", ""]); continue
          }
          for (const sub of task.subtasks) {
            rows.push([...base, grp.name, task.title, task.responsible_role ?? "", sub.title])
          }
        }
      }
    }
    const csv = rows.map(r => r.map(csvCell).join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv" })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement("a")
    a.href = url; a.download = "deliverable-templates.csv"; a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true)
    const errors: string[] = []
    let created = 0
    try {
      const text  = await file.text()
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
      if (lines.length < 2) throw new Error("CSV has no data rows")
      const hdr     = parseCSVLine(lines[0])
      const idx     = (col: string) => hdr.indexOf(col)
      const nameIdx = idx("template_name")
      if (nameIdx === -1) throw new Error("Missing 'template_name' column")
      const catIdx   = idx("category")
      const descIdx  = idx("description")
      const actIdx   = idx("is_active")
      const grpIdx   = idx("group_name")
      const taskIdx  = idx("task_title")
      const roleIdx  = idx("task_role")
      const subIdx   = idx("checklist_item")

      type TplAccum = {
        category: string; description: string; is_active: boolean
        groups: Map<string, Map<string, { role: string; subtasks: string[] }>>
      }
      const tplMap = new Map<string, TplAccum>()

      for (let i = 1; i < lines.length; i++) {
        const c    = parseCSVLine(lines[i])
        const name = c[nameIdx]?.trim()
        if (!name) continue
        if (!tplMap.has(name)) {
          tplMap.set(name, {
            category:    catIdx  >= 0 ? c[catIdx]?.trim()  ?? "" : "",
            description: descIdx >= 0 ? c[descIdx]?.trim() ?? "" : "",
            is_active:   actIdx  >= 0 ? c[actIdx]?.trim()  !== "0" : true,
            groups: new Map(),
          })
        }
        const td       = tplMap.get(name)!
        const grpName  = grpIdx  >= 0 ? c[grpIdx]?.trim()  ?? "" : ""
        const taskName = taskIdx >= 0 ? c[taskIdx]?.trim() ?? "" : ""
        const taskRole = roleIdx >= 0 ? c[roleIdx]?.trim() ?? "" : ""
        const subName  = subIdx  >= 0 ? c[subIdx]?.trim()  ?? "" : ""
        if (!grpName) continue
        if (!td.groups.has(grpName)) td.groups.set(grpName, new Map())
        const tasks = td.groups.get(grpName)!
        if (!taskName) continue
        if (!tasks.has(taskName)) tasks.set(taskName, { role: taskRole, subtasks: [] })
        if (subName && !tasks.get(taskName)!.subtasks.includes(subName))
          tasks.get(taskName)!.subtasks.push(subName)
      }

      for (const [name, data] of tplMap) {
        try {
          const groups = Array.from(data.groups.entries()).map(([gName, taskMap], gi) => ({
            name: gName, responsible_role: null, order_index: gi,
            tasks: Array.from(taskMap.entries()).map(([tTitle, tData], ti) => ({
              title: tTitle, responsible_role: tData.role || null, order_index: ti,
              subtasks: tData.subtasks.map((sTitle, si) => ({ title: sTitle, order_index: si })),
            })),
          }))
          await deliverableTemplateApi.create({
            name, category: data.category,
            description: data.description || undefined,
            is_active: data.is_active, groups: groups as any,
          })
          created++
        } catch (err: any) {
          errors.push(`"${name}": ${err.message ?? "unknown error"}`)
        }
      }
      await loadAll()
    } catch (err: any) {
      errors.push(err.message ?? "Failed to parse CSV")
    } finally {
      setImporting(false)
      if (importRef.current) importRef.current.value = ""
    }
    setImportResult({ created, failed: errors.length, errors })
    setImportResultOpen(true)
  }

  const handleRestore = async (id: number) => {
    setRestoring(id)
    try {
      await deliverableTemplateApi.restore(id)
      await loadAll()
    } catch (e) { console.error(e) }
    finally { setRestoring(null) }
  }

  // Helper: find category by slug
  const catForSlug = (slug: string) => categories.find(c => c.slug === slug || c.name.toLowerCase() === slug.toLowerCase())

  const filtered = templates.filter(t =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.category.toLowerCase().includes(search.toLowerCase()) ||
    (t.description ?? "").toLowerCase().includes(search.toLowerCase())
  )

  const workDaysNum = (() => {
    const n = Number(workDaysPerWeek)
    if (!Number.isFinite(n) || n <= 0) return DEFAULT_WORK_DAYS_PER_WEEK
    return Math.min(7, n)
  })()

  const workHoursNum = (() => {
    const n = Number(workHoursPerDay)
    if (!Number.isFinite(n) || n <= 0) return DEFAULT_WORK_HOURS_PER_DAY
    return Math.min(24, n)
  })()

  // Format decimal working-days as e.g. "3d 2h" (based on configured hours/day)
  const fmtDays = (d: number) => {
    const days  = Math.floor(d)
    const hoursRaw = Math.round((d - days) * workHoursNum * 10) / 10
    const hours = Number.isInteger(hoursRaw) ? String(hoursRaw) : hoursRaw.toFixed(1)
    if (days === 0)  return `${hours}h`
    if (Number(hoursRaw) === 0) return `${days}d`
    return `${days}d ${hours}h`
  }

  const _formTotalTasks = formGroups.reduce((sum, g) => sum + g.tasks.filter(t => t.title.trim()).length, 0)
  const formPerTaskDays = (() => {
    const cal = parseFloat(formDeliveryDays)
    if (!cal || cal <= 0 || _formTotalTasks === 0) return null
    return (cal * (workDaysNum / 7)) / _formTotalTasks
  })()

  // Auto-hours per task in hours (based on configured hours/day)
  const autoHoursPerTask = formPerTaskDays != null ? Math.round(formPerTaskDays * workHoursNum * 10) / 10 : null

    const applyAutoHours = () => {
      if (autoHoursPerTask == null) return
      setFormGroups(prev => prev.map(g => ({
        ...g,
        tasks: g.tasks.map(t => ({ ...t, estimated_hours: t.title.trim() ? String(autoHoursPerTask) : t.estimated_hours })),
      })))
    }

  return (
    <div className="space-y-3">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-lg border bg-card/80 px-3 py-2 border-l-2 border-l-primary shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Total Templates</p>
          <p className="text-sm font-bold text-foreground leading-none mt-1">{templates.length}</p>
        </div>
        <div className="rounded-lg border bg-card/80 px-3 py-2 border-l-2 border-l-emerald-500 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Active</p>
          <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 leading-none mt-1">{templates.filter(t => t.is_active).length}</p>
        </div>
        <div className="rounded-lg border bg-card/80 px-3 py-2 border-l-2 border-l-purple-500 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Avg Groups</p>
          <p className="text-sm font-bold text-purple-600 dark:text-purple-400 leading-none mt-1">
            {templates.length
              ? Math.round(templates.reduce((a, t) => a + (t.groups?.length ?? 0), 0) / templates.length)
              : 0}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            className="pl-8 h-8 text-xs"
            placeholder="Search templates…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <Button variant="outline" size="sm" onClick={loadAll} className="h-8 px-2.5 text-xs gap-1.5">
          <RefreshCw className="h-3 w-3" />Refresh
        </Button>
        <Button variant="outline" size="sm" onClick={exportCSV} disabled={filtered.length === 0} className="h-8 px-2.5 text-xs gap-1.5">
          <Download className="h-3 w-3" />Export CSV
        </Button>
        <Button variant="outline" size="sm" onClick={() => importRef.current?.click()} disabled={importing} className="h-8 px-2.5 text-xs gap-1.5">
          {importing
            ? <RefreshCw className="h-3 w-3 animate-spin" />
            : <Upload className="h-3 w-3" />}
          Import CSV
        </Button>
        <input
          ref={importRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={handleImportCSV}
        />
        <Button onClick={() => openForm()} size="sm" className="h-8 px-2.5 text-xs gap-1.5">
          <Plus className="h-3.5 w-3.5" />New Template
        </Button>
      </div>

      {/* Template list */}
      {loading ? (
        <div className="flex items-center justify-center py-10 text-muted-foreground text-xs">
          <RefreshCw className="h-4 w-4 animate-spin mr-2" />Loading…
        </div>
      ) : filtered.length === 0 ? (
        <Card className="border shadow-none">
          <CardContent className="py-10 text-center">
            <Layers className="h-8 w-8 mx-auto mb-2 text-muted-foreground/30" />
            <p className="text-xs font-medium">No deliverable templates found</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Create reusable phase/task blueprints for your production deliverables.
            </p>
            <Button className="mt-3 h-7 px-2.5 text-xs gap-1" onClick={() => openForm()}>
              <Plus className="h-3 w-3" />Create Template
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map(t => {
            const isExpanded  = expandedId === t.id
            const totalTasks  = t.groups?.reduce((a, g) => a + (g.tasks?.length ?? 0), 0) ?? 0
            const totalSubs   = t.groups?.reduce((a, g) => a + g.tasks?.reduce((b, tk) => b + (tk.subtasks?.length ?? 0), 0), 0) ?? 0
            const cat         = catForSlug(t.category)
            return (
              <Card key={t.id} className={`border shadow-none bg-card transition-shadow hover:shadow-xs ${!t.is_active ? "opacity-60" : ""}`}>
                <CardContent className="p-2.5">
                  <div className="flex items-start gap-2.5">
                    <div className={`p-1.5 rounded-md flex-shrink-0 ${t.is_active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                      <Layers className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0 leading-tight">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-xs text-foreground">{t.name}</span>
                        {/* Category badge — uses colour from API */}
                        {cat ? (
                          <span
                            className="text-[10px] px-1.5 py-0.2 rounded border font-medium capitalize"
                            style={{ backgroundColor: cat.colour + "22", borderColor: cat.colour + "66", color: cat.colour }}
                          >
                            {cat.name}
                          </span>
                        ) : (
                          <span className="text-[10px] px-1.5 py-0.2 rounded border font-medium capitalize bg-muted text-muted-foreground border-border">
                            {t.category}
                          </span>
                        )}
                        <Badge variant="secondary" className="text-[10px] h-4.5 px-1 font-normal">
                          {t.groups?.length ?? 0} group{(t.groups?.length ?? 0) !== 1 ? "s" : ""}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px] h-4.5 px-1 font-normal">
                          {totalTasks} task{totalTasks !== 1 ? "s" : ""}
                        </Badge>
                        {totalSubs > 0 && (
                          <Badge variant="secondary" className="text-[10px] h-4.5 px-1 font-normal">
                            {totalSubs} items
                          </Badge>
                        )}
                        {t.delivery_days != null && (
                          <Badge variant="outline" className="text-[10px] h-4.5 px-1 gap-1 text-orange-600 border-orange-300 bg-orange-50 dark:bg-orange-950/20">
                            <span className="font-semibold">{t.delivery_days}d</span>
                          </Badge>
                        )}
                        {t.is_active ? (
                          <Badge variant="outline" className="text-[10px] h-4.5 px-1 text-emerald-600 border-emerald-300">
                            <CheckCircle2 className="h-2.5 w-2.5 mr-0.5" />Active
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] h-4.5 px-1">
                            <XCircle className="h-2.5 w-2.5 mr-0.5" />Inactive
                          </Badge>
                        )}
                      </div>
                      {t.description && (
                        <p className="text-[10.5px] text-muted-foreground mt-0.5 truncate">{t.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <Button variant="ghost" size="sm" className="h-6 text-xs px-1.5 gap-1"
                        onClick={() => setExpandedId(isExpanded ? null : t.id)}>
                        {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                        {isExpanded ? "Hide" : "Preview"}
                      </Button>
                      <Switch checked={t.is_active} onCheckedChange={() => handleToggle(t)} />
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => openForm(t)}>
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-6 w-6 text-red-500 hover:text-red-700"
                        onClick={() => { setDeleting(t); setDeleteOpen(true) }}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 border-t pt-3 space-y-3">
                      {(t.groups ?? []).map((g, gi) => {
                        const totalTasks = t.groups?.reduce((s, grp) => s + (grp.tasks?.length ?? 0), 0) ?? 0
                        const grpTaskCount = g.tasks?.length ?? 0
                        const perTaskDays = (t.delivery_days != null && totalTasks > 0)
                          ? (t.delivery_days * (workDaysNum / 7)) / totalTasks
                          : null
                        const grpDays = perTaskDays !== null ? perTaskDays * grpTaskCount : null
                        return (
                        <div key={gi}>
                          <div className="flex items-center gap-2 mb-1.5">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              {g.name}
                            </p>
                            {grpDays !== null && grpTaskCount > 0 && (
                              <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5 whitespace-nowrap">
                                {fmtDays(grpDays)}
                              </span>
                            )}
                          </div>
                          <div className="space-y-1 pl-3">
                            {(g.tasks ?? []).map((task, ti) => (
                              <div key={ti}>
                                <div className="flex items-center gap-2 text-sm">
                                  <span className="w-3.5 h-3.5 rounded-full border-2 border-muted-foreground/30 flex-shrink-0" />
                                  <span className="flex-1 font-medium">{task.title}</span>
                                  {task.responsible_role && (
                                    <span className="text-xs text-muted-foreground">{task.responsible_role}</span>
                                  )}
                                </div>
                                {(task.subtasks ?? []).length > 0 && (
                                  <div className="pl-6 space-y-0.5 mt-0.5">
                                    {(task.subtasks ?? []).map((sub, si) => (
                                      <div key={si} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                        <span className="w-2 h-2 rounded-full border border-muted-foreground/30 flex-shrink-0" />
                                        {sub.title}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                        )
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* ── Deleted / Trashed Section ─────────────────────────────────── */}
      {trashed.length > 0 && (
        <div className="mt-6">
          <button
            className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors mb-3"
            onClick={() => setShowTrashed(v => !v)}
          >
            {showTrashed ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            <RotateCcw className="h-3.5 w-3.5" />
            Deleted Templates ({trashed.length})
          </button>

          {showTrashed && (
            <div className="space-y-2">
              {trashed.map(t => {
                const cat = catForSlug(t.category)
                return (
                  <Card key={t.id} className="opacity-60 border-dashed">
                    <CardContent className="pt-3 pb-3">
                      <div className="flex items-center gap-4">
                        <div className="p-2 rounded-lg bg-muted flex-shrink-0">
                          <Layers className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm line-through">{t.name}</span>
                            {cat ? (
                              <span
                                className="text-[11px] px-1.5 py-0.5 rounded border font-medium capitalize"
                                style={{ backgroundColor: cat.colour + "22", borderColor: cat.colour + "66", color: cat.colour }}
                              >
                                {cat.name}
                              </span>
                            ) : (
                              <span className="text-[11px] px-1.5 py-0.5 rounded border font-medium capitalize bg-gray-100 text-gray-700 border-gray-200">
                                {t.category}
                              </span>
                            )}
                            <Badge variant="secondary" className="text-xs">
                              {t.groups?.length ?? 0} groups
                            </Badge>
                          </div>
                          {t.description && (
                            <p className="text-xs text-muted-foreground mt-0.5 truncate">{t.description}</p>
                          )}
                          {t.deleted_at && (
                            <p className="text-[11px] text-red-500 mt-0.5">
                              Deleted {new Date(t.deleted_at).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-shrink-0 gap-1.5"
                          disabled={restoring === t.id}
                          onClick={() => handleRestore(t.id)}
                        >
                          {restoring === t.id
                            ? <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                            : <RotateCcw className="h-3.5 w-3.5" />}
                          Restore
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Form Dialog ──────────────────────────────────────────────── */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              {editing ? "Edit Deliverable Template" : "New Deliverable Template"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Template Name *</Label>
                <Input
                  placeholder="e.g. CNY Campaign Poster"
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={formCategory} onValueChange={v => setFormCategory(v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category…" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map(cat => (
                      <SelectItem key={cat.id} value={cat.slug}>
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                            style={{ background: cat.colour }}
                          />
                          {cat.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                placeholder="Brief description of this template…"
                value={formDescription}
                onChange={e => setFormDescription(e.target.value)}
                rows={2}
              />
            </div>

            {/* Delivery period */}
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                Delivery Period <span className="text-xs font-normal text-muted-foreground">(calendar days)</span>
              </Label>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <Label className="text-xs text-muted-foreground">Work days/week</Label>
                  <Input
                    type="number"
                    min={1}
                    max={7}
                    step={0.5}
                    className="w-20 h-8 text-sm"
                    value={workDaysPerWeek}
                    onChange={e => setWorkDaysPerWeek(e.target.value)}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-xs text-muted-foreground">Hours/day</Label>
                  <Input
                    type="number"
                    min={1}
                    max={24}
                    step={0.5}
                    className="w-20 h-8 text-sm"
                    value={workHoursPerDay}
                    onChange={e => setWorkHoursPerDay(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Input
                  type="number"
                  min={1}
                  max={365}
                  className="w-32 h-8 text-sm"
                  placeholder="e.g. 7"
                  value={formDeliveryDays}
                  onChange={e => setFormDeliveryDays(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Minimum days required — enforced in request forms and used to auto-space task deadlines.
                  Leave blank if no minimum.
                </p>
              </div>
              {/* Live task-duration calculator */}
              {(() => {
                const calDays   = parseFloat(formDeliveryDays)
                const totalTasks = formGroups.reduce((sum, g) =>
                  sum + g.tasks.filter(t => t.title.trim()).length, 0)
                if (!calDays || calDays <= 0 || totalTasks === 0) return null
                const workDays   = calDays * (workDaysNum / 7)
                const perTask    = workDays / totalTasks
                    const perTaskH   = Math.round(perTask * workHoursNum * 10) / 10
                    const totalH     = Math.round(workDays * workHoursNum * 10) / 10
                    const usedH      = formGroups.reduce((s, g) => s + g.tasks.reduce((ts, t) => ts + (t.estimated_hours ? Number(t.estimated_hours) : 0), 0), 0)
                    const usedTotal  = Math.round(usedH * 10) / 10
                    const diff       = Math.round((usedTotal - totalH) * 10) / 10
                return (
                      <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800 flex flex-wrap gap-x-4 gap-y-1 items-center">
                        <span>
                          <span className="font-semibold">{calDays}d</span> calendar
                          {" → "}
                          <span className="font-semibold">{fmtDays(workDays)}</span> working
                          <span className="text-blue-500"> (×{workDaysNum}/7)</span>
                        </span>
                        <span>
                          <span className="font-semibold">{totalH}h</span> total
                        </span>
                        <span>
                          <span className="font-semibold">{totalTasks}</span> task{totalTasks !== 1 ? "s" : ""}
                          {" → "}
                          <span className="font-bold">{perTaskH}h / task</span>
                        </span>
                        {usedTotal > 0 && (
                          <span className={diff === 0 ? "text-green-700 font-semibold" : diff > 0 ? "text-amber-700 font-semibold" : "text-red-700 font-semibold"}>
                            Used: {usedTotal}h {diff !== 0 && `(${diff > 0 ? "+" : ""}${diff}h vs budget)`}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={applyAutoHours}
                          className="ml-auto text-[10px] font-semibold bg-blue-600 text-white px-2 py-0.5 rounded hover:bg-blue-700 transition-colors whitespace-nowrap"
                        >
                          Auto-fill {perTaskH}h / task
                        </button>
                      </div>
                )
              })()}
            </div>

            <div className="flex items-center gap-3">
              <Switch checked={formActive} onCheckedChange={setFormActive} />
              <Label className="cursor-pointer" onClick={() => setFormActive(v => !v)}>
                Active (available for use)
              </Label>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Phase Groups &amp; Tasks</Label>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setFormGroups(g => [
                    ...g,
                    { name: `Phase ${g.length + 1}`, tasks: [{ title: "", responsible_role: "", estimated_hours: "", subtasks: [] }] },
                  ])}
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />Add Group
                </Button>
              </div>

              {formGroups.map((grp, gi) => (
                <Card key={gi} className="border-l-4 border-l-primary/40">
                  <CardContent className="pt-3 pb-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <Input
                        className="flex-1 h-8 text-sm font-medium"
                        placeholder="Group/Phase name"
                        value={grp.name}
                        onChange={e =>
                          setFormGroups(prev => prev.map((g, i) => i === gi ? { ...g, name: e.target.value } : g))
                        }
                      />
                      {(() => {
                        const grpTaskCount = grp.tasks.filter(t => t.title.trim()).length
                        if (!formPerTaskDays || grpTaskCount === 0) return null
                        const grpDays = formPerTaskDays * grpTaskCount
                        return (
                          <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5 whitespace-nowrap flex-shrink-0">
                            {fmtDays(grpDays)} ({grpTaskCount} task{grpTaskCount !== 1 ? "s" : ""})
                          </span>
                        )
                      })()}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-500 hover:text-red-700 flex-shrink-0"
                        onClick={() => setFormGroups(g => g.filter((_, i) => i !== gi))}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    <div className="space-y-1.5 pl-2">
                      {grp.tasks.map((task, ti) => (
                        <div key={ti} className="space-y-1">
                          {/* Task row */}
                          <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full border-2 border-muted-foreground/30 flex-shrink-0" />
                            <Input
                              className="flex-1 h-7 text-xs"
                              placeholder="Task title"
                              value={task.title}
                              onChange={e =>
                                setFormGroups(prev => prev.map((g, i) =>
                                  i !== gi ? g : {
                                    ...g,
                                    tasks: g.tasks.map((t, j) => j === ti ? { ...t, title: e.target.value } : t),
                                  }
                                ))
                              }
                            />
                            <Input
                              className="w-32 h-7 text-xs"
                              placeholder="Role (optional)"
                              value={task.responsible_role}
                              onChange={e =>
                                setFormGroups(prev => prev.map((g, i) =>
                                  i !== gi ? g : {
                                    ...g,
                                    tasks: g.tasks.map((t, j) => j === ti ? { ...t, responsible_role: e.target.value } : t),
                                  }
                                ))
                              }
                            />
                              <div className="flex items-center gap-1 shrink-0">
                                <Input
                                  type="number"
                                  min={0}
                                  step={0.5}
                                  className="w-20 h-7 text-xs text-right"
                                  placeholder={autoHoursPerTask != null ? `~${autoHoursPerTask}h` : "h"}
                                  value={task.estimated_hours}
                                  onChange={e =>
                                    setFormGroups(prev => prev.map((g, i) =>
                                      i !== gi ? g : {
                                        ...g,
                                        tasks: g.tasks.map((t, j) => j === ti ? { ...t, estimated_hours: e.target.value } : t),
                                      }
                                    ))
                                  }
                                />
                                <span className="text-[10px] text-muted-foreground">h</span>
                              </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-red-500 flex-shrink-0"
                              onClick={() =>
                                setFormGroups(prev => prev.map((g, i) =>
                                  i !== gi ? g : { ...g, tasks: g.tasks.filter((_, j) => j !== ti) }
                                ))
                              }
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </Button>
                          </div>

                          {/* Checklist rows */}
                          {(task.subtasks ?? []).length > 0 && (
                            <div className="space-y-1 pl-5">
                              {(task.subtasks ?? []).map((sub, si) => (
                                <div key={si} className="flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full border border-muted-foreground/30 flex-shrink-0" />
                                  <Input
                                    className="flex-1 h-6 text-xs"
                                    placeholder="Checklist item"
                                    value={sub.title}
                                    onChange={e =>
                                      setFormGroups(prev => prev.map((g, i) =>
                                        i !== gi ? g : {
                                          ...g,
                                          tasks: g.tasks.map((t, j) =>
                                            j !== ti ? t : {
                                              ...t,
                                              subtasks: t.subtasks.map((s, k) =>
                                                k === si ? { ...s, title: e.target.value } : s
                                              ),
                                            }
                                          ),
                                        }
                                      ))
                                    }
                                  />
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-muted-foreground hover:text-red-500 flex-shrink-0"
                                    onClick={() =>
                                      setFormGroups(prev => prev.map((g, i) =>
                                        i !== gi ? g : {
                                          ...g,
                                          tasks: g.tasks.map((t, j) =>
                                            j !== ti ? t : { ...t, subtasks: t.subtasks.filter((_, k) => k !== si) }
                                          ),
                                        }
                                      ))
                                    }
                                  >
                                    <XCircle className="h-3 w-3" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Add checklist item link */}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-5 text-[10px] text-muted-foreground pl-7"
                            onClick={() =>
                              setFormGroups(prev => prev.map((g, i) =>
                                i !== gi ? g : {
                                  ...g,
                                  tasks: g.tasks.map((t, j) =>
                                    j !== ti ? t : { ...t, subtasks: [...(t.subtasks ?? []), { title: "" }] }
                                  ),
                                }
                              ))
                            }
                          >
                            <Plus className="h-2.5 w-2.5 mr-0.5" />Add checklist item
                          </Button>
                        </div>
                      ))}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-xs text-muted-foreground pl-5"
                        onClick={() =>
                          setFormGroups(prev => prev.map((g, i) =>
                              i !== gi ? g : { ...g, tasks: [...g.tasks, { title: "", responsible_role: "", estimated_hours: autoHoursPerTask != null ? String(autoHoursPerTask) : "", subtasks: [] }] }
                          ))
                        }
                      >
                        <Plus className="h-3 w-3 mr-1" />Add task
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={formSaving}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={formSaving || !formName.trim()}>
              {formSaving && <RefreshCw className="h-4 w-4 mr-1.5 animate-spin" />}
              {editing ? "Save Changes" : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirm ────────────────────────────────────────────── */}
      {/* ── Import Result Dialog ───────────────────────────────────────── */}
      <Dialog open={importResultOpen} onOpenChange={setImportResultOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="h-4 w-4 text-primary" />
              CSV Import Result
            </DialogTitle>
          </DialogHeader>
          {importResult && (
            <div className="space-y-3 mt-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-green-50 border border-green-200 p-3 text-center">
                  <p className="text-base md:text-lg font-bold leading-tight text-green-600">{importResult.created}</p>
                  <p className="text-xs text-green-700 mt-0.5">Templates Created</p>
                </div>
                <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-center">
                  <p className="text-base md:text-lg font-bold leading-tight text-red-600">{importResult.failed}</p>
                  <p className="text-xs text-red-700 mt-0.5">Failed</p>
                </div>
              </div>
              {importResult.errors.length > 0 && (
                <div className="rounded-lg bg-yellow-50 border border-yellow-200 p-3 space-y-1">
                  <p className="text-xs font-semibold text-yellow-800 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5" />Errors
                  </p>
                  <ul className="space-y-0.5">
                    {importResult.errors.map((err, i) => (
                      <li key={i} className="text-xs text-yellow-900">{err}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          <DialogFooter className="mt-4">
            <Button onClick={() => setImportResultOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeleteConfirmDialog
        open={deleteOpen}
        onClose={() => { setDeleteOpen(false); setDeleting(null) }}
        onConfirm={handleDelete}
        title="Delete Deliverable Template"
        description="This template will be moved to the deleted list. You can restore it later if needed."
        itemName={deleting?.name}
      />
    </div>
  )
}
