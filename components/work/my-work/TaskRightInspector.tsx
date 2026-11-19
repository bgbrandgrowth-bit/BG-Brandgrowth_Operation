import React from "react"
import {
  Target,
  Calendar,
  Clock,
  User,
  Layers,
  FileText,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { ProdTask } from "@/lib/production-api"
import { normalizeTaskStatus } from "@/lib/work-status"
import type { MyDeliverable } from "./types"
import { formatDate, formatStatusLabel, TaskIdBadge } from "./utils"

export interface TaskRightInspectorProps {
  selectedTask: ProdTask | null
  selectedDeliverable: MyDeliverable | null
  user: any
  staffUsers: { id: number; name: string }[]
  canManageTask: (task: ProdTask) => boolean
  onUpdateDueDate: (task: ProdTask, date: string) => void
  onReassignTask: (task: ProdTask, assigneeIdStr: string) => void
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

export const TaskRightInspector = React.memo(function TaskRightInspector({
  selectedTask,
  selectedDeliverable,
  user,
  staffUsers,
  canManageTask,
  onUpdateDueDate,
  onReassignTask,
}: TaskRightInspectorProps) {
  if (!selectedTask) {
    return (
      <section className="min-h-0 bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col shadow-sm">
        <div className="flex-1 flex items-center justify-center text-sm text-gray-400">Select a task to see details</div>
      </section>
    )
  }

  return (
    <section className="min-h-0 bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col shadow-sm overflow-y-scroll custom-scrollbar max-h-[calc(100vh-170px)]">
      <div className="pb-3 border-b border-gray-100 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-gray-900">Task Detail</p>
          <TaskIdBadge id={selectedTask.id} taskCode={selectedTask.task_code} size="xs" />
        </div>
        <p className={cn(
          "text-xs font-medium",
          normalizeTaskStatus(selectedTask.status) === "completed"
            ? "text-gray-400 line-through"
            : selectedTask.assignee_id && selectedTask.assignee_id !== user?.id && !canManageTask(selectedTask)
              ? "text-red-700"
              : "text-gray-800"
        )}>{selectedTask.title}</p>

        {!selectedTask.assignee_id && (
          <div className="rounded-md border border-dashed border-slate-300 bg-slate-50/80 px-2.5 py-1.5 text-[11px] text-slate-600">
            This task is currently <span className="font-semibold text-slate-800">Unassigned</span>. Set a due date or assign to team work below.
          </div>
        )}
        {selectedTask.assignee_id && selectedTask.assignee_id !== user?.id && !canManageTask(selectedTask) && (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-800">
            Assigned to {selectedTask.assignee_name ?? "another user"} (Read-only context).
          </div>
        )}
        {selectedTask.assignee_id && selectedTask.assignee_id !== user?.id && canManageTask(selectedTask) && (
          <div className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-2 text-[11px] text-blue-800 font-medium">
            Assigned to {selectedTask.assignee_name ?? "team member"}. You are managing this task and can update due date, checklist, or reassign.
          </div>
        )}

        <div className="grid grid-cols-1 gap-1.5 text-[11px] text-gray-500">
          <div className="flex items-center gap-1.5"><Target className="w-3.5 h-3.5 text-gray-400" /> Priority: <span className="font-semibold">{selectedTask.priority}</span></div>
          <div className="flex items-center gap-1.5 justify-between">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-gray-400" />
              <span>Due Date:</span>
            </div>
            <input
              type="date"
              value={selectedTask.due_date ? String(selectedTask.due_date).slice(0, 10) : ""}
              onChange={e => onUpdateDueDate(selectedTask, e.target.value)}
              disabled={normalizeTaskStatus(selectedTask.status) === "completed" || !canManageTask(selectedTask)}
              className="h-7 text-[11px] border border-gray-200 rounded px-1.5 focus:outline-none focus:ring-1 focus:ring-blue-400 bg-white cursor-pointer"
            />
          </div>
          <div className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-gray-400" /> Status: <span className="font-semibold">{formatStatusLabel(normalizeTaskStatus(selectedTask.status))}</span></div>
          <div className="flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-blue-600" /> Task Assignee: <span className="font-semibold text-slate-800">{selectedTask.assignee_name ?? "Unassigned"}</span>
          </div>
          {selectedDeliverable && (
            <div className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-purple-600" /> Deliverable Owner: <span className="font-semibold text-slate-800">{selectedDeliverable.assigned_to_name || selectedDeliverable.assigned_team || "Unassigned"}</span>
            </div>
          )}
          {selectedDeliverable && (
            <div className="flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-indigo-600" /> Client / Requestor: <span className="font-semibold text-slate-800">{selectedDeliverable.requested_by_name || selectedDeliverable.client_name || "Client"}</span>
            </div>
          )}
        </div>

        {/* Task Description & Client Context Callout */}
        {(selectedTask.description || selectedDeliverable?.request_notes || selectedDeliverable?.notes) && (
          <div className="mt-2.5 p-2.5 rounded-lg border border-blue-100 bg-blue-50/50 text-xs space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-800">
              <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>Task & Client Information:</span>
            </div>
            <p className="text-[11px] text-slate-700 leading-relaxed whitespace-pre-wrap pl-2 border-l-2 border-blue-300">
              {selectedTask.description || selectedDeliverable?.request_notes || selectedDeliverable?.notes}
            </p>
          </div>
        )}

        {selectedTask.status_reason && (
          <div className="mt-2 p-2 rounded-lg border border-slate-200 bg-slate-50 text-[11px] text-slate-700">
            <span className="font-bold text-slate-800 block mb-0.5">
              {normalizeTaskStatus(selectedTask.status) === "failed" ? "Failure Reason:" : normalizeTaskStatus(selectedTask.status) === "obs" ? "OBS Reason:" : "Reason:"}
            </span>
            {selectedTask.status_reason}
          </div>
        )}

        <div className="pt-1">
          <label className="block text-[10px] font-semibold text-gray-500 mb-1">Transfer / Assign</label>
          <Select
            value={selectedTask.assignee_id ? String(selectedTask.assignee_id) : "unassigned"}
            onValueChange={(v) => onReassignTask(selectedTask, v)}
            disabled={normalizeTaskStatus(selectedTask.status) === "completed" || !canManageTask(selectedTask)}
          >
            <SelectTrigger className="h-8 text-[11px]">
              <SelectValue placeholder="Select assignee" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {staffUsers.map((u) => (
                <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {normalizeTaskStatus(selectedTask.status) === "completed" && (
            <p className="mt-1 text-[10px] text-gray-400">Done task is locked.</p>
          )}
        </div>
      </div>
    </section>
  )
})
