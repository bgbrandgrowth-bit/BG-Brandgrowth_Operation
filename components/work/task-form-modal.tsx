"use client"

import { useEffect, useState, useRef } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup, SelectLabel } from "@/components/ui/select"
import { Loader2, Search, ChevronDown, Check } from "lucide-react"
import { workApi } from "@/lib/work-api"
import { appAlert } from "@/lib/app-dialog"
import { productionApi, type ProdTask, type ProdDeliverable } from "@/lib/production-api"
import { TaskIdBadge } from "@/components/work/TaskIdBadge"

interface Task {
  id?: number
  task_code?: string | null
  title: string
  description?: string
  project?: string
  client?: string
  priority: 'high' | 'medium' | 'low'
  status?: 'pending' | 'in-progress' | 'completed' | 'cancelled'
  estimated_time?: number
  due_date?: string
  due_time?: string
  is_completed?: boolean
  completed_at?: string
}

interface TaskFormModalProps {
  open: boolean
  onClose: () => void
  task?: Task | null
  onSuccess: (savedTask?: Task, optimisticTaskId?: number) => void | Promise<void>
  onCreateStart?: (temporaryTask: Task) => void
  onCreateFailure?: (temporaryTask: Task) => void
  defaultReference?: string
}

let refCache: { tasks: ProdTask[]; deliverables: ProdDeliverable[]; timestamp: number } | null = null

