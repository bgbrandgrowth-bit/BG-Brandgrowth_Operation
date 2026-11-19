import React from "react"
import { CheckCircle2, Download, Calendar, Layers } from "lucide-react"
import { cn } from "@/lib/utils"
import { STATUS_BADGE } from "./types"
import { formatStatusLabel } from "./utils"

export type AchievementDeliverableRow = {
  id: number
  name: string
  client_name?: string | null
  contract_title?: string | null
  type?: string | null
  mainAssigneeName: string
  requestDateFormatted: string
  dueDateFormatted: string
  completedDateFormatted: string
  completedByName: string
  isDone: boolean
  status: string
}

export interface AchievementsTabProps {
  achievementDeliverables: AchievementDeliverableRow[]
  filteredAchievementDeliverables: AchievementDeliverableRow[]
  achievementClients: string[]
  achievementTypes: string[]
  achieveStatusFilter: string
  setAchieveStatusFilter: (val: string) => void
  achieveTypeFilter: string
  setAchieveTypeFilter: (val: string) => void
  achieveClientFilter: string
  setAchieveClientFilter: (val: string) => void
  achieveDateStart: string
  setAchieveDateStart: (val: string) => void
  achieveDateEnd: string
  setAchieveDateEnd: (val: string) => void
  onExportCSV: () => void
  onSelectDeliverable: (id: number) => void
}

