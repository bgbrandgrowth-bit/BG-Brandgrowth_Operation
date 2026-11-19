import React from "react"
import {
  Inbox,
  Layers,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  Check,
  Loader2,
  XCircle,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { ProdTask } from "@/lib/production-api"
import { normalizeTaskStatus } from "@/lib/work-status"
import type { MyDeliverable } from "./types"
import { STATUS_BADGE, PRIORITY_BADGE } from "./types"
import { formatDate, formatStatusLabel, isOverdue, getOverdueDays, TaskIdBadge } from "./utils"

export type InboxDeliverableGroup = {
  deliverable: MyDeliverable
  tasks: ProdTask[]
}

export type InboxDirectTask = ProdTask & {
  deliverableId: number
  deliverableName: string
  contractTitle?: string | null
  clientName?: string | null
}

export type InboxDirectTaskGroup = {
  deliverableId: number
  deliverableName: string
  contractTitle?: string | null
  clientName?: string | null
  tasks: InboxDirectTask[]
}

export interface InboxTabProps {
  inboxDeliverableGroups: InboxDeliverableGroup[]
  inboxDirectTaskGroups: InboxDirectTaskGroup[]
  inboxCount: number
  expandedInboxGroups: Record<number | string, boolean>
  setExpandedInboxGroups: React.Dispatch<React.SetStateAction<Record<number | string, boolean>>>
  acceptingDeliverableId: number | null
  setAcceptingDeliverableId: (id: number | null) => void
  acceptDeliverableStartDate: string
  setAcceptDeliverableStartDate: (val: string) => void
  acceptingTaskId: number | null
  setAcceptingTaskId: (id: number | null) => void
  acceptStartDate: string
  setAcceptStartDate: (val: string) => void
  acceptLoading: boolean
  onAcceptTask: (taskId: number) => void
  onAcceptAll: (deliverableId: number, taskIds: number[], startDate: string) => void
  onOpenRejectModal: (taskId: number, title: string) => void
}

export const InboxTab = React.memo(function InboxTab({
  inboxDeliverableGroups,
  inboxDirectTaskGroups,
  inboxCount,
  expandedInboxGroups,
  setExpandedInboxGroups,
  acceptingDeliverableId,
  setAcceptingDeliverableId,
  acceptDeliverableStartDate,
  setAcceptDeliverableStartDate,
  acceptingTaskId,
  setAcceptingTaskId,
  acceptStartDate,
  setAcceptStartDate,
  acceptLoading,
  onAcceptTask,
  onAcceptAll,
  onOpenRejectModal,
}: InboxTabProps) {
  return (
    <div className="flex-1 min-h-0 bg-white border border-orange-200 rounded-xl p-4 flex flex-col gap-3 shadow-sm">
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Inbox className="w-4 h-4 text-orange-600" />
          <p className="text-sm font-semibold text-slate-900">Task Inbox</p>
          {inboxCount > 0 && (
            <span className="rounded-full bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 min-w-[18px] inline-flex items-center justify-center">
              {inboxCount}
            </span>
          )}
        </div>
        <p className="text-[11px] text-slate-400 hidden sm:block">Set your start date and accept</p>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-3">
        {inboxCount === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-20 text-center">
            <Inbox className="w-12 h-12 text-slate-200" />
            <p className="text-sm font-semibold text-slate-400">All clear!</p>
            <p className="text-xs text-slate-400">No new tasks are waiting for acceptance.</p>
          </div>
        ) : (
          <>
            {/* ── Deliverable-assigned groups ────────────────────── */}
            {inboxDeliverableGroups.map(({ deliverable: d, tasks: dTasks }) => {
              const isExpanded = expandedInboxGroups[d.id] !== false
              return (
                <div key={`inbox-deliv-${d.id}`} className="rounded-lg border border-blue-200 bg-blue-50/30 overflow-hidden">
                  {/* Deliverable header */}
                  <div className="flex items-stretch">
                    {/* Chevron toggle */}
                    <button
                      type="button"
                      onClick={() => setExpandedInboxGroups(prev => ({ ...prev, [d.id]: !isExpanded }))}
                      className="shrink-0 flex items-center justify-center w-9 hover:bg-blue-100/60 transition-colors border-r border-blue-100 cursor-pointer"
                      title={isExpanded ? "Collapse" : "Expand"}
                    >
                      {isExpanded
                        ? <ChevronDown className="w-4 h-4 text-slate-400" />
                        : <ChevronRight className="w-4 h-4 text-slate-400" />}
                    </button>

                    {/* Deliverable info */}
                    <div className="flex-1 min-w-0 p-3">
                      <div className="flex items-center gap-2">
                        <Layers className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <p className="text-sm font-semibold text-slate-900 truncate">{d.name}</p>
                        <span className="shrink-0 inline-flex items-center justify-center rounded-full bg-orange-500 text-white text-[10px] font-bold px-1.5 py-0.5 min-w-[18px]">
                          {dTasks.length}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5 pl-[22px]">
                        {[d.client_name, d.contract_title].filter(Boolean).join(" · ")}
                        {d.assigned_by_name ? ` · by ${d.assigned_by_name}` : ""}
                      </p>
                    </div>

                    {/* Accept All button */}
                    <div className="shrink-0 flex items-center pr-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (acceptingDeliverableId === d.id) {
                            setAcceptingDeliverableId(null)
                            setAcceptDeliverableStartDate("")
                          } else {
                            setAcceptingDeliverableId(d.id)
                            setAcceptDeliverableStartDate(new Date().toISOString().slice(0, 10))
                            setExpandedInboxGroups(prev => ({ ...prev, [d.id]: true }))
                          }
                        }}
                        className={cn(
                          "h-8 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer",
                          acceptingDeliverableId === d.id
                            ? "border-slate-300 bg-white text-slate-600"
                            : "border-blue-400 bg-blue-600 text-white hover:bg-blue-700"
                        )}
                      >
                        {acceptingDeliverableId === d.id ? "Cancel" : "Accept All"}
                      </button>
                    </div>
                  </div>

                  {/* Accept-all date form */}
                  {acceptingDeliverableId === d.id && (
                    <div className="flex items-center gap-2 border-t border-blue-100 bg-blue-50/60 px-3 py-2.5">
                      <label className="text-[11px] font-semibold text-slate-600 shrink-0">Start Date for all {dTasks.length} tasks:</label>
                      <input
                        type="date"
                        value={acceptDeliverableStartDate}
                        onChange={e => setAcceptDeliverableStartDate(e.target.value)}
                        className="h-8 flex-1 min-w-0 rounded-md border border-slate-300 px-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200"
                      />
                      <button
                        type="button"
                        onClick={() => onAcceptAll(d.id, dTasks.map(t => t.id), acceptDeliverableStartDate)}
                        disabled={!acceptDeliverableStartDate || acceptLoading}
                        className="h-8 px-3 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {acceptLoading && acceptingDeliverableId === d.id
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <Check className="w-3.5 h-3.5" />}
                        Confirm All
                      </button>
                    </div>
                  )}

                  {/* Expanded task rows */}
                  {isExpanded && (
                    <div className="border-t border-blue-100 divide-y divide-blue-100">
                      {dTasks.map(task => (
                        <div key={`inbox-dg-${task.id}`} className="p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 mb-1 min-w-0">
                                <TaskIdBadge id={task.id} taskCode={task.task_code} />
                                <p className="text-sm font-medium text-slate-900 truncate flex-1">{task.title}</p>
                              </div>
                              <div className="mt-1.5 flex items-center flex-wrap gap-1.5">
                                <span className={cn(
                                  "text-[9px] px-1.5 py-0.5 rounded-full border font-semibold uppercase tracking-wide",
                                  PRIORITY_BADGE[task.priority] ?? PRIORITY_BADGE.medium
                                )}>{task.priority}</span>
                                {task.due_date && (
                                  <span className="text-[10px] text-slate-500">Due {formatDate(task.due_date)}</span>
                                )}
                                {isOverdue(task.due_date, task.status) && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200 font-semibold">⚠ Overdue ({getOverdueDays(task.due_date)} days)</span>
                                )}
                              </div>
                            </div>
                            <div className="shrink-0 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setAcceptingTaskId(acceptingTaskId === task.id ? null : task.id)
                                  setAcceptStartDate(new Date().toISOString().slice(0, 10))
                                }}
                                className={cn(
                                  "h-8 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer",
                                  acceptingTaskId === task.id
                                    ? "border-slate-300 bg-white text-slate-600"
                                    : "border-orange-300 bg-orange-500 text-white hover:bg-orange-600"
                                )}
                              >
                                {acceptingTaskId === task.id ? "Cancel" : "Accept"}
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenRejectModal(task.id, task.title)}
                                className="h-8 px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                              >
                                <XCircle className="w-3.5 h-3.5 text-red-600" />
                                <span>Reject</span>
                              </button>
                            </div>
                          </div>
                          {acceptingTaskId === task.id && (
                            <div className="mt-2.5 flex items-center gap-2 border-t border-orange-100 pt-2.5">
                              <label className="text-[11px] font-semibold text-slate-600 shrink-0">Start Date:</label>
                              <input
                                type="date"
                                value={acceptStartDate}
                                onChange={e => setAcceptStartDate(e.target.value)}
                                className="h-8 flex-1 min-w-0 rounded-md border border-slate-300 px-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-200"
                              />
                              <button
                                type="button"
                                onClick={() => onAcceptTask(task.id)}
                                disabled={!acceptStartDate || acceptLoading}
                                className="h-8 px-3 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1 shrink-0 cursor-pointer"
                              >
                                {acceptLoading && acceptingTaskId === task.id
                                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  : <Check className="w-3.5 h-3.5" />}
                                Confirm
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}

            {/* ── Directly-assigned tasks grouped by deliverable ── */}
            {inboxDirectTaskGroups.map(group => {
              const isExpanded = expandedInboxGroups[`dt-${group.deliverableId}`] !== false
              return (
                <div key={`inbox-dt-group-${group.deliverableId}`} className="rounded-lg border border-orange-200 bg-orange-50/30 overflow-hidden">
                  {/* Deliverable header */}
                  <div className="flex items-stretch">
                    {/* Chevron toggle */}
                    <button
                      type="button"
                      onClick={() => setExpandedInboxGroups(prev => ({ ...prev, [`dt-${group.deliverableId}`]: !isExpanded }))}
                      className="shrink-0 flex items-center justify-center w-9 hover:bg-orange-100/60 transition-colors border-r border-orange-100 cursor-pointer"
                      title={isExpanded ? "Collapse" : "Expand"}
                    >
                      {isExpanded
                        ? <ChevronDown className="w-4 h-4 text-slate-400" />
                        : <ChevronRight className="w-4 h-4 text-slate-400" />}
                    </button>

                    {/* Deliverable info */}
                    <div className="flex-1 min-w-0 p-3">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                        <p className="text-sm font-semibold text-slate-900 truncate">{group.deliverableName}</p>
                        <span className="shrink-0 inline-flex items-center justify-center rounded-full bg-orange-500 text-white text-[10px] font-bold px-1.5 py-0.5 min-w-[18px]">
                          {group.tasks.length}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {[group.clientName, group.contractTitle].filter(Boolean).join(" · ")}
                      </p>
                    </div>

                    {/* Accept All button */}
                    <div className="shrink-0 flex items-center pr-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (acceptingDeliverableId === group.deliverableId) {
                            setAcceptingDeliverableId(null)
                            setAcceptDeliverableStartDate("")
                          } else {
                            setAcceptingDeliverableId(group.deliverableId)
                            setAcceptDeliverableStartDate(new Date().toISOString().slice(0, 10))
                            setExpandedInboxGroups(prev => ({ ...prev, [`dt-${group.deliverableId}`]: true }))
                          }
                        }}
                        className={cn(
                          "h-8 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer",
                          acceptingDeliverableId === group.deliverableId
                            ? "border-slate-300 bg-white text-slate-600"
                            : "border-orange-300 bg-orange-500 text-white hover:bg-orange-600"
                        )}
                      >
                        {acceptingDeliverableId === group.deliverableId ? "Cancel" : "Accept All"}
                      </button>
                    </div>
                  </div>

                  {/* Accept-all date form */}
                  {acceptingDeliverableId === group.deliverableId && (
                    <div className="flex items-center gap-2 border-t border-orange-100 bg-orange-50/60 px-3 py-2.5">
                      <label className="text-[11px] font-semibold text-slate-600 shrink-0">Start Date for all {group.tasks.length} tasks:</label>
                      <input
                        type="date"
                        value={acceptDeliverableStartDate}
                        onChange={e => setAcceptDeliverableStartDate(e.target.value)}
                        className="h-8 flex-1 min-w-0 rounded-md border border-slate-300 px-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-200"
                      />
                      <button
                        type="button"
                        onClick={() => onAcceptAll(group.deliverableId, group.tasks.map(t => t.id), acceptDeliverableStartDate)}
                        disabled={!acceptDeliverableStartDate || acceptLoading}
                        className="h-8 px-3 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {acceptLoading && acceptingDeliverableId === group.deliverableId
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <Check className="w-3.5 h-3.5" />}
                        Confirm All
                      </button>
                    </div>
                  )}

                  {/* Expanded task rows */}
                  {isExpanded && (
                    <div className="border-t border-orange-100 divide-y divide-orange-100">
                      {group.tasks.map(task => (
                        <div key={`inbox-dt-${task.id}`} className="p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 mb-1 min-w-0">
                                <TaskIdBadge id={task.id} taskCode={task.task_code} />
                                <p className="text-sm font-medium text-slate-900 truncate flex-1">{task.title}</p>
                              </div>
                              <div className="mt-1.5 flex items-center flex-wrap gap-1.5">
                                <span className={cn(
                                  "text-[9px] px-1.5 py-0.5 rounded-full border font-semibold",
                                  STATUS_BADGE[task.status] ?? STATUS_BADGE.pending
                                )}>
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
                            <div className="shrink-0 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setAcceptingTaskId(acceptingTaskId === task.id ? null : task.id)
                                  setAcceptStartDate(new Date().toISOString().slice(0, 10))
                                }}
                                className={cn(
                                  "h-8 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer",
                                  acceptingTaskId === task.id
                                    ? "border-slate-300 bg-white text-slate-600"
                                    : "border-orange-300 bg-orange-500 text-white hover:bg-orange-600"
                                )}
                              >
                                {acceptingTaskId === task.id ? "Cancel" : "Accept"}
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenRejectModal(task.id, task.title)}
                                className="h-8 px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                              >
                                <XCircle className="w-3.5 h-3.5 text-red-600" />
                                <span>Reject</span>
                              </button>
                            </div>
                          </div>
                          {acceptingTaskId === task.id && (
                            <div className="mt-2.5 flex items-center gap-2 border-t border-orange-200 pt-2.5">
                              <label className="text-[11px] font-semibold text-slate-600 shrink-0">Start Date:</label>
                              <input
                                type="date"
                                value={acceptStartDate}
                                onChange={e => setAcceptStartDate(e.target.value)}
                                className="h-8 flex-1 min-w-0 rounded-md border border-slate-300 px-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-200"
                              />
                              <button
                                type="button"
                                onClick={() => onAcceptTask(task.id)}
                                disabled={!acceptStartDate || acceptLoading}
                                className="h-8 px-3 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1 shrink-0 cursor-pointer"
                              >
                                {acceptLoading && acceptingTaskId === task.id
                                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  : <Check className="w-3.5 h-3.5" />}
                                Confirm
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </>
        )}
      </div>
    </div>
  )
})