export function TaskFormModal({ open, onClose, task, onSuccess, onCreateStart, onCreateFailure, defaultReference }: TaskFormModalProps) {
  const [loading, setLoading] = useState(false)
  const [prodTasks, setProdTasks] = useState<ProdTask[]>(refCache?.tasks || [])
  const [prodDeliverables, setProdDeliverables] = useState<ProdDeliverable[]>(refCache?.deliverables || [])
  const [fetchingRefs, setFetchingRefs] = useState(false)
  const [refSearch, setRefSearch] = useState("")
  const [refOpen, setRefOpen] = useState(false)
  const [selectedRef, setSelectedRef] = useState<string>("none")
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setRefOpen(false)
      }
    }
    if (refOpen) document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [refOpen])

  const withDatePrefix = (title: string, dateStr?: string) => {
    const clean = title.trim()
    if (!clean) return clean
    if (/^\d{4}-\d{2}-\d{2}\s-\s/.test(clean)) return clean
    const dateLabel = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? dateStr
      : new Date().toISOString().split('T')[0]
    return `${dateLabel} - ${clean}`
  }
  const formatDateInput = (value?: string) => {
    if (!value) {
      return new Date().toISOString().split('T')[0]
    }
    return value.includes('T') ? value.split('T')[0] : value
  }
  const [formData, setFormData] = useState<Task>({
    title: "",
    description: "",
    project: "",
    client: "",
    priority: "medium",
    status: "pending",
    estimated_time: 0,
    due_date: new Date().toISOString().split('T')[0],
    due_time: "",
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (open) {
      let parsedRef = defaultReference || "none"
      if (task) {
        let cleanDesc = task.description || ""
        const refMatch = cleanDesc.match(/^\[Ref:\s*(deliverable:\d+|task:\d+)(?:\|([^\]]+))?\]\n?/)
        if (refMatch) {
          parsedRef = refMatch[1]
          cleanDesc = cleanDesc.replace(refMatch[0], "")
        }

        setFormData({
          title: task.title || "",
          description: cleanDesc,
          project: task.project || "",
          client: task.client || "",
          priority: task.priority || "medium",
          status: task.status || "pending",
          estimated_time: task.estimated_time || 0,
          due_date: formatDateInput(task.due_date),
          due_time: task.due_time || "",
        })
      } else {
        setFormData({
          title: "",
          description: "",
          project: "",
          client: "",
          priority: "medium",
          status: "pending",
          estimated_time: 0,
          due_date: new Date().toISOString().split('T')[0],
          due_time: "",
        })
      }
      setErrors({})
      setSelectedRef(parsedRef)
    }
  }, [open, task, defaultReference])

  useEffect(() => {
    if (open) {
      const isFresh = refCache && (Date.now() - refCache.timestamp < 300_000)
      if (isFresh && refCache) {
        setProdTasks(refCache.tasks)
        setProdDeliverables(refCache.deliverables)
        setFetchingRefs(false)
      } else {
        setFetchingRefs(true)
      }

      Promise.all([
        productionApi.getMyTasks().catch(() => ({ data: [] })),
        productionApi.getMyDeliverables(true, true).catch(() => ({ data: [] }))
      ]).then(([tasksRes, delivRes]) => {
        const tRes = (tasksRes as any)?.data || []
        const dRes = (delivRes as any)?.data || []
        refCache = { tasks: tRes, deliverables: dRes, timestamp: Date.now() }
        setProdTasks(tRes)
        setProdDeliverables(dRes)

        if (!task?.id && defaultReference && defaultReference !== "none") {
          const [type, idStr] = defaultReference.split(":")
          const id = parseInt(idStr, 10)
          
          if (type === "deliverable") {
            const d = dRes.find((x: any) => x.id === id) as any
            if (d) {
              setFormData(prev => ({
                ...prev,
                project: d.contract_title || prev.project || "",
                client: d.client_name || prev.client || ""
              }))
            }
          }
        }
      }).finally(() => {
        setFetchingRefs(false)
      })
    }
  }, [open, task?.id, defaultReference])

  const handleSelectReference = (value: string) => {
    if (!value || value === "none") return
    
    const [type, idStr] = value.split(":")
    const id = parseInt(idStr, 10)
    
    if (type === "task") {
      const t = prodTasks.find(x => x.id === id)
      if (t) {
        setFormData(prev => ({
          ...prev,
          title: prev.title || t.title,
          project: t.contract_title || t.deliverable_name || prev.project || "",
          client: t.client_name || prev.client || ""
        }))
      }
    } else if (type === "deliverable") {
      const d = prodDeliverables.find(x => x.id === id) as any
      if (d) {
        setFormData(prev => ({
          ...prev,
          title: prev.title || d.name,
          project: d.contract_title || prev.project || "",
          client: d.client_name || prev.client || ""
        }))
      }
    }
  }

  const isMentionDeliverable = refSearch.startsWith("@")
  const cleanSearch = isMentionDeliverable ? refSearch.slice(1) : refSearch

  const filteredDeliverables = prodDeliverables.filter(d => 
    d.name.toLowerCase().includes(cleanSearch.toLowerCase()) || 
    ((d as any).client_name || "").toLowerCase().includes(cleanSearch.toLowerCase())
  )
  const filteredTasks = isMentionDeliverable 
    ? [] 
    : prodTasks.filter(t => 
        t.title.toLowerCase().includes(cleanSearch.toLowerCase()) ||
        ((t as any).client_name || "").toLowerCase().includes(cleanSearch.toLowerCase())
      )

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.title?.trim()) {
      newErrors.title = "Task title is required"
    }

    if (!formData.priority) {
      newErrors.priority = "Priority is required"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleChange = (field: keyof Task, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev }
        delete newErrors[field]
        return newErrors
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      return
    }

    setLoading(true)
    let temporaryTask: Task | undefined

    try {
      const normalizedDueDate = formatDateInput(formData.due_date)
      const finalTitle = task?.id
        ? formData.title
        : withDatePrefix(formData.title, normalizedDueDate)

      let refName = ""
      if (selectedRef.startsWith("deliverable:")) {
        const id = parseInt(selectedRef.split(":")[1])
        refName = prodDeliverables.find(x => x.id === id)?.name || ""
      } else if (selectedRef.startsWith("task:")) {
        const id = parseInt(selectedRef.split(":")[1])
        refName = prodTasks.find(x => x.id === id)?.title || ""
      }

      const finalDescription = selectedRef !== "none"
        ? `[Ref: ${selectedRef}${refName ? "|" + refName : ""}]\n${formData.description || ""}`.trim()
        : formData.description

      const submitData = {
        title: finalTitle,
        description: finalDescription,
        project: formData.project,
        client: formData.client,
        priority: formData.priority,
        estimated_time: formData.estimated_time || undefined,
        due_date: normalizedDueDate || undefined,
        due_time: formData.due_time || undefined,
      }

      if (task?.id && task.id > 0) {
        await workApi.updateTask(task.id, submitData)
        await onSuccess()
        onClose()
      } else {
        const temporaryTask: Task = {
          ...submitData,
          id: task?.id && task.id < 0 ? task.id : -Date.now(),
          status: "pending" as const,
          is_completed: false,
        }

        // Instant 0ms response: Close modal and add to UI optimistically
        if (onCreateStart) {
          onCreateStart(temporaryTask)
        }
        onClose()

        // Background network call
        workApi.createTask(submitData)
          .then(async (response) => {
            if (!response.success) {
              throw new Error(response.message || "Failed to create task")
            }
            refCache = null
            await onSuccess(response.data, temporaryTask.id)
          })
          .catch((error: any) => {
            console.error('Background task creation error:', error)
            if (onCreateFailure) {
              onCreateFailure(temporaryTask)
            }
            appAlert(error.message || 'Failed to save task to server')
          })
      }
    } catch (error: any) {
      console.error('Failed to save task:', error)
      if ((!task?.id || task.id <= 0) && temporaryTask) {
        onCreateFailure?.(temporaryTask)
      }
      if (error.errors) {
        setErrors(error.errors)
      } else {
        await appAlert(error.message || 'Failed to save task')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2">
          <DialogTitle className="flex items-center gap-2">
            {task?.id ? (
              <>
                <TaskIdBadge id={task.id} taskCode={task.task_code} size="sm" />
                <span>Edit Task</span>
              </>
            ) : (
              <span>Create New Task</span>
            )}
          </DialogTitle>
          <DialogDescription>
            {task?.id ? 'Update the task details below' : 'Add a new task to your day'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            <div className="space-y-2 mb-4" ref={dropdownRef}>
              <Label>Reference Task / Deliverable (Optional)</Label>
              <div className="relative">
                 <button
                   type="button"
                   onClick={() => setRefOpen(!refOpen)}
                   className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                 >
                   <span className="truncate">
                      {fetchingRefs ? "Loading..." : selectedRef === "none" ? "Select to pre-fill details" : (
                        selectedRef.startsWith("deliverable:") 
                          ? `[Deliverable] ${prodDeliverables.find(d => d.id === parseInt(selectedRef.split(":")[1]))?.name || ''}`
                          : `[Task] ${prodTasks.find(t => t.id === parseInt(selectedRef.split(":")[1]))?.title || ''}`
                      )}
                   </span>
                   <ChevronDown className="h-4 w-4 opacity-50" />
                 </button>
                 
                 {refOpen && (
                   <div className="absolute top-full left-0 z-50 mt-1 w-full rounded-md border bg-popover text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95">
                     <div className="p-2 border-b">
                       <div className="relative">
                         <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                         <Input 
                           autoFocus
                           placeholder="Search... (type @ for deliverables)" 
                           value={refSearch}
                           onChange={e => setRefSearch(e.target.value)}
                           className="pl-8 h-9"
                         />
                       </div>
                     </div>
                     <div className="max-h-60 overflow-y-auto p-1">
                       <button
                         type="button"
                         onClick={() => { setSelectedRef("none"); handleSelectReference("none"); setRefOpen(false); setRefSearch(""); }}
                         className="relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none hover:bg-accent hover:text-accent-foreground"
                       >
                         {selectedRef === "none" && <Check className="absolute left-2 h-4 w-4" />}
                         -- None --
                       </button>

                       {filteredDeliverables.length > 0 && (
                         <div className="mt-2">
                           <div className="py-1.5 pl-8 pr-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">My Deliverables</div>
                           {filteredDeliverables.map(d => {
                             const isSelected = selectedRef === `deliverable:${d.id}`
                             return (
                               <button
                                 key={`deliverable-${d.id}`}
                                 type="button"
                                 onClick={() => {
                                   setSelectedRef(`deliverable:${d.id}`)
                                   handleSelectReference(`deliverable:${d.id}`)
                                   setRefOpen(false)
                                   setRefSearch("")
                                 }}
                                 className="relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none hover:bg-accent hover:text-accent-foreground text-left"
                               >
                                 {isSelected && <Check className="absolute left-2 h-4 w-4" />}
                                 <span className="truncate block font-medium">{d.name} <span className="font-normal text-xs text-muted-foreground">({(d as any).client_name || 'No client'})</span></span>
                               </button>
                             )
                           })}
                         </div>
                       )}

                       {filteredTasks.length > 0 && (
                         <div className="mt-2 text-left">
                           <div className="py-1.5 pl-8 pr-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">My Tasks</div>
                           {filteredTasks.map(t => {
                             const isSelected = selectedRef === `task:${t.id}`
                             return (
                               <button
                                 key={`task-${t.id}`}
                                 type="button"
                                 onClick={() => {
                                   setSelectedRef(`task:${t.id}`)
                                   handleSelectReference(`task:${t.id}`)
                                   setRefOpen(false)
                                   setRefSearch("")
                                 }}
                                 className="relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none hover:bg-accent hover:text-accent-foreground text-left"
                               >
                                 {isSelected && <Check className="absolute left-2 h-4 w-4" />}
                                 <span className="truncate block font-medium">{t.title} <span className="font-normal text-xs text-muted-foreground">({(t as any).client_name || 'No client'})</span></span>
                               </button>
                             )
                           })}
                         </div>
                       )}

                       {filteredDeliverables.length === 0 && filteredTasks.length === 0 && (
                         <div className="py-4 text-center text-sm text-muted-foreground">
                           No results found.
                         </div>
                       )}
                     </div>
                   </div>
                 )}
              </div>
            </div>

          <div className="space-y-2">
            <Label htmlFor="title">
              Task Title <span className="text-red-500">*</span>
            </Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => handleChange('title', e.target.value)}
              placeholder="Enter task title"
              className={errors.title ? 'border-red-500' : ''}
            />
            {errors.title && <p className="text-sm text-red-500">{errors.title}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => handleChange('description', e.target.value)}
              placeholder="Enter task description"
              rows={3}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="project">Project</Label>
              <Input
                id="project"
                value={formData.project}
                onChange={(e) => handleChange('project', e.target.value)}
                placeholder="Project name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="client">Client</Label>
              <Input
                id="client"
                value={formData.client}
                onChange={(e) => handleChange('client', e.target.value)}
                placeholder="Client name"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="priority">
                Priority <span className="text-red-500">*</span>
              </Label>
              <Select value={formData.priority} onValueChange={(value) => handleChange('priority', value)}>
                <SelectTrigger className={errors.priority ? 'border-red-500' : ''}>
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
              {errors.priority && <p className="text-sm text-red-500">{errors.priority}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="estimated_time">Estimated Time (hours)</Label>
              <Input
                id="estimated_time"
                type="number"
                step="0.5"
                min="0"
                value={formData.estimated_time}
                onChange={(e) => handleChange('estimated_time', parseFloat(e.target.value))}
                placeholder="2.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="due_date">Due Date</Label>
              <Input
                id="due_date"
                type="date"
                value={formData.due_date}
                onChange={(e) => handleChange('due_date', e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="due_time">Due Time</Label>
              <Input
                id="due_time"
                type="time"
                value={formData.due_time}
                onChange={(e) => handleChange('due_time', e.target.value)}
              />
            </div>
          </div>

          </div>

          <DialogFooter className="p-6 pt-4 border-t bg-slate-50 sm:rounded-b-lg">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {task?.id ? 'Update Task' : 'Create Task'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
