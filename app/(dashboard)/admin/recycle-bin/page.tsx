"use client"

import { useEffect, useState, useCallback } from "react"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { workApi } from "@/lib/work-api"
import { appConfirm } from "@/lib/app-dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import {
  RotateCcw, Trash2, AlertTriangle, RefreshCw,
  FolderKanban, CheckSquare, ClipboardList, Receipt, Users, Inbox,
  Clock, PackageOpen,
} from "lucide-react"
import { formatDistanceToNow } from "date-fns"

interface RecycleItem {
  type:       string
  id:         number
  label:      string
  deleted_at: string
  expires_at: string
  days_left:  number
}

const TYPE_META: Record<string, { label: string; Icon: React.ElementType; bg: string; text: string; border: string }> = {
  project:       { label: "Project",       Icon: FolderKanban,  bg: "bg-blue-500/10",   text: "text-blue-600",   border: "border-blue-500/20"   },
  task:          { label: "Task",          Icon: CheckSquare,   bg: "bg-violet-500/10", text: "text-violet-600", border: "border-violet-500/20" },
  approval:      { label: "Approval",      Icon: ClipboardList, bg: "bg-amber-500/10",  text: "text-amber-600",  border: "border-amber-500/20"  },
  invoice:       { label: "Invoice",       Icon: Receipt,       bg: "bg-emerald-500/10",text: "text-emerald-600",border: "border-emerald-500/20"},
  client:        { label: "Client",        Icon: Users,         bg: "bg-rose-500/10",   text: "text-rose-600",   border: "border-rose-500/20"   },
  inbox_request: { label: "Inbox Request", Icon: Inbox,         bg: "bg-orange-500/10", text: "text-orange-600", border: "border-orange-500/20" },
}

