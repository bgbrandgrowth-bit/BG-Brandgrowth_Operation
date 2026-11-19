import React from "react"
import {
  FileText,
  User,
  Target,
  CheckCircle2,
  Circle,
  Plus,
  Pencil,
  Trash2,
  Layers,
  Loader2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { ProdTask, TaskStatus, TaskAttachment } from "@/lib/production-api"
import { normalizeTaskStatus } from "@/lib/work-status"
import type { MyDeliverable, DeliverableSummary, ParsedFormField } from "./types"
import { STATUS_BADGE, PRIORITY_BADGE, NEXT_ACTION } from "./types"
import {
  formatDate,
  formatStatusLabel,
  checklistCounts,
  isOverdue,
  getOverdueDays,
  isDueToday,
  isDueSoon,
  renderTextWithClickableLinks,
  stripScriptHeader,
  TaskIdBadge,
  DeliverableIdBadge,
} from "./utils"

export interface DeliverableCenterPanelProps {
  selectedDeliverable: MyDeliverable | null
  selectedDeliverableUiStatus: { key: string; label: string } | null
  selectedDeliverableSummary: DeliverableSummary | null
  uniqueTaskAssignees: string[]
  selectedTasks: ProdTask[]
  selectedTask: ProdTask | null
  user: any
  staffUsers: { id: number; name: string }[]
  showNewTaskInput: boolean
  setShowNewTaskInput: React.Dispatch<React.SetStateAction<boolean>>
  newTaskTitle: string
  setNewTaskTitle: (val: string) => void
  newTaskDueDate: string
  setNewTaskDueDate: (val: string) => void
  newTaskAssigneeId: string
  setNewTaskAssigneeId: (val: string) => void
  onAddTask: (deliverableId: number, title: string, dueDate: string, assigneeId: string) => Promise<void>
  editingTaskId: number | null
  setEditingTaskId: (id: number | null) => void
  editingTaskTitle: string
  setEditingTaskTitle: (title: string) => void
  onEditTask: (task: ProdTask, title: string) => Promise<void>
  pendingDeleteTaskId: number | null
  setPendingDeleteTaskId: (id: number | null) => void
  onDeleteTask: (task: ProdTask) => Promise<void>
  onSelectTask: (taskId: number) => void
  onStatusChange: (taskId: number, status: TaskStatus) => Promise<void>
  canManageTask: (task: ProdTask) => boolean
  renderTaskActions: (task: ProdTask) => React.ReactNode
  onOpenTodoModal: () => void
  onOpenRequestDetailWindow: (deliverable: MyDeliverable) => void
  onOpenScriptEditor: (initialText: string, noteId?: number | null) => void
  centreTab: "tasks" | "scripts"
  setCentreTab: (tab: "tasks" | "scripts") => void
  deliverableNotes: TaskAttachment[]
  noteContents: Record<number, string>
  loadingNotes: boolean
  hasScriptFallback: boolean
  fallbackScriptFromRequestNotes: string
  requestFormFields: ParsedFormField[]
  onDeleteNote: (noteId: number) => Promise<void>
  showNewSubtaskInput?: boolean
  setShowNewSubtaskInput?: React.Dispatch<React.SetStateAction<boolean>>
  newSubtaskTitle?: string
  setNewSubtaskTitle?: (val: string) => void
  onAddSubtask?: (taskId: number, title: string) => Promise<void>
  onToggleSubtask?: (taskId: number, subtaskId: number, currentDone: boolean) => Promise<void>
  editingSubtaskId?: number | null
  setEditingSubtaskId?: (id: number | null) => void
  editingSubtaskTitle?: string
  setEditingSubtaskTitle?: (val: string) => void
  onEditSubtask?: (subtaskId: number, oldTitle: string, newTitle: string) => Promise<void>
  pendingDeleteSubtaskId?: number | null
  setPendingDeleteSubtaskId?: (id: number | null) => void
  onDeleteSubtask?: (subtaskId: number) => Promise<void>
  savingSubtasks?: Record<number, boolean>
}

export const DeliverableCenterPanel = React.memo(function DeliverableCenterPanel({
  selectedDeliverable,
  selectedDeliverableUiStatus,
  selectedDeliverableSummary,
  uniqueTaskAssignees,
  selectedTasks,
  selectedTask,
  user,
  staffUsers,
  showNewTaskInput,
  setShowNewTaskInput,
  newTaskTitle,
  setNewTaskTitle,
  newTaskDueDate,
  setNewTaskDueDate,
  newTaskAssigneeId,
  setNewTaskAssigneeId,
  onAddTask,
  editingTaskId,
  setEditingTaskId,
  editingTaskTitle,
  setEditingTaskTitle,
  onEditTask,
  pendingDeleteTaskId,
  setPendingDeleteTaskId,
  onDeleteTask,
  onSelectTask,
  onStatusChange,
  canManageTask,
  renderTaskActions,
  onOpenTodoModal,
  onOpenRequestDetailWindow,
  onOpenScriptEditor,
  centreTab,
  setCentreTab,
  deliverableNotes,
  noteContents,
  loadingNotes,
  hasScriptFallback,
  fallbackScriptFromRequestNotes,
  requestFormFields,
  onDeleteNote,
  showNewSubtaskInput,
  setShowNewSubtaskInput,
  newSubtaskTitle,
  setNewSubtaskTitle,
  onAddSubtask,
  onToggleSubtask,
  editingSubtaskId,
  setEditingSubtaskId,
  editingSubtaskTitle,
  setEditingSubtaskTitle,
  onEditSubtask,
  pendingDeleteSubtaskId,
  setPendingDeleteSubtaskId,
  onDeleteSubtask,
  savingSubtasks,
}: DeliverableCenterPanelProps) {
  if (!selectedDeliverable) {
    return (
      <section className="min-h-0 bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col shadow-sm">
        <div className="flex-1 flex items-center justify-center text-sm text-gray-400">Select a deliverable</div>
      </section>
    )
  }

  return (
    <section className="min-h-0 bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col shadow-sm overflow-y-auto custom-scrollbar max-h-[calc(100vh-170px)]">
      <div className="pb-3 border-b border-gray-100">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => onOpenRequestDetailWindow(selectedDeliverable)}
                className="text-sm font-bold text-gray-900 hover:text-blue-700 underline-offset-2 hover:underline cursor-pointer"
                title="Open request detail window"
              >
                #{selectedDeliverable.id} - {selectedDeliverable.name}
              </button>
              <span className="text-[11px] font-semibold text-red-600">Due: {formatDate(selectedDeliverable.due_date)}</span>
            </div>
            <p className="text-[11px] text-gray-400">{selectedDeliverable.contract_title} • {selectedDeliverable.client_name}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={cn("text-[10px] px-2 py-0.5 rounded-full border font-semibold", STATUS_BADGE[selectedDeliverableUiStatus?.key ?? "pending"] ?? STATUS_BADGE.pending)}>
              {selectedDeliverableUiStatus?.label ?? "Pending"}
            </span>
            {selectedDeliverableSummary?.atRisk && selectedDeliverableUiStatus?.key === "active" && (
              <span className="text-[10px] px-2 py-0.5 rounded-full border border-orange-200 bg-orange-50 text-orange-700 font-semibold">At Risk</span>
            )}
            <span className="text-[10px] text-slate-500">Open {selectedDeliverableSummary?.openTasks ?? 0}/{selectedDeliverableSummary?.totalTasks ?? 0}</span>
            {(selectedDeliverableSummary?.overdueTasks ?? 0) > 0 && (
              <span className="text-[10px] font-semibold text-red-700">Late {selectedDeliverableSummary?.overdueTasks}</span>
            )}
            <Button size="sm" variant="outline" className="h-7 text-[11px] px-2 cursor-pointer" onClick={() => setShowNewTaskInput(v => !v)}>
              <Plus className="w-3.5 h-3.5 mr-1" /> Task
            </Button>
            <Button size="sm" variant="outline" className="h-7 text-[11px] px-2 cursor-pointer" onClick={onOpenTodoModal}>
              <Plus className="w-3.5 h-3.5 mr-1" /> To-Do
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-[11px] px-2 border-sky-300 text-sky-700 hover:bg-sky-50 cursor-pointer"
              onClick={() => {
                const initial = selectedDeliverable?.request_notes || selectedDeliverable?.notes || selectedDeliverable?.carry_over_note || ""
                onOpenScriptEditor(initial)
                setCentreTab("scripts")
              }}
            >
              <FileText className="w-3.5 h-3.5 mr-1" /> Script
            </Button>
          </div>
        </div>

        {/* ── Deliverable Context, People & Client Request Information ── */}
        <div className="mt-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5 shadow-2xs space-y-3">
          {/* Badges Line */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
            {/* Deliverable ID */}
            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-slate-200/90 shadow-2xs">
              <Layers className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Deliverable ID:</span>
              <DeliverableIdBadge id={selectedDeliverable.id} size="xs" showCopyIcon={true} />
            </div>

            {/* Deliverable Handler */}
            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-blue-200/80 shadow-2xs">
              <User className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="text-[10px] uppercase font-bold text-blue-700 tracking-wider">Deliverable Handler:</span>
              <span className="font-semibold text-slate-800">
                {selectedDeliverable.assigned_to_name || selectedDeliverable.assigned_team || "Unassigned"}
              </span>
              {selectedDeliverable.assigned_by_name && (
                <span className="text-[10px] text-slate-400 font-normal">(by {selectedDeliverable.assigned_by_name})</span>
              )}
            </div>

            {/* Requested By */}
            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-purple-200/80 shadow-2xs">
              <Target className="w-3.5 h-3.5 text-purple-600 shrink-0" />
              <span className="text-[10px] uppercase font-bold text-purple-700 tracking-wider">From / Requested By:</span>
              <span className="font-semibold text-slate-800">
                {selectedDeliverable.requested_by_name || selectedDeliverable.client_name || "Client Portal"}
              </span>
            </div>

            {/* Task Assignees List */}
            {uniqueTaskAssignees.length > 0 && (
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-amber-200/80 shadow-2xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="text-[10px] uppercase font-bold text-amber-700 tracking-wider">Task Assignees:</span>
                <div className="flex items-center gap-1 flex-wrap">
                  {uniqueTaskAssignees.map(name => (
                    <span key={name} className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-bold">
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Deliverable Caption & Detailed Instructions Box */}
          <div className="bg-white border border-slate-200 rounded-lg p-3 text-xs space-y-2 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
              <div className="flex items-center gap-1.5 text-slate-900 font-bold text-xs">
                <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Deliverable Caption & Instructions</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const text = selectedDeliverable.request_notes || selectedDeliverable.notes || selectedDeliverable.name || ""
                    navigator.clipboard.writeText(text)
                    alert("Caption copied to clipboard!")
                  }}
                  className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-[10px] font-bold transition-colors cursor-pointer"
                  title="Copy Caption & Details to clipboard"
                >
                  📋 Copy Caption
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const initial = selectedDeliverable?.request_notes || selectedDeliverable?.notes || selectedDeliverable?.name || ""
                    onOpenScriptEditor(initial)
                    setCentreTab("scripts")
                  }}
                  className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold transition-colors cursor-pointer"
                >
                  ✏️ Edit / Add Script
                </button>
                <button
                  type="button"
                  onClick={() => onOpenRequestDetailWindow(selectedDeliverable)}
                  className="text-[11px] font-bold text-blue-600 hover:text-blue-800 underline cursor-pointer"
                >
                  View Form →
                </button>
              </div>
            </div>

            {selectedDeliverable.request_notes || selectedDeliverable.notes || selectedDeliverable.carry_over_note ? (
              <div className="text-xs text-slate-800 leading-relaxed font-sans whitespace-pre-wrap pl-3 border-l-3 border-blue-500 bg-slate-50/70 p-2.5 rounded-r-md max-h-36 overflow-y-auto custom-scrollbar">
                {renderTextWithClickableLinks(selectedDeliverable.request_notes || selectedDeliverable.notes || selectedDeliverable.carry_over_note || "")}
              </div>
            ) : (
              <div className="bg-slate-50/90 p-2.5 rounded-lg border border-slate-200 text-slate-800 text-xs space-y-1">
                <p className="font-semibold text-slate-900">Caption / Topic:</p>
                <p className="text-slate-800 italic bg-white p-2 rounded border border-slate-200">
                  «{selectedDeliverable.name}»
                </p>
                <p className="text-[10px] text-slate-500 pt-0.5">
                  (Click &quot;✏️ Edit / Add Script&quot; above to add full captions, descriptions, or scripts for this deliverable.)
                </p>
              </div>
            )}
          </div>
        </div>

        {showNewTaskInput && (
          <div className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
            <input
              value={newTaskTitle}
              onChange={e => setNewTaskTitle(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  void onAddTask(selectedDeliverable.id, newTaskTitle, newTaskDueDate, newTaskAssigneeId)
                }
                if (e.key === "Escape") {
                  e.preventDefault()
                  setShowNewTaskInput(false)
                  setNewTaskTitle("")
                  setNewTaskDueDate("")
                  setNewTaskAssigneeId("")
                }
              }}
              autoFocus
              placeholder="Type new task title..."
              className="h-8 w-full rounded-md border border-gray-200 px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-100 bg-white"
            />
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-gray-500 font-medium">Due Date:</span>
                <input
                  type="date"
                  value={newTaskDueDate}
                  onChange={e => setNewTaskDueDate(e.target.value)}
                  className="h-7 text-xs border border-gray-200 rounded px-1.5 focus:outline-none focus:ring-1 focus:ring-blue-300 bg-white"
                />
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-gray-500 font-medium">Assignee:</span>
                <Select value={newTaskAssigneeId || "unassigned"} onValueChange={setNewTaskAssigneeId}>
                  <SelectTrigger className="h-7 text-xs w-32 bg-white">
                    <SelectValue placeholder="Unassigned" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {staffUsers.map(u => (
                      <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="ml-auto flex items-center gap-1.5">
                <Button
                  size="sm"
                  className="h-7 text-[11px] cursor-pointer"
                  onClick={() => onAddTask(selectedDeliverable.id, newTaskTitle, newTaskDueDate, newTaskAssigneeId)}
                >
                  Add Task
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-[11px] cursor-pointer"
                  onClick={() => {
                    setShowNewTaskInput(false)
                    setNewTaskTitle("")
                    setNewTaskDueDate("")
                    setNewTaskAssigneeId("")
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Centre-panel tab bar */}
      <div className="flex items-center gap-1 mt-2 mb-2 border-b border-gray-100 pb-1 shrink-0">
        <button
          onClick={() => setCentreTab("tasks")}
          className={cn(
            "text-[11px] font-semibold px-3 py-1 rounded-t transition-colors cursor-pointer",
            centreTab === "tasks"
              ? "bg-blue-50 text-blue-700 border-b-2 border-blue-500"
              : "text-gray-500 hover:text-gray-700"
          )}
        >
          Tasks{selectedTasks.length > 0 && ` (${selectedTasks.length})`}
        </button>
        <button
          onClick={() => setCentreTab("scripts")}
          className={cn(
            "text-[11px] font-semibold px-3 py-1 rounded-t transition-colors flex items-center gap-1 cursor-pointer",
            centreTab === "scripts"
              ? "bg-sky-50 text-sky-700 border-b-2 border-sky-500"
              : "text-gray-500 hover:text-gray-700"
          )}
        >
          <FileText className="w-3 h-3" />
          Scripts{deliverableNotes.length > 0 && ` (${deliverableNotes.length})`}
        </button>
      </div>

      {centreTab === "tasks" && (
        <div className="flex-1 min-h-[380px] grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {/* ── Left Column: Deliverable Tasks ──────────────── */}
          <div className="flex flex-col min-h-0 border border-slate-200 rounded-lg p-2.5 bg-slate-50/40 shadow-inner">
            <div className="flex items-center justify-between px-2.5 py-1.5 mb-2 border-b border-slate-200 bg-slate-100/90 rounded-md shrink-0">
              <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                Deliverable Tasks ({selectedTasks.length})
              </span>
              <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                ↕ Scroll to view all tasks
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-1.5 pr-1 divide-y divide-gray-100">
              {selectedTasks.length === 0 && (
                <p className="text-xs text-gray-400 text-center py-8">No tasks in this deliverable</p>
              )}
              {selectedTasks.map(t => {
                const taskStatus = normalizeTaskStatus(t.status)
                const action = NEXT_ACTION[taskStatus as TaskStatus]
                const selected = selectedTask?.id === t.id
                const { total: checklistTotal, done: checklistDone } = checklistCounts(t)
                const blockedDone = action?.next === "completed" && checklistTotal > 0 && checklistDone < checklistTotal
                const isAssignedToOther = !!t.assignee_id && Number(t.assignee_id) !== Number(user?.id)
                const readOnlyTask = isAssignedToOther || !canManageTask(t)
                return (
                  <div
                    key={t.id}
                    className={cn(
                      "px-2.5 py-2.5 rounded-lg my-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-200 transition-colors",
                      selected
                        ? (readOnlyTask ? "bg-red-50 ring-1 ring-red-200" : "bg-blue-50/90 ring-1 ring-blue-300 shadow-xs")
                        : (readOnlyTask ? "hover:bg-red-50/70" : "hover:bg-white bg-white/70 border border-slate-100")
                    )}
                    onClick={() => onSelectTask(t.id)}
                    tabIndex={0}
                    role="button"
                    aria-label={`Open task ${t.title}`}
                    onKeyDown={e => {
                      if (e.target !== e.currentTarget) return
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        onSelectTask(t.id)
                      }
                    }}
                  >
                    <div className="flex items-start gap-2.5">
                      <button
                        className="mt-0.5 cursor-pointer shrink-0"
                        onClick={e => {
                          e.stopPropagation()
                          if (action) onStatusChange(t.id, action.next)
                        }}
                        disabled={!action || blockedDone || readOnlyTask}
                        aria-label={action ? `${action.label} task ${t.title}` : `Task ${t.title} status ${formatStatusLabel(t.status)}`}
                        title={blockedDone ? "Complete all checklist items before marking done" : readOnlyTask ? "This task is assigned to another user" : undefined}
                      >
                        {taskStatus === "completed"
                          ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          : <Circle className="w-4 h-4 text-gray-300" />}
                      </button>

                      <div className="min-w-0 flex-1">
                        {editingTaskId === t.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              value={editingTaskTitle}
                              onChange={e => setEditingTaskTitle(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === "Enter") {
                                  e.preventDefault()
                                  void onEditTask(t, editingTaskTitle)
                                }
                                if (e.key === "Escape") {
                                  e.preventDefault()
                                  setEditingTaskId(null)
                                  setEditingTaskTitle("")
                                }
                              }}
                              autoFocus
                              className="h-7 flex-1 rounded-md border border-gray-200 px-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-100"
                            />
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <TaskIdBadge id={t.id} taskCode={t.task_code} />
                            <p className={cn(
                              "text-xs font-semibold truncate",
                              taskStatus === "completed"
                                ? "text-gray-400 line-through"
                                : readOnlyTask
                                  ? "text-red-700"
                                  : selected ? "text-blue-900 font-bold" : "text-gray-800"
                            )}>{t.title}</p>
                          </div>
                        )}
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          <span className={cn("text-[9px] px-1.5 py-0.5 rounded-full border font-semibold", PRIORITY_BADGE[t.priority] ?? PRIORITY_BADGE.medium)}>
                            {t.priority}
                          </span>
                          <span className={cn("text-[9px] px-1.5 py-0.5 rounded-full border", STATUS_BADGE[taskStatus] ?? STATUS_BADGE.pending)}>
                            {formatStatusLabel(taskStatus)}
                          </span>
                          <span className="text-[10px] text-gray-500 font-medium">{checklistDone}/{checklistTotal} checklist</span>
                          {t.assignee_name ? (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-semibold inline-flex items-center gap-1">
                              <User className="w-2.5 h-2.5" /> {t.assignee_name}
                            </span>
                          ) : (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                              Unassigned
                            </span>
                          )}
                          {isOverdue(t.due_date, t.status) && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200 font-semibold">⚠ Overdue ({getOverdueDays(t.due_date)}d)</span>
                          )}
                          {!isOverdue(t.due_date, t.status) && isDueToday(t.due_date, t.status) && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-300 font-semibold">Due Today</span>
                          )}
                          {!isOverdue(t.due_date, t.status) && !isDueToday(t.due_date, t.status) && isDueSoon(t.due_date, t.status, 3) && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-yellow-50 text-yellow-700 border border-yellow-200 font-semibold">Due Soon</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {renderTaskActions(t)}
                        {canManageTask(t) && (
                          <>
                            <button
                              onClick={e => {
                                e.stopPropagation()
                                setEditingTaskId(t.id)
                                setEditingTaskTitle(t.title)
                              }}
                              className="h-6 w-6 inline-flex items-center justify-center rounded-md border border-gray-200 text-gray-500 hover:text-blue-700 hover:border-blue-200 cursor-pointer"
                              title="Edit task"
                              aria-label={`Edit task ${t.title}`}
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              onClick={e => {
                                e.stopPropagation()
                                setPendingDeleteTaskId(t.id)
                              }}
                              className="h-6 w-6 inline-flex items-center justify-center rounded-md border border-gray-200 text-gray-500 hover:text-red-600 hover:border-red-200 cursor-pointer"
                              title="Delete task"
                              aria-label={`Delete task ${t.title}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {pendingDeleteTaskId === t.id && (
                      <div className="mt-1.5 flex items-center gap-1.5 justify-end border-t border-red-100 pt-1.5">
                        <span className="text-[10px] text-red-600">Delete this task?</span>
                        <button
                          onClick={e => {
                            e.stopPropagation()
                            onDeleteTask(t)
                          }}
                          className="text-[10px] px-2 py-1 rounded-md border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          Yes
                        </button>
                        <button
                          onClick={e => {
                            e.stopPropagation()
                            setPendingDeleteTaskId(null)
                          }}
                          className="text-[10px] px-2 py-1 rounded-md border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* ── Right Column: Checklist for Selected Task ───── */}
          <div className="flex flex-col min-h-0 border border-slate-200 rounded-lg p-3 bg-white shadow-sm">
            <div className="flex items-center justify-between px-1 py-1 mb-2 border-b border-gray-100 pb-2 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <p className="text-xs font-bold text-gray-800">Checklist</p>
                {selectedTask && (
                  <span className="text-[10px] text-gray-400 truncate max-w-[120px]" title={selectedTask.title}>
                    ({selectedTask.title})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {selectedTask && (
                  <span className="text-[10px] font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                    {checklistCounts(selectedTask).done}/{checklistCounts(selectedTask).total}
                  </span>
                )}
                {selectedTask && canManageTask(selectedTask) && setShowNewSubtaskInput && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-[11px] px-2.5 cursor-pointer font-medium text-blue-700 border-blue-200 hover:bg-blue-50"
                    onClick={() => setShowNewSubtaskInput(v => !v)}
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> Item
                  </Button>
                )}
              </div>
            </div>

            {!selectedTask ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-gray-400">
                <Layers className="w-8 h-8 text-gray-200 mb-1.5" />
                <p className="text-xs font-medium">Select a task on the left to see its checklist</p>
              </div>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col">
                {canManageTask(selectedTask) && showNewSubtaskInput && onAddSubtask && setNewSubtaskTitle && setShowNewSubtaskInput && (
                  <div className="mb-2.5 flex items-center gap-2 shrink-0">
                    <input
                      value={newSubtaskTitle ?? ""}
                      onChange={e => setNewSubtaskTitle(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          void onAddSubtask(selectedTask.id, newSubtaskTitle ?? "")
                        }
                        if (e.key === "Escape") {
                          e.preventDefault()
                          setShowNewSubtaskInput(false)
                          setNewSubtaskTitle("")
                        }
                      }}
                      autoFocus
                      placeholder="Type new checklist item..."
                      className="h-8 flex-1 rounded-md border border-gray-200 px-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-100 bg-white"
                    />
                    <Button
                      size="sm"
                      className="h-8 text-[11px] cursor-pointer"
                      onClick={() => onAddSubtask(selectedTask.id, newSubtaskTitle ?? "")}
                    >
                      Add
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-[11px] cursor-pointer"
                      onClick={() => {
                        setShowNewSubtaskInput(false)
                        setNewSubtaskTitle("")
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                )}

                {(selectedTask.subtasks ?? []).length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-gray-400">
                    <p className="text-xs">No checklist items yet.</p>
                    {canManageTask(selectedTask) && setShowNewSubtaskInput && (
                      <button
                        type="button"
                        onClick={() => setShowNewSubtaskInput(true)}
                        className="text-[11px] text-blue-600 hover:underline mt-1 cursor-pointer font-medium"
                      >
                        + Add first checklist item
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 space-y-1.5">
                    {(selectedTask.subtasks ?? []).map((sub: any) => {
                      const isDone = sub.completed === true || (sub as any).completed === 1 || (sub as any).status === "completed"
                      const canManage = (() => {
                        if (!user) return false
                        if (sub.assignee_id && Number(sub.assignee_id) !== Number(user.id)) return false
                        if (sub.assignee_id && Number(sub.assignee_id) === Number(user.id)) return true
                        return canManageTask(selectedTask)
                      })()
                      const isSavingThis = !!(savingSubtasks?.[sub.id])
                      return (
                        <div
                          key={sub.id}
                          className="w-full px-2.5 py-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50/80 flex items-center justify-between gap-2 transition-colors shadow-2xs"
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <button
                              type="button"
                              disabled={!canManage || isSavingThis}
                              onClick={e => {
                                e.stopPropagation()
                                if (canManage && !isSavingThis && onToggleSubtask) {
                                  void onToggleSubtask(selectedTask.id, sub.id, isDone)
                                }
                              }}
                              className={cn(
                                "inline-flex items-center justify-center p-0.5 shrink-0 transition-transform",
                                canManage && !isSavingThis ? "cursor-pointer active:scale-90" : "cursor-not-allowed opacity-60"
                              )}
                              title={
                                isSavingThis
                                  ? "Saving..."
                                  : !canManage
                                  ? "Only the task assignee can complete this item"
                                  : isDone
                                  ? "Mark incomplete"
                                  : "Mark complete"
                              }
                              aria-label={`${isDone ? "Mark incomplete" : "Mark complete"} checklist item ${sub.title}`}
                            >
                              {isSavingThis ? (
                                <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
                              ) : isDone ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 transition-colors" />
                              ) : (
                                <Circle className="w-4 h-4 text-gray-300 hover:text-gray-400 transition-colors" />
                              )}
                            </button>
                            {editingSubtaskId === sub.id && setEditingSubtaskTitle && onEditSubtask && setEditingSubtaskId ? (
                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                <input
                                  value={editingSubtaskTitle ?? ""}
                                  onChange={e => setEditingSubtaskTitle(e.target.value)}
                                  onKeyDown={e => {
                                    if (e.key === "Enter") {
                                      e.preventDefault()
                                      void onEditSubtask(sub.id, sub.title, editingSubtaskTitle ?? "")
                                    }
                                    if (e.key === "Escape") {
                                      e.preventDefault()
                                      setEditingSubtaskId(null)
                                      setEditingSubtaskTitle("")
                                    }
                                  }}
                                  autoFocus
                                  className="h-6 flex-1 rounded-md border border-gray-200 px-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-300"
                                />
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation()
                                    onEditSubtask(sub.id, sub.title, editingSubtaskTitle ?? "")
                                  }}
                                  className="text-[10px] px-2 py-0.5 rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation()
                                    setEditingSubtaskId(null)
                                    setEditingSubtaskTitle("")
                                  }}
                                  className="text-[10px] px-2 py-0.5 rounded border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <span
                                className={cn(
                                  "text-xs flex-1 min-w-0 select-none transition-colors",
                                  canManage ? "cursor-pointer hover:text-gray-900" : "cursor-default",
                                  isDone ? "line-through text-gray-400" : "text-gray-700"
                                )}
                                onClick={e => {
                                  e.stopPropagation()
                                  if (canManage && onToggleSubtask) {
                                    void onToggleSubtask(selectedTask.id, sub.id, isDone)
                                  }
                                }}
                                title={!canManage ? "Only the task owner or assignee can complete this item" : undefined}
                              >
                                {sub.title}
                              </span>
                            )}
                          </div>
                          {canManageTask(selectedTask) && setEditingSubtaskId && setEditingSubtaskTitle && setPendingDeleteSubtaskId && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => {
                                  setEditingSubtaskId(sub.id)
                                  setEditingSubtaskTitle(sub.title)
                                }}
                                className="h-6 w-6 inline-flex items-center justify-center rounded-md border border-gray-200 text-gray-500 hover:text-blue-700 hover:border-blue-200 cursor-pointer"
                                title="Edit checklist item"
                                aria-label={`Edit checklist item ${sub.title}`}
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => setPendingDeleteSubtaskId(sub.id)}
                                className="h-6 w-6 inline-flex items-center justify-center rounded-md border border-gray-200 text-gray-500 hover:text-red-600 hover:border-red-200 cursor-pointer"
                                title="Delete checklist item"
                                aria-label={`Delete checklist item ${sub.title}`}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}

                          {pendingDeleteSubtaskId === sub.id && onDeleteSubtask && setPendingDeleteSubtaskId && (
                            <div className="mt-1.5 flex items-center gap-1.5">
                              <span className="text-[10px] text-red-600">Delete item?</span>
                              <button
                                onClick={e => {
                                  e.stopPropagation()
                                  onDeleteSubtask(sub.id)
                                }}
                                className="text-[10px] px-2 py-0.5 rounded-md border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer"
                              >
                                Yes
                              </button>
                              <button
                                onClick={e => {
                                  e.stopPropagation()
                                  setPendingDeleteSubtaskId(null)
                                }}
                                className="text-[10px] px-2 py-0.5 rounded-md border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {centreTab === "scripts" && (
        <div className="flex-1 min-h-[320px] overflow-y-auto custom-scrollbar border border-slate-200 rounded-lg p-2.5 space-y-3 bg-slate-50/30 shadow-inner">
          {/* Scripts sticky header */}
          <div className="flex items-center justify-between px-2.5 py-1.5 mb-1.5 border-b border-slate-200 bg-slate-100/80 rounded-t-md sticky top-0 z-10">
            <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              Deliverable Scripts & Notes ({deliverableNotes.length + (hasScriptFallback ? 1 : 0)})
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                ↕ Scroll to view all scripts
              </span>
              <Button
                size="sm"
                variant="outline"
                className="h-6 text-[10px] px-2 border-sky-300 text-sky-700 hover:bg-sky-50 cursor-pointer"
                onClick={() => {
                  const initial = selectedDeliverable?.request_notes || selectedDeliverable?.notes || selectedDeliverable?.name || ""
                  onOpenScriptEditor(initial)
                }}
              >
                <Plus className="w-3 h-3 mr-1" /> New Script
              </Button>
            </div>
          </div>

          {/* Deliverable/Request Details */}
          {selectedDeliverable && requestFormFields.length > 0 && (
            <div className="mb-3 px-2.5 py-2 rounded border border-slate-200 bg-white shadow-2xs">
              <div className="font-semibold text-xs text-slate-700 mb-1">Request Form Fields</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 text-xs text-slate-700">
                {requestFormFields.map((field, idx) => (
                  <div key={idx} className="flex gap-2">
                    <span className="font-medium text-slate-500 min-w-[100px]">{field.label}:</span>
                    <span className="text-slate-800">{field.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 pb-1">
            {loadingNotes && <p className="text-xs text-gray-400 py-4 text-center">Loading...</p>}
            {!loadingNotes && deliverableNotes.length === 0 && !hasScriptFallback && (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                <FileText className="w-8 h-8 text-gray-200" />
                <p className="text-xs text-gray-400">No scripts yet.</p>
                <p className="text-[10px] text-gray-400">Click &quot;New Script&quot; to write one and share it with the client.</p>
              </div>
            )}

            {!loadingNotes && hasScriptFallback && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/40 shadow-sm">
                <div className="flex items-center justify-between px-3 py-2 border-b border-amber-100 bg-amber-50/70">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="text-[11px] font-semibold text-gray-800 truncate">Request-Script (Client Portal)</span>
                  </div>
                  <button
                    onClick={() => onOpenScriptEditor(fallbackScriptFromRequestNotes, null)}
                    className="h-6 px-2 inline-flex items-center justify-center rounded border border-amber-300 text-amber-700 hover:bg-amber-100 text-[10px] font-semibold cursor-pointer"
                    title="Open in editor"
                  >
                    Open & Use
                  </button>
                </div>
                <button
                  onClick={() => onOpenScriptEditor(fallbackScriptFromRequestNotes, null)}
                  className="w-full text-left cursor-pointer hover:bg-amber-50/80 transition-colors"
                  title="Click to open in editor"
                >
                  <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap p-3 max-h-56 overflow-y-auto">
                    {fallbackScriptFromRequestNotes}
                  </p>
                </button>
              </div>
            )}

            {deliverableNotes.map(note => {
              const rawContent = noteContents[note.id] ?? note.content ?? ""
              const bodyHtml = stripScriptHeader(rawContent)
              const isClient = note.is_client_note
              const openInNotepad = () => onOpenScriptEditor(bodyHtml, note.id)

              return (
                <div
                  key={note.id}
                  className={cn(
                    "rounded-lg border bg-white shadow-sm",
                    isClient ? "border-amber-200" : "border-sky-200"
                  )}
                >
                  {/* Card header */}
                  <div className={cn(
                    "flex items-center justify-between px-3 py-2 border-b",
                    isClient ? "border-amber-100 bg-amber-50/60" : "border-sky-100 bg-sky-50/60"
                  )}>
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className={cn("w-3.5 h-3.5 shrink-0", isClient ? "text-amber-500" : "text-sky-500")} />
                      <span className="text-[11px] font-semibold text-gray-800 truncate">{note.filename}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {/* Author badge */}
                      <span className={cn(
                        "text-[10px] font-medium px-1.5 py-0.5 rounded-full border",
                        isClient
                          ? "text-amber-700 bg-amber-100 border-amber-200"
                          : "text-sky-700 bg-sky-100 border-sky-200"
                      )}>
                        {isClient ? "Client" : "Staff"}: {note.uploader?.name ?? "Unknown"}
                      </span>
                      <span className="text-[10px] text-gray-400">{note.created_at ? new Date(note.created_at).toLocaleDateString() : ""}</span>
                      <button
                        onClick={openInNotepad}
                        className="h-6 w-6 inline-flex items-center justify-center rounded border border-gray-200 text-gray-400 hover:text-blue-600 hover:border-blue-200 cursor-pointer"
                        title="Open & edit script"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteNote(note.id)}
                        className="h-6 w-6 inline-flex items-center justify-center rounded border border-gray-200 text-gray-400 hover:text-red-600 hover:border-red-200 cursor-pointer"
                        title="Delete script"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {/* Card body — click to open in Notepad, renders rich HTML */}
                  <button
                    onClick={openInNotepad}
                    className="w-full text-left cursor-pointer hover:bg-gray-50 transition-colors"
                    title="Click to open in editor"
                  >
                    {bodyHtml ? (
                      <div
                        className="text-xs text-gray-700 leading-relaxed font-mono p-3 max-h-56 overflow-y-auto"
                        dangerouslySetInnerHTML={{ __html: bodyHtml }}
                      />
                    ) : (
                      <p className="text-[10px] text-gray-400 p-3 font-sans">{note.filename}</p>
                    )}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
})