export const AchievementsTab = React.memo(function AchievementsTab({
  achievementDeliverables,
  filteredAchievementDeliverables,
  achievementClients,
  achievementTypes,
  achieveStatusFilter,
  setAchieveStatusFilter,
  achieveTypeFilter,
  setAchieveTypeFilter,
  achieveClientFilter,
  setAchieveClientFilter,
  achieveDateStart,
  setAchieveDateStart,
  achieveDateEnd,
  setAchieveDateEnd,
  onExportCSV,
  onSelectDeliverable,
}: AchievementsTabProps) {
  return (
    <div className="flex-1 min-h-0 bg-white border border-purple-200 rounded-xl p-4 flex flex-col gap-3 shadow-sm">
      <div className="flex items-center justify-between shrink-0 pb-2 border-b border-purple-100">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-purple-600" />
          <div>
            <p className="text-sm font-bold text-slate-900">My Achievement Deliverables</p>
            <p className="text-[11px] text-slate-500">All deliverables assigned to you — showing status and completion date.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="bg-purple-100 text-purple-700 text-xs font-bold px-3 py-1 rounded-full">
            {filteredAchievementDeliverables.filter(d => d.isDone).length} Done · {filteredAchievementDeliverables.filter(d => !d.isDone && !(d as any).isCancelled).length} Active{filteredAchievementDeliverables.some(d => (d as any).isCancelled) ? ` · ${filteredAchievementDeliverables.filter(d => (d as any).isCancelled).length} Inactive` : ""}
          </span>
          <button
            onClick={onExportCSV}
            disabled={filteredAchievementDeliverables.length === 0}
            className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-xs transition-colors cursor-pointer"
            title="Export current achievement deliverables to CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar for Achievement Deliverables */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-purple-50/60 p-2.5 rounded-lg border border-purple-100">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Status Filter */}
          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-md border border-purple-200 shadow-2xs">
            <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider">Status:</span>
            <select
              value={achieveStatusFilter}
              onChange={e => setAchieveStatusFilter(e.target.value)}
              className="text-xs bg-transparent border-0 font-semibold text-slate-800 focus:outline-hidden cursor-pointer"
            >
              <option value="all">All Statuses ({achievementDeliverables.length})</option>
              <option value="done">Done / Completed ({achievementDeliverables.filter(d => d.isDone).length})</option>
              <option value="active">Active / In Progress ({achievementDeliverables.filter(d => !d.isDone && !(d as any).isCancelled).length})</option>
              <option value="overdue">Overdue</option>
              <option value="pending">Pending</option>
              {achievementDeliverables.some(d => (d as any).isCancelled) && (
                <option value="inactive">Inactive / Cancelled ({achievementDeliverables.filter(d => (d as any).isCancelled).length})</option>
              )}
            </select>
          </div>

          {/* Client Filter */}
          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-md border border-purple-200 shadow-2xs">
            <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider">Client:</span>
            <select
              value={achieveClientFilter}
              onChange={e => setAchieveClientFilter(e.target.value)}
              className="text-xs bg-transparent border-0 font-semibold text-slate-800 focus:outline-hidden cursor-pointer max-w-[160px]"
            >
              <option value="all">All Clients</option>
              {achievementClients.map(client => (
                <option key={`client-${client}`} value={client}>
                  {client}
                </option>
              ))}
            </select>
          </div>

          {/* Type Filter */}
          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-md border border-purple-200 shadow-2xs">
            <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider">Type:</span>
            <select
              value={achieveTypeFilter}
              onChange={e => setAchieveTypeFilter(e.target.value)}
              className="text-xs bg-transparent border-0 font-semibold text-slate-800 focus:outline-hidden cursor-pointer max-w-[160px]"
            >
              <option value="all">All Types</option>
              {achievementTypes.map(type => (
                <option key={`type-${type}`} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          {/* Date Range Filter */}
          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-md border border-purple-200 shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-purple-600 shrink-0" />
            <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider">Date:</span>
            <input
              type="date"
              value={achieveDateStart}
              onChange={e => setAchieveDateStart(e.target.value)}
              className="text-xs border-0 bg-transparent text-slate-700 focus:outline-hidden p-0 cursor-pointer"
              title="From Date"
            />
            <span className="text-slate-400 font-bold">-</span>
            <input
              type="date"
              value={achieveDateEnd}
              onChange={e => setAchieveDateEnd(e.target.value)}
              className="text-xs border-0 bg-transparent text-slate-700 focus:outline-hidden p-0 cursor-pointer"
              title="To Date"
            />
          </div>
        </div>

        {/* Reset Filters button if any active */}
        {(achieveStatusFilter !== "all" || achieveTypeFilter !== "all" || achieveClientFilter !== "all" || achieveDateStart || achieveDateEnd) && (
          <button
            onClick={() => {
              setAchieveStatusFilter("all")
              setAchieveTypeFilter("all")
              setAchieveClientFilter("all")
              setAchieveDateStart("")
              setAchieveDateEnd("")
            }}
            className="text-xs font-bold text-purple-700 hover:text-purple-900 bg-purple-100 hover:bg-purple-200 px-3 py-1 rounded-md transition-colors shrink-0 cursor-pointer"
          >
            Reset Filters
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {filteredAchievementDeliverables.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <Layers className="w-12 h-12 text-slate-200" />
            <p className="text-sm font-semibold text-slate-400">
              {achievementDeliverables.length === 0 ? "No deliverables assigned to you yet" : "No deliverables match the selected filters"}
            </p>
            <p className="text-xs text-slate-400">
              {achievementDeliverables.length === 0 ? "Deliverables assigned directly to you by a manager will appear here." : "Try clearing your filters or picking a broader date range."}
            </p>
          </div>
        ) : (
          <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[960px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                  <th className="px-3 py-3 w-12 text-center">#</th>
                  <th className="px-3 py-3">Deliverable Name</th>
                  <th className="px-3 py-3">Client / Contract</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Deliverable Owner</th>
                  <th className="px-3 py-3 whitespace-nowrap">Request Date</th>
                  <th className="px-3 py-3 whitespace-nowrap">Due Date</th>
                  <th className="px-3 py-3 whitespace-nowrap">Completed Date</th>
                  <th className="px-3 py-3">Completed By</th>
                  <th className="px-3 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredAchievementDeliverables.map((d, idx) => (
                  <tr
                    key={`achieve-${d.id}`}
                    className="hover:bg-purple-50/30 transition-colors cursor-pointer"
                    onClick={() => onSelectDeliverable(d.id)}
                  >
                    <td className="px-4 py-3 text-center font-mono text-slate-400">{idx + 1}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span>#{d.id} - {d.name}</span>
                        {(d as any).isCompletedLate && (
                          <span
                            className="bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-bold px-1.5 py-0.2 rounded-full cursor-help"
                            title={(d as any).overdueReason ? `Completed Late: ${(d as any).overdueReason}` : "Completed after original deadline"}
                          >
                            Late
                          </span>
                        )}
                      </div>
                      {(d as any).overdueReason && (
                        <p className="text-[10px] text-amber-700 italic font-normal mt-0.5 line-clamp-1" title={(d as any).overdueReason}>
                          Reason: {(d as any).overdueReason}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {d.client_name ?? d.contract_title ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-500 capitalize">
                      {d.type ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-700 font-medium">
                      <span className="truncate max-w-[160px] block" title={d.mainAssigneeName}>
                        {d.mainAssigneeName}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {d.requestDateFormatted}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {d.dueDateFormatted}
                    </td>
                    <td className="px-3 py-3 text-slate-600 whitespace-nowrap">
                      {d.isDone ? (
                        <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{d.completedDateFormatted}</span>
                        </div>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-slate-700 font-medium">
                      {d.isDone && d.completedByName && d.completedByName !== "—" ? (
                        <span className="truncate max-w-[160px] block" title={d.completedByName}>
                          {d.completedByName}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {d.isDone ? (
                        <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold px-2.5 py-0.5 rounded-full text-[10px] uppercase">
                          Done
                        </span>
                      ) : (
                        <span className={cn(
                          "font-bold px-2.5 py-0.5 rounded-full text-[10px] uppercase border",
                          STATUS_BADGE[d.status] ?? STATUS_BADGE.pending
                        )}>
                          {formatStatusLabel(d.status)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <span>Showing {filteredAchievementDeliverables.length} of {achievementDeliverables.length} deliverables</span>
              <span>Click any row to open in Deliverables Workspace</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
})