export default function RecycleBinPage() {
  const [items,   setItems]   = useState<RecycleItem[]>([])
  const [loading, setLoading] = useState(true)
  const [acting,  setActing]  = useState<string | null>(null)
  const [filter,  setFilter]  = useState<string>("all")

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

  const filtered = filter === "all" ? items : items.filter(i => i.type === filter)
  const expiringSoon = items.filter(i => i.days_left <= 3).length

  const typeKeys = Object.keys(TYPE_META).filter(k => items.some(i => i.type === k))

  return (
    <div className="w-full p-3 md:p-4 space-y-3 select-none">

      {/* ═══ HEADER ═══════════════════════════════════════════════════════════ */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-rose-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <Trash2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-[15px] font-bold tracking-tight text-foreground leading-none">
                Recycle Bin
              </h1>
              {expiringSoon > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-600 border border-rose-500/20">
                  <AlertTriangle className="w-3 h-3" />
                  {expiringSoon} expiring soon
                </span>
              )}
            </div>
            <p className="text-[10.5px] text-muted-foreground mt-0.5 leading-tight">
              Deleted records are retained for <strong>30 days</strong> then auto-purged. Restore before expiry.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => load()}
            disabled={loading}
            className="h-7 px-2.5 text-[11px] gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {/* ═══ KPI CHIP STRIP ═══════════════════════════════════════════════════ */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {/* Total */}
        <div className="bg-card border border-border/50 rounded-lg px-3 py-2 flex flex-col leading-none col-span-1">
          <span className="text-[14px] font-black tabular-nums text-foreground leading-none">{items.length}</span>
          <span className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wide leading-none mt-1">Total Items</span>
        </div>
        {/* Per type */}
        {Object.entries(TYPE_META).map(([key, meta]) => {
          const count = items.filter(i => i.type === key).length
          return (
            <button
              key={key}
              onClick={() => setFilter(filter === key ? "all" : key)}
              className={cn(
                "flex flex-col leading-none px-3 py-2 rounded-lg border transition-all text-left cursor-pointer",
                filter === key
                  ? cn(meta.bg, meta.border, "border")
                  : "bg-card border-border/50 hover:border-primary/30 hover:bg-muted/30"
              )}
            >
              <span className={cn("text-[14px] font-black tabular-nums leading-none", filter === key ? meta.text : "text-foreground")}>
                {count}
              </span>
              <span className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wide leading-none mt-1 truncate">
                {meta.label}
              </span>
            </button>
          )
        })}
      </div>

      {/* ═══ TABLE ════════════════════════════════════════════════════════════ */}
      {loading ? (
        <Card className="border-border/60 bg-card/90">
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground/30" />
            <p className="text-[12px] text-muted-foreground/50 font-medium">Loading recycle bin…</p>
          </div>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="border-border/60 bg-card/90">
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="w-14 h-14 rounded-2xl bg-muted/50 flex items-center justify-center">
              <PackageOpen className="h-7 w-7 text-muted-foreground/30" />
            </div>
            <div className="text-center">
              <p className="text-[13px] font-semibold text-muted-foreground">
                {filter === "all" ? "Recycle bin is empty" : `No ${TYPE_META[filter]?.label ?? filter}s in bin`}
              </p>
              <p className="text-[11px] text-muted-foreground/50 mt-0.5">Nothing deleted recently.</p>
            </div>
            {filter !== "all" && (
              <Button variant="ghost" size="sm" className="h-7 text-[11px]" onClick={() => setFilter("all")}>
                Show all items
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <Card className="border-border/60 bg-card/90 shadow-sm overflow-hidden">
          {/* Table header */}
          <div className="grid grid-cols-[1fr_auto_auto_auto_auto] items-center gap-2 px-3.5 py-2 bg-muted/30 border-b border-border/40">
            <span className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-[0.1em]">Item</span>
            <span className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-[0.1em] w-20 hidden sm:block">Type</span>
            <span className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-[0.1em] w-24 hidden md:block">Deleted</span>
            <span className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-[0.1em] w-20">Expires</span>
            <span className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-[0.1em] w-36 text-right">Actions</span>
          </div>

          {/* Rows */}
          <div className="divide-y divide-border/30">
            {filtered.map((item) => {
              const meta = TYPE_META[item.type] ?? { label: item.type, Icon: Trash2, bg: "bg-muted/40", text: "text-muted-foreground", border: "border-border/30" }
              const { Icon } = meta
              const isExpiringSoon = item.days_left <= 3
              const isActingRestore = acting === `r-${item.type}-${item.id}`
              const isActingPurge   = acting === `p-${item.type}-${item.id}`

              return (
                <div
                  key={`${item.type}-${item.id}`}
                  className="grid grid-cols-[1fr_auto_auto_auto_auto] items-center gap-2 px-3.5 py-2.5 hover:bg-muted/25 transition-colors group"
                >
                  {/* Label */}
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={cn("w-6 h-6 rounded-md flex items-center justify-center shrink-0 border", meta.bg, meta.border)}>
                      <Icon className={cn("h-3.5 w-3.5", meta.text)} />
                    </div>
                    <span className="text-[12.5px] font-medium text-foreground truncate">{item.label}</span>
                  </div>

                  {/* Type badge */}
                  <div className="w-20 hidden sm:block">
                    <span className={cn("inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border", meta.bg, meta.text, meta.border)}>
                      {meta.label}
                    </span>
                  </div>

                  {/* Deleted */}
                  <div className="w-24 hidden md:block">
                    <span className="text-[11px] text-muted-foreground/60">
                      {formatDistanceToNow(new Date(item.deleted_at), { addSuffix: true })}
                    </span>
                  </div>

                  {/* Expires */}
                  <div className="w-20">
                    {isExpiringSoon ? (
                      <span className="flex items-center gap-1 text-rose-600">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        <span className="text-[11px] font-bold">{item.days_left}d</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-muted-foreground/50">
                        <Clock className="h-3 w-3 shrink-0" />
                        <span className="text-[11px]">{item.days_left}d</span>
                      </span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="w-36 flex items-center justify-end gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 px-2.5 text-[11px] gap-1 border-border/60 hover:border-primary/40 hover:text-primary"
                      disabled={!!acting}
                      onClick={() => restore(item.type, item.id)}
                    >
                      <RotateCcw className={cn("h-3 w-3", isActingRestore && "animate-spin")} />
                      {isActingRestore ? "Restoring…" : "Restore"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-2 text-[11px] gap-1 text-muted-foreground/60 hover:text-rose-600 hover:bg-rose-500/10"
                      disabled={!!acting}
                      onClick={() => purge(item.type, item.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                      {isActingPurge ? "…" : <span className="hidden sm:inline">Delete</span>}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      {/* ═══ FOOTER NOTE ══════════════════════════════════════════════════════ */}
      <p className="text-[10.5px] text-muted-foreground/40 text-center pb-1">
        Auto-purge runs daily at 02:00 · Items older than 30 days are permanently deleted with an audit log entry
      </p>
    </div>
  )
}
