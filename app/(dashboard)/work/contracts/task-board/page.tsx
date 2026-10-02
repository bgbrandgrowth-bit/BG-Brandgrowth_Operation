"use client"

import { useState, useEffect, useCallback, Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { productionApi, type ProductionBundle } from "@/lib/production-api"
import { getPageCache, setPageCache, PAGE_KEYS } from "@/lib/page-cache"
import TaskBoardFunctionSidebar, { type TaskBoardSidebarStats } from "@/components/work/TaskBoardFunctionSidebar"
import TaskBoardPanel from "@/components/work/TaskBoardPanel"
import AddDeliverableDialog from "@/components/work/AddDeliverableDialog"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2 } from "lucide-react"

function TaskBoardContent() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const initialContractId = searchParams.get("contractId") ? Number(searchParams.get("contractId")) : null
  const rawQueue = searchParams.get("queue")
  const queueParam = (rawQueue === "inprogress" ? "in_progress" : rawQueue) || "in_progress"
  const rawView = searchParams.get("view")
  const viewParam: "kanban" | "list" = rawView === "kanban" ? "kanban" : "list"

  const [bundles, setBundles] = useState<ProductionBundle[]>(() => {
    const cached = getPageCache<{ bundles?: ProductionBundle[] }>(PAGE_KEYS.WORK_CONTRACTS)
    return cached?.bundles ?? []
  })
  const [users, setUsers] = useState<{ id: number; name: string }[]>(() => {
    const cached = getPageCache<{ users?: { id: number; name: string }[] }>(PAGE_KEYS.WORK_CONTRACTS)
    return cached?.users ?? []
  })

  // Function Menu Sidebar States
  const [sidebarStats, setSidebarStats] = useState<TaskBoardSidebarStats | null>(null)
  const [activeQueue, setActiveQueue] = useState(queueParam)
  const [activeClient, setActiveClient] = useState("")
  const [activePriority, setActivePriority] = useState("")
  const [activeAssignee, setActiveAssignee] = useState("")
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [panelRefreshKey, setPanelRefreshKey] = useState(0)

  // Add Task Modal State
  const [showAddTaskModal, setShowAddTaskModal] = useState(false)
  const [addTaskContractId, setAddTaskContractId] = useState<number | null>(initialContractId)
  const [addTaskDeliverableId, setAddTaskDeliverableId] = useState<number | null>(null)
  const [addTaskTitle, setAddTaskTitle] = useState("")
  const [addTaskType, setAddTaskType] = useState("design")
  const [addTaskPriority, setAddTaskPriority] = useState<"urgent" | "high" | "medium" | "low">("medium")
  const [addTaskDueDate, setAddTaskDueDate] = useState("")
  const [addTaskAssigneeId, setAddTaskAssigneeId] = useState("")
  const [savingTask, setSavingTask] = useState(false)

  const loadData = useCallback(async () => {
    try {
      const [bRes, uRes] = await Promise.all([
        productionApi.getBundles({ status: "active,pending,draft,completed" }),
        productionApi.getUsers({ internal: true }).catch(() => ({ data: [] })),
      ])
      const bList: ProductionBundle[] = (bRes as any).data ?? []
      const uList: { id: number; name: string }[] = ((uRes as any)?.data ?? []).map((u: any) => ({ id: u.id, name: u.name }))
      setBundles(bList)
      setUsers(uList)
      const existing = getPageCache<any>(PAGE_KEYS.WORK_CONTRACTS) || {}
      setPageCache(PAGE_KEYS.WORK_CONTRACTS, { ...existing, bundles: bList, users: uList })
    } catch {}
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const selectedBundleForAdd = bundles.find(b => b.id === addTaskContractId)
  const deliverablesForAdd = selectedBundleForAdd?.deliverables ?? []

  const handleCreateTask = async () => {
    if (!addTaskDeliverableId || !addTaskTitle.trim()) return
    setSavingTask(true)
    try {
      await productionApi.createTask(addTaskDeliverableId, {
        title: addTaskTitle.trim(),
        type: addTaskType,
        priority: addTaskPriority,
        due_date: addTaskDueDate || undefined,
        assignee_id: addTaskAssigneeId ? Number(addTaskAssigneeId) : undefined,
      })
      setShowAddTaskModal(false)
      setAddTaskTitle("")
      setAddTaskDueDate("")
      setAddTaskAssigneeId("")
      setPanelRefreshKey(k => k + 1)
    } catch (e) {
      console.error(e)
    } finally {
      setSavingTask(false)
    }
  }

  return (
    <div className="flex-1 flex h-[calc(100vh-85px)] overflow-hidden bg-[#F8FAFC]">
      {/* ── Operations & Queues Function Menu Sidebar ── */}
      <TaskBoardFunctionSidebar
        stats={sidebarStats}
        activeQueue={activeQueue}
        onSelectQueue={(q) => {
          setActiveQueue(q)
          const params = new URLSearchParams(searchParams.toString())
          if (q && q !== "in_progress") params.set("queue", q)
          else params.delete("queue")
          router.replace(`?${params.toString()}`, { scroll: false })
        }}
        activeClient={activeClient}
        onSelectClient={setActiveClient}
        activePriority={activePriority}
        onSelectPriority={setActivePriority}
        activeAssignee={activeAssignee}
        onSelectAssignee={setActiveAssignee}
        onAddTask={() => setShowAddTaskModal(true)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
      />

      {/* ── Main Task Board Panel with Side Detail Panel ── */}
      <div className="flex flex-1 overflow-hidden min-w-0">
        <TaskBoardPanel
          contractId={initialContractId}
          hideContractFilter={!!initialContractId}
          initialViewMode={viewParam}
          className="flex-1"
          initialBundles={bundles}
          initialUsers={users}
          externalQueue={activeQueue}
          externalClient={activeClient}
          externalPriority={activePriority}
          externalAssignee={activeAssignee}
          onQueueChange={(q) => {
            setActiveQueue(q)
            const params = new URLSearchParams(searchParams.toString())
            if (q && q !== "in_progress") params.set("queue", q)
            else params.delete("queue")
            router.replace(`?${params.toString()}`, { scroll: false })
          }}
          onStatsCalculated={setSidebarStats}
          onAddTaskClick={() => setShowAddTaskModal(true)}
          refreshKey={panelRefreshKey}
        />
      </div>

      {/* ── Add Task Dialog ── */}
      <Dialog open={showAddTaskModal} onOpenChange={setShowAddTaskModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Task</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            {/* Contract */}
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Contract</label>
              <Select
                value={addTaskContractId ? String(addTaskContractId) : ""}
                onValueChange={v => {
                  setAddTaskContractId(Number(v))
                  setAddTaskDeliverableId(null)
                }}
              >
                <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select contract…" /></SelectTrigger>
                <SelectContent>
                  {bundles.map(b => (
                    <SelectItem key={b.id} value={String(b.id)}>{b.client_name} — {b.package_name ?? b.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Deliverable */}
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Deliverable</label>
              <Select
                value={addTaskDeliverableId ? String(addTaskDeliverableId) : ""}
                onValueChange={v => setAddTaskDeliverableId(Number(v))}
                disabled={!addTaskContractId || deliverablesForAdd.length === 0}
              >
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue placeholder={!addTaskContractId ? "Select contract first" : deliverablesForAdd.length === 0 ? "No deliverables in contract" : "Select deliverable…"} />
                </SelectTrigger>
                <SelectContent>
                  {deliverablesForAdd.map(d => (
                    <SelectItem key={d.id} value={String(d.id)}>{d.name} ({d.type})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Title */}
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Task Title</label>
              <Input
                className="h-8 text-sm"
                placeholder="e.g. Design responsive layout mockup"
                value={addTaskTitle}
                onChange={e => setAddTaskTitle(e.target.value)}
              />
            </div>

            {/* Priority & Due Date */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Priority</label>
                <Select value={addTaskPriority} onValueChange={(v: any) => setAddTaskPriority(v)}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Due Date</label>
                <Input className="h-8 text-sm" type="date" value={addTaskDueDate} onChange={e => setAddTaskDueDate(e.target.value)} />
              </div>
            </div>

            {/* Assignee */}
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Assignee</label>
              <Select value={addTaskAssigneeId || "none"} onValueChange={v => setAddTaskAssigneeId(v === "none" ? "" : v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {users.map(u => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowAddTaskModal(false)}>Cancel</Button>
            <Button size="sm" onClick={handleCreateTask} disabled={savingTask || !addTaskDeliverableId || !addTaskTitle.trim()}>
              {savingTask && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />} Create Task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function TaskBoardPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center min-h-[50vh] text-slate-400">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-2" />
      </div>
    }>
      <TaskBoardContent />
    </Suspense>
  )
}
