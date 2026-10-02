"use client"

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Plus, Trash2, Loader2, GripVertical } from "lucide-react"
import { taskTemplatesApi } from "@/lib/admin-api"

interface Department {
  id: number
  name: string
}

interface TemplateTask {
  title: string
  priority?: "high" | "medium" | "low"
  estimated_time: string  // string for input binding, convert to number on save
  description: string
}

// Prop type — matches the API/parent shape (estimated_time is a number)
interface TemplateTaskProp {
  title: string
  priority?: "high" | "medium" | "low"
  estimated_time?: number
  description?: string
}

interface Template {
  id?: number
  name: string
  description?: string
  department_id?: number | null
  tasks: TemplateTaskProp[]
  is_active: boolean
}

interface TaskTemplateFormModalProps {
  open: boolean
  onClose: () => void
  template?: Template | null
  departments: Department[]
  onSuccess: () => void
}

const emptyTask = (): TemplateTask => ({
  title: "",
  priority: "medium",
  estimated_time: "",
  description: "",
})

export function TaskTemplateFormModal({
  open,
  onClose,
  template,
  departments,
  onSuccess,
}: TaskTemplateFormModalProps) {
  const [loading, setLoading] = useState(false)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [departmentId, setDepartmentId] = useState<string>("global")
  const [isActive, setIsActive] = useState(true)
  const [tasks, setTasks] = useState<TemplateTask[]>([emptyTask()])
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (open) {
      if (template) {
        setName(template.name ?? "")
        setDescription(template.description ?? "")
        setDepartmentId(template.department_id ? String(template.department_id) : "global")
        setIsActive(template.is_active ?? true)
        setTasks(
          template.tasks?.length
            ? template.tasks.map((t) => ({
                title: t.title ?? "",
                priority: (t.priority as TemplateTask["priority"]) ?? "medium",
                estimated_time: t.estimated_time != null ? String(t.estimated_time) : "",
                description: t.description ?? "",
              }))
            : [emptyTask()]
        )
      } else {
        setName("")
        setDescription("")
        setDepartmentId("global")
        setIsActive(true)
        setTasks([emptyTask()])
      }
      setErrors({})
    }
  }, [open, template])

  const validate = () => {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = "Template name is required"
    const validTasks = tasks.filter((t) => t.title.trim())
    if (validTasks.length === 0) e.tasks = "Add at least one task"
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSave = async () => {
    if (!validate()) return
    setLoading(true)
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        department_id: departmentId === "global" ? null : Number(departmentId),
        tasks: tasks
          .filter((t) => t.title.trim())
          .map((t) => ({
            title: t.title.trim(),
            priority: t.priority,
            estimated_time: t.estimated_time ? Number(t.estimated_time) : undefined,
            description: t.description.trim() || undefined,
          })),
        is_active: isActive,
      }

      if (template?.id) {
        await taskTemplatesApi.update(template.id, payload)
      } else {
        await taskTemplatesApi.create(payload)
      }

      onSuccess()
      onClose()
    } catch (e) {
      console.error("Failed to save template:", e)
    } finally {
      setLoading(false)
    }
  }

  const addTask = () => setTasks([...tasks, emptyTask()])

  const removeTask = (i: number) =>
    setTasks(tasks.filter((_, idx) => idx !== i))

  const updateTask = <K extends keyof TemplateTask>(i: number, field: K, value: TemplateTask[K]) => {
    setTasks(tasks.map((t, idx) => (idx === i ? { ...t, [field]: value } : t)))
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{template?.id ? "Edit Template" : "Create Template"}</DialogTitle>
          <DialogDescription>
            Define a set of recurring tasks to assign to a department or make globally available.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Name */}
          <div className="space-y-1.5">
            <Label>Template Name <span className="text-red-500">*</span></Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Developer Daily Routine"
              className={errors.name ? "border-red-500" : ""}
            />
            {errors.name && <p className="text-xs text-red-500">{errors.name}</p>}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label>Description <span className="text-xs text-muted-foreground">(optional)</span></Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description of this template…"
            />
          </div>

          {/* Department + Active toggle */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Assigned Department</Label>
              <Select value={departmentId} onValueChange={setDepartmentId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="global">🌐 All Departments (Public)</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Public = visible to all users
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <div className="flex items-center gap-3 h-9">
                <Switch checked={isActive} onCheckedChange={setIsActive} />
                <span className="text-sm">{isActive ? "Active" : "Inactive"}</span>
              </div>
            </div>
          </div>

          {/* Tasks */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Tasks <span className="text-red-500">*</span></Label>
              <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={addTask}>
                <Plus className="h-3 w-3 mr-1" />Add Task
              </Button>
            </div>
            {errors.tasks && <p className="text-xs text-red-500">{errors.tasks}</p>}

            <div className="space-y-2">
              {tasks.map((task, i) => (
                <div key={i} className="flex items-start gap-2 p-3 rounded-lg border bg-muted/30">
                  <GripVertical className="h-4 w-4 mt-2.5 text-muted-foreground/50 flex-shrink-0" />
                  
                  <div className="flex-1 grid grid-cols-1 gap-2">
                    {/* Title row */}
                    <div className="grid grid-cols-3 gap-2">
                      <Input
                        className="col-span-2 h-8 text-sm"
                        placeholder={`Task ${i + 1} title *`}
                        value={task.title}
                        onChange={(e) => updateTask(i, "title", e.target.value)}
                      />
                      <Select
                        value={task.priority ?? "medium"}
                        onValueChange={(v) => updateTask(i, "priority", v as "high" | "medium" | "low")}
                      >
                        <SelectTrigger className="h-8 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="high">🔴 High</SelectItem>
                          <SelectItem value="medium">🟡 Medium</SelectItem>
                          <SelectItem value="low">🟢 Low</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Est. time + note row */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="flex items-center gap-1.5">
                        <Input
                          className="h-7 text-xs"
                          placeholder="Hours (e.g. 0.5)"
                          type="number"
                          min="0"
                          step="0.5"
                          value={task.estimated_time}
                          onChange={(e) => updateTask(i, "estimated_time", e.target.value)}
                        />
                      </div>
                      <Input
                        className="col-span-2 h-7 text-xs"
                        placeholder="Optional note / description…"
                        value={task.description}
                        onChange={(e) => updateTask(i, "description", e.target.value)}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeTask(i)}
                    disabled={tasks.length === 1}
                    className="mt-1.5 p-1 rounded text-red-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed flex-shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving…</> : (template?.id ? "Save Changes" : "Create Template")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
