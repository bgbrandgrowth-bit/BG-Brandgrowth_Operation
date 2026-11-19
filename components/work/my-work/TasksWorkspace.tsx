import React from "react"
import { Target, Calendar, Clock, Layers } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import type { ProdTask } from "@/lib/production-api"
import { normalizeTaskStatus } from "@/lib/work-status"
import type { TaskWorkspaceItem, TaskWorkspaceFilter } from "./types"
import { STATUS_BADGE, PRIORITY_BADGE } from "./types"
import {
  formatDate,
  formatStatusLabel,
  isOverdue,
  getOverdueDays,
  isDueToday,
  isDueSoon,
  TaskIdBadge,
  DeliverableIdBadge,
} from "./utils"

export interface TasksWorkspaceProps {
  taskWorkspaceFilter: TaskWorkspaceFilter
  setTaskWorkspaceFilter: (f: TaskWorkspaceFilter) => void
  taskWorkspaceCounts: { all: number; active: number; overdue: number; done: number }
  filteredTaskWorkspaceItems: TaskWorkspaceItem[]
  selectedTask: ProdTask | null
  onSelectTask: (deliverableId: number, taskId: number) => void
  onOpenDeliverablesWorkspace: () => void
  renderTaskActions: (task: TaskWorkspaceItem) => React.ReactNode
}

