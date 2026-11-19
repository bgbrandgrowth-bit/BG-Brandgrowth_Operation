import React from "react"
import { cn } from "@/lib/utils"
import type { ProdTask } from "@/lib/production-api"
import type { MyDeliverable } from "./types"
import { STATUS_BADGE } from "./types"
import {
  summarizeDeliverable,
  getDeliverableStatusUi,
  progress,
  isDueToday,
  isDueSoon,
  DeliverableIdBadge,
} from "./utils"

export interface DeliverablesListColumnProps {
  filteredDeliverables: MyDeliverable[]
  selectedDeliverableId: number | null
  onSelectDeliverable: (id: number) => void
}

export const DeliverablesListColumn = React.memo(function DeliverablesListColumn({
  filteredDeliverables,
  selectedDeliverableId,
  onSelectDeliverable,
}: DeliverablesListColumnProps) {
  return (
    <section className="min-h-0 bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col shadow-sm">
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-1.5 pr-1">
        {filteredDeliverables.length === 0 && (
          <p className="text-xs text-gray-400 text-center py-8">No matching deliverables</p>
        )}
        {filteredDeliverables.map(d => {
          const tasks = ((d.tasks ?? []) as ProdTask[])
          const summary = summarizeDeliverable(d)
          const uiStatus = getDeliverableStatusUi(summary)
          const pct = progress(tasks)
          const active = selectedDeliverableId === d.id
          return (
            <div
              key={d.id}
              onClick={() => onSelectDeliverable(d.id)}
              className={cn(
                "w-full text-left rounded-lg border px-3 py-2.5 transition cursor-pointer",
                active ? "border-blue-300 bg-blue-50" : "border-gray-200 bg-white hover:border-gray-300"
              )}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault()
                  onSelectDeliverable(d.id)
                }
              }}
            >
              <p className={cn("text-xs font-semibold truncate", active ? "text-blue-800" : "text-gray-800")} title={`#${d.id} - ${d.name}`}>
                <span className="font-mono font-bold text-slate-500 mr-1.5 shrink-0">#{d.id} -</span>
                <span>{d.name}</span>
              </p>
              <p className="text-[10px] text-gray-400 truncate mt-0.5">{d.contract_title}</p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full border font-semibold", STATUS_BADGE[uiStatus.key] ?? STATUS_BADGE.pending)}>
                  {uiStatus.label}
                </span>
                {summary.atRisk && uiStatus.key === "active" && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full border border-orange-200 bg-orange-50 text-orange-700 font-semibold">At Risk</span>
                )}
                <span className="text-[10px] text-slate-500">Open {summary.openTasks}/{summary.totalTasks}</span>
                {summary.overdueTasks > 0 && (
                  <span className="text-[10px] font-semibold text-red-700">Late {summary.overdueTasks}</span>
                )}
                {summary.overdueTasks === 0 && isDueToday(d.due_date, summary.status) && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full border border-amber-300 bg-amber-50 text-amber-700 font-semibold">Due Today</span>
                )}
                {summary.overdueTasks === 0 && !isDueToday(d.due_date, summary.status) && isDueSoon(d.due_date, summary.status, 3) && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full border border-yellow-200 bg-yellow-50 text-yellow-700 font-semibold">Due Soon</span>
                )}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 rounded-full bg-gray-100 flex-1 overflow-hidden">
                  <div className="h-1.5 rounded-full bg-blue-500" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-[10px] text-gray-500 font-medium">{pct}%</span>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
})
