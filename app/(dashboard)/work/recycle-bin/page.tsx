"use client"

import { useEffect, useState, useCallback } from "react"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { workApi } from "@/lib/work-api"
import { appConfirm } from "@/lib/app-dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  RotateCcw, Trash2, AlertTriangle, RefreshCw,
  FolderKanban, CheckSquare, ClipboardList, Receipt, Users, Inbox,
} from "lucide-react"
import { formatDistanceToNow } from "date-fns"

interface RecycleItem {
  type:        string
  id:          number
  label:       string
  deleted_at:  string
  expires_at:  string
  days_left:   number
}

const TYPE_META: Record<string, { label: string; Icon: React.ElementType; color: string }> = {
  project:       { label: "Project",       Icon: FolderKanban,  color: "bg-blue-100 text-blue-700"    },
  task:          { label: "Task",          Icon: CheckSquare,   color: "bg-purple-100 text-purple-700" },
  approval:      { label: "Approval",      Icon: ClipboardList, color: "bg-amber-100 text-amber-700"  },
  invoice:       { label: "Invoice",       Icon: Receipt,       color: "bg-green-100 text-green-700"  },
  client:        { label: "Client",        Icon: Users,         color: "bg-red-100 text-red-700"      },
  inbox_request: { label: "Inbox Request", Icon: Inbox,         color: "bg-orange-100 text-orange-700" },
}

export default function RecycleBinPage() {
  const [items,   setItems]   = useState<RecycleItem[]>([])
  const [loading, setLoading] = useState(true)
  const [acting,  setActing]  = useState<string | null>(null)

  const load = useCallback(async (background = false) => {
    if (!background) setLoading(true)
    try {
      const data = await workApi.getRecycleBin()
      setItems(Array.isArray(data) ? data : (data as any)?.data ?? [])
    } catch { /* silent */ }
    finally  { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])
  useAutoRefresh((background) => load(background), 30_000)

  const restore = async (type: string, id: number) => {
    const key = `r-${type}-${id}`
    setActing(key)
    try   { await workApi.restoreFromBin(type, id); await load() }
    catch { /* silent */ }
    finally { setActing(null) }
  }

  const purge = async (type: string, id: number) => {
    if (!(await appConfirm("Permanently delete? This CANNOT be undone."))) return
    const key = `p-${type}-${id}`
    setActing(key)
    try   { await workApi.purgeFromBin(type, id); await load() }
    catch { /* silent */ }
    finally { setActing(null) }
  }

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Recycle Bin</h1>
          <p className="text-sm text-gray-500 mt-1">
            Deleted records are kept for&nbsp;<strong>30 days</strong> then permanently purged.
            Restore anything here before it expires.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => load()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Counts */}
      {!loading && items.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {Object.entries(TYPE_META).map(([key, meta]) => {
            const count = items.filter(i => i.type === key).length
            const { Icon } = meta
            return (
              <div key={key} className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-center gap-3">
                <Icon className="h-4 w-4 text-gray-400 shrink-0" />
                <div>
                  <p className="text-lg font-bold text-gray-900 leading-none">{count}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{meta.label}</p>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="text-center py-20 text-gray-400">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-3 opacity-40" />
          Loading…
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-gray-200">
          <Trash2 className="h-12 w-12 mx-auto mb-3 text-gray-200" />
          <p className="text-lg font-semibold text-gray-400">Recycle bin is empty</p>
          <p className="text-sm text-gray-400 mt-1">Nothing has been deleted recently.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-5 py-3.5 font-semibold text-gray-500 text-xs uppercase tracking-wide">Item</th>
                <th className="text-left px-4 py-3.5 font-semibold text-gray-500 text-xs uppercase tracking-wide">Type</th>
                <th className="text-left px-4 py-3.5 font-semibold text-gray-500 text-xs uppercase tracking-wide hidden sm:table-cell">Deleted</th>
                <th className="text-left px-4 py-3.5 font-semibold text-gray-500 text-xs uppercase tracking-wide">Expires</th>
                <th className="text-right px-5 py-3.5 font-semibold text-gray-500 text-xs uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {items.map((item) => {
                const meta = TYPE_META[item.type] ?? { label: item.type, Icon: Trash2, color: "bg-gray-100 text-gray-600" }
                const { Icon } = meta
                const isExpiringSoon = item.days_left <= 3

                return (
                  <tr key={`${item.type}-${item.id}`} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-gray-400 shrink-0" />
                        <span className="font-medium text-gray-900">{item.label}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${meta.color}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-gray-400 text-xs hidden sm:table-cell">
                      {formatDistanceToNow(new Date(item.deleted_at), { addSuffix: true })}
                    </td>
                    <td className="px-4 py-3.5">
                      {isExpiringSoon ? (
                        <span className="flex items-center gap-1 text-red-600 text-xs font-semibold">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          {item.days_left}d left
                        </span>
                      ) : (
                        <span className="text-gray-400 text-xs">{item.days_left}d left</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs rounded-lg"
                          disabled={!!acting}
                          onClick={() => restore(item.type, item.id)}
                        >
                          <RotateCcw className="h-3 w-3 mr-1" />
                          {acting === `r-${item.type}-${item.id}` ? "Restoring…" : "Restore"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs rounded-lg text-red-600 hover:bg-red-50 hover:text-red-700"
                          disabled={!!acting}
                          onClick={() => purge(item.type, item.id)}
                        >
                          <Trash2 className="h-3 w-3 mr-1" />
                          {acting === `p-${item.type}-${item.id}` ? "Deleting…" : "Delete"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-gray-400 text-center">
        Permanent deletion runs automatically every day at 02:00.
        Records in the bin for more than 30 days are purged with a final audit log entry.
      </p>
    </div>
  )
}
