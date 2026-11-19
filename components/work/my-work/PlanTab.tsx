import React from "react"
import { CalendarDays, FolderKanban } from "lucide-react"
import { cn } from "@/lib/utils"
import type { ProdTask } from "@/lib/production-api"
import { STATUS_BADGE, PRIORITY_BADGE } from "./types"
import { formatDate, formatStatusLabel, isOverdue, getOverdueDays, TaskIdBadge, DeliverableIdBadge } from "./utils"

export type PlanItem = ProdTask & {
  deliverableId: number
  deliverableName: string
  clientName?: string
  contractTitle?: string
}

export interface PlanTabProps {
  planItems: PlanItem[]
  planGroups: [string, PlanItem[]][]
  renderTaskActions: (task: PlanItem) => React.ReactNode
  onOpenTask: (deliverableId: number, taskId: number) => void
}

export const PlanTab = React.memo(function PlanTab({
  planItems,
  planGroups,
  renderTaskActions,
  onOpenTask,
}: PlanTabProps) {
  return (
    <div className="flex-1 min-h-0 bg-white border border-teal-200 rounded-xl p-4 flex flex-col gap-3 shadow-sm">
      <div className="flex items-center gap-2 shrink-0">
        <CalendarDays className="w-4 h-4 text-teal-600" />
        <p className="text-sm font-semibold text-slate-900">My Plan</p>
        <span className="text-[11px] text-slate-500">Accepted tasks with scheduled start dates</span>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto space-y-5">
        {planItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-20 text-center">
            <CalendarDays className="w-12 h-12 text-slate-200" />
            <p className="text-sm font-semibold text-slate-400">No planned tasks yet</p>
            <p className="text-xs text-slate-400">Accept tasks from your Inbox to populate your plan.</p>
          </div>
        ) : (
          planGroups.map(([label, tasks]) => {
            const deliverableGroups: Array<{
              deliverableId: number
              deliverableName: string
              clientName?: string
              contractTitle?: string
              tasks: typeof tasks
            }> = []

            tasks.forEach(t => {
              let group = deliverableGroups.find(g => g.deliverableId === t.deliverableId)
              if (!group) {
                group = {
                  deliverableId: t.deliverableId,
                  deliverableName: t.deliverableName ?? "Unknown Deliverable",
                  clientName: t.clientName,
                  contractTitle: t.contractTitle,
                  tasks: []
                }
                deliverableGroups.push(group)
              }
              group.tasks.push(t)
            })

            return (
              <div key={label} className="space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700 mb-1 px-1">{label}</p>
                <div className="space-y-4">
                  {deliverableGroups.map(group => (
                    <div key={`group-${label}-${group.deliverableId}`} className="rounded-xl border border-teal-100 bg-teal-50/10 overflow-hidden shadow-sm">
                      {/* Deliverable Header */}
                      <div className="bg-teal-50/30 px-3.5 py-2 border-b border-teal-100/70 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <FolderKanban className="w-3.5 h-3.5 text-teal-600 flex-shrink-0" />
                          <div className="min-w-0">
                            <h4 className="text-[12px] font-bold text-slate-800 truncate">
                              <span className="font-mono font-bold text-slate-500 mr-1.5">#{group.deliverableId} -</span>
                              {group.deliverableName}
                            </h4>
                            <p className="text-[10px] text-slate-400 truncate mt-0.5">
                              {group.clientName ? `${group.clientName}` : ""}{group.contractTitle ? ` · ${group.contractTitle}` : ""}
                            </p>
                          </div>
                        </div>
                        <span className="text-[9px] bg-teal-100/50 text-teal-800 font-semibold px-2 py-0.5 rounded-full">
                          {group.tasks.length} task{group.tasks.length > 1 ? "s" : ""}
                        </span>
                      </div>

                      {/* Tasks list under the deliverable */}
                      <div className="divide-y divide-teal-50/50 p-2 space-y-2 bg-white">
                        {group.tasks.map(task => {
                          return (
                            <div key={`plan-${task.id}`} className="rounded-lg border border-slate-100 hover:border-teal-100 bg-slate-50/20 hover:bg-teal-50/5 p-3 transition-all">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 mb-1 min-w-0">
                                    <TaskIdBadge id={task.id} taskCode={task.task_code} />
                                    <p className="text-sm font-semibold text-slate-900 truncate flex-1">{task.title}</p>
                                  </div>
                                  <div className="mt-1.5 flex items-center flex-wrap gap-1.5">
                                    <span className={cn("text-[9px] px-1.5 py-0.5 rounded-full border font-semibold", STATUS_BADGE[task.status] ?? STATUS_BADGE.pending)}>
                                      {formatStatusLabel(task.status)}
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
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {renderTaskActions(task)}
                                  <button
                                    type="button"
                                    onClick={() => onOpenTask(task.deliverableId, task.id)}
                                    className="h-7 px-2 rounded-md border border-slate-200 bg-white text-slate-700 text-[10px] hover:bg-slate-50 transition-colors cursor-pointer"
                                  >
                                    Open
                                  </button>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
})
