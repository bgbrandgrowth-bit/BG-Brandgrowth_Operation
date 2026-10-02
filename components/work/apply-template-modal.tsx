"use client"

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Clock, FileText, Loader2, CheckCircle2, Building2,
  Globe, Plus, Pencil, Trash2, GripVertical, ArrowLeft,
  User, Sparkles, ChevronRight, AlertCircle, ListChecks
} from "lucide-react"
import { workApi } from "@/lib/work-api"
import { appConfirm } from "@/lib/app-dialog"

// -- Types --------------------------------------------------------------------

interface TemplateTask {
  title: string
  priority?: "high" | "medium" | "low"
  estimated_time?: number
  description?: string
}

interface Template {
  id: number
  name: string
  description?: string
  department?: { id: number; name: string } | null
  tasks: TemplateTask[]
  task_count: number
  is_personal: boolean
}

interface ApplyTemplateModalProps {
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

// -- Helpers ------------------------------------------------------------------

const priorityConfig = {
  high:   { label: "High",   dot: "bg-red-500",   badge: "bg-red-50 text-red-600 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800" },
  medium: { label: "Medium", dot: "bg-amber-400", badge: "bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800" },
  low:    { label: "Low",    dot: "bg-green-500", badge: "bg-green-50 text-green-600 border-green-200 dark:bg-green-950/40 dark:text-green-400 dark:border-green-800" },
}

interface FormTask {
  title: string
  priority: "high" | "medium" | "low"
  estimated_time: string
  description: string
}
const emptyTask = (): FormTask => ({ title: "", priority: "medium", estimated_time: "", description: "" })

// -- Inline personal-template form -------------------------------------------

function PersonalTemplateForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Template | null
  onSave: (data: { name: string; description: string; tasks: FormTask[] }) => Promise<void>
  onCancel: () => void
}) {
  const [name, setName] = useState(initial?.name ?? "")
  const [description, setDescription] = useState(initial?.description ?? "")
  const [tasks, setTasks] = useState<FormTask[]>(
    initial?.tasks?.length
      ? initial.tasks.map((t) => ({
          title: t.title,
          priority: (t.priority ?? "medium") as "high" | "medium" | "low",
          estimated_time: t.estimated_time != null ? String(t.estimated_time) : "",
          description: t.description ?? "",
        }))
      : [emptyTask()]
  )
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const validate = () => {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = "Template name is required"
    if (!tasks.some((t) => t.title.trim())) e.tasks = "Add at least one task"
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSave = async () => {
    if (!validate()) return
    setSaving(true)
    try { await onSave({ name: name.trim(), description: description.trim(), tasks }) }
    finally { setSaving(false) }
  }

  const updateTask = <K extends keyof FormTask>(i: number, field: K, value: FormTask[K]) =>
    setTasks(tasks.map((t, idx) => (idx === i ? { ...t, [field]: value } : t)))

  const totalHours = tasks.reduce((sum, t) => sum + (Number(t.estimated_time) || 0), 0)

  return (
    <div className="flex flex-col gap-0">
      {/* Sub-header */}
      <div className="flex items-center gap-2 pb-4 border-b">
        <button
          onClick={onCancel}
          className="flex items-center justify-center h-7 w-7 rounded-md hover:bg-accent transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <p className="text-sm font-semibold">{initial ? "Edit Template" : "New Template"}</p>
          <p className="text-[11px] text-muted-foreground">
            {initial ? "Update your personal routine" : "Build your personal daily routine"}
          </p>
        </div>
      </div>

      <div className="space-y-4 pt-4">
        {/* Name */}
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Template Name <span className="text-red-500 normal-case tracking-normal">*</span>
          </Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. My Morning Routine"
            className={`h-9 ${errors.name ? "border-red-500 focus-visible:ring-red-500" : ""}`}
          />
          {errors.name && (
            <p className="flex items-center gap-1 text-[11px] text-red-500">
              <AlertCircle className="h-3 w-3" />{errors.name}
            </p>
          )}
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Description{" "}
            <span className="text-muted-foreground font-normal normal-case tracking-normal">(optional)</span>
          </Label>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short note about this template..."
            className="h-9"
          />
        </div>

        {/* Tasks */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Tasks <span className="text-red-500 normal-case tracking-normal">*</span>
              </Label>
              {totalHours > 0 && (
                <span className="text-[10px] text-muted-foreground bg-muted rounded px-1.5 py-0.5">
                  {totalHours}h total
                </span>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs gap-1 text-primary border-primary/30 hover:bg-primary/5"
              onClick={() => setTasks([...tasks, emptyTask()])}
            >
              <Plus className="h-3 w-3" />Add row
            </Button>
          </div>
          {errors.tasks && (
            <p className="flex items-center gap-1 text-[11px] text-red-500">
              <AlertCircle className="h-3 w-3" />{errors.tasks}
            </p>
          )}

          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {tasks.map((task, i) => (
              <div
                key={i}
                className="group flex items-center gap-2 rounded-lg border bg-card px-2.5 py-2 hover:border-primary/30 transition-colors"
              >
                <GripVertical className="h-3.5 w-3.5 text-muted-foreground/30 flex-shrink-0 cursor-grab" />

                <span className="flex-shrink-0 flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground">
                  {i + 1}
                </span>

                <Input
                  className="flex-1 h-7 text-xs border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 px-0 placeholder:text-muted-foreground/50"
                  placeholder="Task title..."
                  value={task.title}
                  onChange={(e) => updateTask(i, "title", e.target.value)}
                />

                <Select
                  value={task.priority}
                  onValueChange={(v) => updateTask(i, "priority", v as "high" | "medium" | "low")}
                >
                  <SelectTrigger className="h-7 w-[90px] text-xs shrink-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`h-1.5 w-1.5 rounded-full ${priorityConfig[task.priority]?.dot}`} />
                      <SelectValue />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    {(["high", "medium", "low"] as const).map((p) => (
                      <SelectItem key={p} value={p} className="text-xs">
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${priorityConfig[p].dot}`} />
                          {priorityConfig[p].label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div className="relative flex-shrink-0 w-16">
                  <Input
                    className="h-7 text-xs pr-5 text-right"
                    type="number"
                    min="0"
                    step="0.5"
                    placeholder="0"
                    value={task.estimated_time}
                    onChange={(e) => updateTask(i, "estimated_time", e.target.value)}
                  />
                  <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground pointer-events-none">
                    h
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => tasks.length > 1 && setTasks(tasks.filter((_, idx) => idx !== i))}
                  disabled={tasks.length === 1}
                  className="flex-shrink-0 p-1 rounded text-muted-foreground/40 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex gap-2.5 pt-4 border-t mt-4">
        <Button variant="outline" className="flex-1 h-9" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button className="flex-1 h-9" onClick={handleSave} disabled={saving}>
          {saving ? (
            <><Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />Saving...</>
          ) : initial ? (
            "Save Changes"
          ) : (
            "Create Template"
          )}
        </Button>
      </div>
    </div>
  )
}

// -- Template card ------------------------------------------------------------

function TemplateCard({
  template, expanded, onToggleExpand, onApply, onEdit, onDelete, applying, applied,
}: {
  template: Template; expanded: boolean; onToggleExpand: () => void; onApply: () => void
  onEdit?: () => void; onDelete?: () => void; applying: boolean; applied: boolean
}) {
  const totalHours = template.tasks.reduce((sum, t) => sum + (t.estimated_time ?? 0), 0)

  return (
    <div className={`rounded-xl border bg-card overflow-hidden transition-all duration-200 hover:shadow-md ${
      applied ? "border-green-400 dark:border-green-600" : "hover:border-primary/40"
    }`}>
      <div className="flex items-start gap-3 p-3.5">
        {/* Colored icon */}
        <div className={`flex-shrink-0 mt-0.5 h-9 w-9 rounded-lg flex items-center justify-center ${
          template.is_personal
            ? "bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400"
            : template.department
              ? "bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400"
              : "bg-primary/10 text-primary"
        }`}>
          {template.is_personal ? (
            <User className="h-4 w-4" />
          ) : template.department ? (
            <Building2 className="h-4 w-4" />
          ) : (
            <Globe className="h-4 w-4" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-sm">{template.name}</span>
            {template.is_personal ? (
              <Badge variant="outline" className="text-[10px] h-4 px-1.5 text-purple-600 border-purple-200 dark:border-purple-700">
                Mine
              </Badge>
            ) : template.department ? (
              <Badge variant="outline" className="text-[10px] h-4 px-1.5">{template.department.name}</Badge>
            ) : (
              <Badge variant="outline" className="text-[10px] h-4 px-1.5 text-blue-600 border-blue-200 dark:border-blue-700">
                Public
              </Badge>
            )}
          </div>
          {template.description && (
            <p className="text-xs text-muted-foreground mt-0.5 truncate">{template.description}</p>
          )}
          <div className="flex items-center gap-2.5 mt-1.5">
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <ListChecks className="h-3 w-3" />
              {template.task_count} task{template.task_count !== 1 ? "s" : ""}
            </span>
            {totalHours > 0 && (
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <Clock className="h-3 w-3" />{totalHours}h
              </span>
            )}
            <button
              onClick={onToggleExpand}
              className="flex items-center gap-0.5 text-[11px] text-primary hover:underline underline-offset-2 transition-colors"
            >
              {expanded ? "Hide tasks" : "Preview"}
              <ChevronRight className={`h-2.5 w-2.5 transition-transform ${expanded ? "rotate-90" : ""}`} />
            </button>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 flex-shrink-0">
          {onEdit && (
            <button
              onClick={onEdit}
              className="h-7 w-7 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          {onDelete && (
            <button
              onClick={onDelete}
              className="h-7 w-7 flex items-center justify-center rounded-md text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <Button
            size="sm"
            className={`h-7 text-xs px-3 ml-1 gap-1.5 transition-all ${
              applied ? "bg-green-500 hover:bg-green-600 text-white" : ""
            }`}
            onClick={onApply}
            disabled={applying || !!applied}
          >
            {applied ? (
              <><CheckCircle2 className="h-3 w-3" />Applied!</>
            ) : applying ? (
              <><Loader2 className="h-3 w-3 animate-spin" />...</>
            ) : (
              <><Sparkles className="h-3 w-3" />Use</>
            )}
          </Button>
        </div>
      </div>

      {/* Task preview */}
      {expanded && (
        <div className="border-t bg-muted/30 px-3.5 py-3 space-y-1.5">
          {template.tasks.map((task, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <span className="flex-shrink-0 h-4 w-4 rounded-full border-2 border-muted-foreground/20" />
              <span className="flex-1 text-xs">{task.title}</span>
              {task.priority && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full border font-medium ${priorityConfig[task.priority]?.badge ?? ""}`}>
                  {task.priority}
                </span>
              )}
              {(task.estimated_time ?? 0) > 0 && (
                <span className="text-[10px] text-muted-foreground flex items-center gap-0.5 bg-muted rounded px-1">
                  <Clock className="h-2.5 w-2.5" />{task.estimated_time}h
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// -- Main modal ---------------------------------------------------------------

type TabType = "available" | "personal"
type FormMode = "create" | "edit"

export function ApplyTemplateModal({ open, onClose, onSuccess }: ApplyTemplateModalProps) {
  const [tab, setTab] = useState<TabType>("available")
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(false)
  const [applying, setApplying] = useState<number | null>(null)
  const [appliedId, setAppliedId] = useState<number | null>(null)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [formMode, setFormMode] = useState<FormMode | null>(null)
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null)

  const loadTemplates = async () => {
    setLoading(true)
    try {
      const res = await workApi.getTemplates()
      if (res?.success) setTemplates(res.data ?? [])
    } catch (e) {
      console.error("Failed to load templates:", e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!open) return
    setAppliedId(null)
    setExpandedId(null)
    setFormMode(null)
    setEditingTemplate(null)
    loadTemplates()
  }, [open])

  const handleApply = async (id: number) => {
    setApplying(id)
    try {
      const res = await workApi.applyTemplate(id)
      if (res?.success) {
        setAppliedId(id)
        setTimeout(() => { onSuccess(); onClose() }, 900)
      }
    } catch (e) {
      console.error("Failed to apply:", e)
    } finally {
      setApplying(null)
    }
  }

  const handleSavePersonal = async (data: { name: string; description: string; tasks: FormTask[] }) => {
    const payload = {
      name: data.name,
      description: data.description || undefined,
      tasks: data.tasks
        .filter((t) => t.title.trim())
        .map((t) => ({
          title: t.title.trim(),
          priority: t.priority,
          estimated_time: t.estimated_time ? Number(t.estimated_time) : undefined,
          description: t.description.trim() || undefined,
        })),
    }
    if (formMode === "edit" && editingTemplate) {
      await workApi.updateTemplate(editingTemplate.id, payload)
    } else {
      await workApi.createTemplate(payload)
    }
    setFormMode(null)
    setEditingTemplate(null)
    await loadTemplates()
    setTab("personal")
  }

  const handleDeletePersonal = async (id: number) => {
    if (!(await appConfirm("Delete this personal template?"))) return
    try {
      await workApi.deleteTemplate(id)
      setTemplates((prev) => prev.filter((t) => t.id !== id))
    } catch (e) {
      console.error("Failed to delete:", e)
    }
  }

  const adminTemplates    = templates.filter((t) => !t.is_personal)
  const personalTemplates = templates.filter((t) =>  t.is_personal)
  const shownTemplates    = tab === "available" ? adminTemplates : personalTemplates
  const showForm          = tab === "personal" && formMode !== null

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg p-0 gap-0 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start gap-3 px-5 pt-5 pb-4 border-b flex-shrink-0">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <FileText className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <DialogTitle className="text-base font-semibold">Daily To-Do Templates</DialogTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Apply a template to instantly fill your today&apos;s task list
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {/* Tab bar */}
          {!showForm && (
            <div className="flex bg-muted/60 rounded-xl p-1 mb-4">
              {(["available", "personal"] as TabType[]).map((t) => {
                const count = t === "available" ? adminTemplates.length : personalTemplates.length
                return (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all ${
                      tab === t
                        ? "bg-background shadow-sm text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t === "available" ? (
                      <><Globe className="h-3.5 w-3.5" />Admin</>
                    ) : (
                      <><User className="h-3.5 w-3.5" />My Templates</>
                    )}
                    {count > 0 && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                        t === "available"
                          ? "bg-primary/15 text-primary"
                          : "bg-purple-100 text-purple-600 dark:bg-purple-900/40 dark:text-purple-400"
                      }`}>
                        {count}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )}

          {/* Content */}
          {showForm ? (
            <PersonalTemplateForm
              initial={editingTemplate}
              onSave={handleSavePersonal}
              onCancel={() => { setFormMode(null); setEditingTemplate(null) }}
            />
          ) : loading ? (
            <div className="flex flex-col items-center justify-center py-14 text-muted-foreground gap-3">
              <Loader2 className="h-7 w-7 animate-spin" />
              <p className="text-sm">Loading templates...</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* My Templates: create button */}
              {tab === "personal" && (
                <button
                  onClick={() => { setEditingTemplate(null); setFormMode("create") }}
                  className="w-full flex items-center gap-3 rounded-xl border-2 border-dashed border-muted-foreground/20 hover:border-primary/40 hover:bg-primary/5 px-4 py-3 transition-all group"
                >
                  <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 group-hover:bg-primary/20 transition-colors">
                    <Plus className="h-4 w-4 text-primary" />
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-medium text-foreground">Create My Template</p>
                    <p className="text-xs text-muted-foreground">Build your own daily routine</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground ml-auto" />
                </button>
              )}

              {shownTemplates.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <div className="h-14 w-14 rounded-2xl bg-muted mx-auto mb-4 flex items-center justify-center">
                    <FileText className="h-7 w-7 opacity-40" />
                  </div>
                  {tab === "available" ? (
                    <>
                      <p className="text-sm font-semibold">No admin templates yet</p>
                      <p className="text-xs mt-1.5 max-w-[220px] mx-auto">
                        Ask your admin to create templates under Admin &rarr; Templates &amp; Schedule
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-semibold">No personal templates yet</p>
                      <p className="text-xs mt-1.5">Create one above to build your own routine</p>
                    </>
                  )}
                </div>
              ) : (
                shownTemplates.map((t) => (
                  <TemplateCard
                    key={t.id}
                    template={t}
                    expanded={expandedId === t.id}
                    onToggleExpand={() => setExpandedId(expandedId === t.id ? null : t.id)}
                    onApply={() => handleApply(t.id)}
                    onEdit={t.is_personal ? () => { setEditingTemplate(t); setFormMode("edit") } : undefined}
                    onDelete={t.is_personal ? () => handleDeletePersonal(t.id) : undefined}
                    applying={applying === t.id}
                    applied={appliedId === t.id}
                  />
                ))
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