export const TasksWorkspace = React.memo(function TasksWorkspace({
  taskWorkspaceFilter,
  setTaskWorkspaceFilter,
  taskWorkspaceCounts,
  filteredTaskWorkspaceItems,
  selectedTask,
  onSelectTask,
  onOpenDeliverablesWorkspace,
  renderTaskActions,
}: TasksWorkspaceProps) {
  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-4">
      <section className="min-h-0 bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <p className="text-sm font-semibold text-slate-900">Task Management</p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTaskWorkspaceFilter("all")}
              className={cn(
                "text-[11px] px-2 py-1 rounded-md border cursor-pointer",
                taskWorkspaceFilter === "all" ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              )}
            >
              All ({taskWorkspaceCounts.all})
            </button>
            <button
              type="button"
              onClick={() => setTaskWorkspaceFilter("active")}
              className={cn(
                "text-[11px] px-2 py-1 rounded-md border cursor-pointer",
                taskWorkspaceFilter === "active" ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              )}
            >
              Active ({taskWorkspaceCounts.active})
            </button>
            <button
              type="button"
              onClick={() => setTaskWorkspaceFilter("overdue")}
              className={cn(
                "text-[11px] px-2 py-1 rounded-md border cursor-pointer",
                taskWorkspaceFilter === "overdue" ? "bg-red-600 text-white border-red-600" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              )}
            >
              Overdue ({taskWorkspaceCounts.overdue})
            </button>
            <button
              type="button"
              onClick={() => setTaskWorkspaceFilter("done")}
              className={cn(
                "text-[11px] px-2 py-1 rounded-md border cursor-pointer",
                taskWorkspaceFilter === "done" ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              )}
            >
              Done ({taskWorkspaceCounts.done})
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
          {filteredTaskWorkspaceItems.length === 0 && (
            <p className="text-xs text-slate-400 text-center py-8">No tasks in this view</p>
          )}
          {filteredTaskWorkspaceItems.map(task => {
            const readOnlyTask = task.is_mine === false
            const taskStatus = normalizeTaskStatus(task.status)
            return (
              <div key={`task-workspace-${task.id}`} className="py-2.5 px-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 mb-1 min-w-0">
                      <TaskIdBadge id={task.id} taskCode={task.task_code} />
                      <button
                        type="button"
                        onClick={() => onSelectTask(task.deliverableId, task.id)}
                        className={cn(
                          "text-sm font-semibold truncate cursor-pointer text-left block flex-1",
                          readOnlyTask ? "text-red-700 hover:text-red-800" : "text-slate-900 hover:text-blue-700"
                        )}
                      >
                        {task.title}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      <span className="font-mono font-bold text-slate-500 mr-1">#{task.deliverableId} -</span>
                      <span>{task.deliverableName} • {task.clientName}</span>
                    </p>
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                      <span className={cn("text-[9px] px-1.5 py-0.5 rounded-full border font-semibold", STATUS_BADGE[taskStatus] ?? STATUS_BADGE.pending)}>
                        {formatStatusLabel(taskStatus)}
                      </span>
                      <span className={cn("text-[9px] px-1.5 py-0.5 rounded-full", PRIORITY_BADGE[task.priority] ?? PRIORITY_BADGE.medium)}>
                        {task.priority}
                      </span>
                      {task.start_date && (
                        <span className="text-[10px] text-teal-700 font-medium">Start {formatDate(task.start_date)}</span>
                      )}
                      {task.due_date && (
                        <span className="text-[10px] text-slate-500">Due {formatDate(task.due_date)}</span>
                      )}
                      {isOverdue(task.due_date, task.status) && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200 font-semibold">⚠ Overdue ({getOverdueDays(task.due_date)} days)</span>
                      )}
                      {!isOverdue(task.due_date, task.status) && isDueToday(task.due_date, task.status) && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-300 font-semibold">Due Today</span>
                      )}
                      {!isOverdue(task.due_date, task.status) && !isDueToday(task.due_date, task.status) && isDueSoon(task.due_date, task.status, 3) && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-yellow-50 text-yellow-700 border border-yellow-200 font-semibold">Due Soon</span>
                      )}
                      {taskStatus === "pending" && !task.due_date && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-gray-50 text-gray-500 border border-gray-200">Not Started</span>
                      )}
                      {readOnlyTask && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">Read only</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {renderTaskActions(task)}
                    <button
                      type="button"
                      onClick={() => onSelectTask(task.deliverableId, task.id)}
                      className="text-[10px] px-2 py-1 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Open
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section className="min-h-0 bg-white border border-gray-200 rounded-xl p-3 flex flex-col">
        {!selectedTask ? (
          <div className="flex-1 flex items-center justify-center text-sm text-gray-400">Select a task to see details</div>
        ) : (
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-gray-900">Task Quick Detail</p>
              <TaskIdBadge id={selectedTask.id} taskCode={selectedTask.task_code} size="xs" />
            </div>
            <p className={cn("text-xs font-medium", normalizeTaskStatus(selectedTask.status) === "completed" ? "text-gray-400 line-through" : "text-gray-800")}>{selectedTask.title}</p>
            <div className="grid grid-cols-1 gap-1.5 text-[11px] text-gray-500">
              <div className="flex items-center gap-1.5"><Target className="w-3.5 h-3.5" /> Priority: <span className="font-semibold">{selectedTask.priority}</span></div>
              <div className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Due: <span className="font-semibold">{formatDate(selectedTask.due_date)}</span></div>
              <div className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Status: <span className="font-semibold">{formatStatusLabel(normalizeTaskStatus(selectedTask.status))}</span></div>
              <div className="flex items-center gap-1.5"><Layers className="w-3.5 h-3.5" /> Checklist: <span className="font-semibold">{selectedTask.subtask_done ?? 0}/{selectedTask.subtask_count ?? 0}</span></div>
            </div>

            {selectedTask.status_reason && (
              <div className="mt-2 p-2 rounded-lg border border-slate-200 bg-slate-50 text-[11px] text-slate-700">
                <span className="font-bold text-slate-800 block mb-0.5">
                  {normalizeTaskStatus(selectedTask.status) === "failed" ? "Failure Reason:" : normalizeTaskStatus(selectedTask.status) === "obs" ? "OBS Reason:" : "Reason:"}
                </span>
                {selectedTask.status_reason}
              </div>
            )}

            <Button
              size="sm"
              variant="outline"
              className="h-8 text-[11px] cursor-pointer"
              onClick={onOpenDeliverablesWorkspace}
            >
              Open Full Task Manager
            </Button>
          </div>
        )}
      </section>
    </div>
  )
})
