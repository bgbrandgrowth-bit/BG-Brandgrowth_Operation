"use client"

import { useCallback, useEffect, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Clapperboard, Plus, Search, Loader2, AlertCircle, RefreshCw,
  Film, CalendarDays,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  productionScriptApi,
  VideoProductionSummary,
  ProductionStatus,
  PRODUCTION_STATUS_LABELS,
  PRODUCTION_STATUS_COLORS,
  VIDEO_TYPE_LABELS,
  VideoType,
  PRODUCTION_STATUSES,
  VIDEO_TYPES,
} from "@/lib/production-script-api"
import { ProductionScriptDialog } from "@/components/studio/production-script-dialog"

const STATUS_DOT: Record<ProductionStatus, string> = {
  pre_production:  "bg-slate-400",
  production:      "bg-blue-500",
  post_production: "bg-purple-500",
  review:          "bg-amber-500",
  delivered:       "bg-green-500",
  cancelled:       "bg-red-400",
}

export default function ProductionsPage() {
  const [items, setItems] = useState<VideoProductionSummary[]>([])
  const [stats, setStats] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [typeFilter, setTypeFilter] = useState("all")
  const [page, setPage] = useState(1)
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 15, total: 0 })
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const load = useCallback(async (p = 1, append = false) => {
    try {
      append ? setLoadingMore(true) : setLoading(true)
      setError(null)
      const res = await productionScriptApi.list({
        search: search || undefined,
        status: statusFilter,
        video_type: typeFilter,
        page: p,
        per_page: 15,
      })
      setItems(prev => append ? [...prev, ...res.items] : res.items)
      setStats(res.stats)
      setMeta(res.meta)
      setPage(p)
    } catch {
      setError("Failed to load productions.")
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [search, statusFilter, typeFilter])

  useEffect(() => { load(1) }, [load])

  const openDialog = (id?: number) => { setSelectedId(id ?? null); setDialogOpen(true) }
  const handleDialogClose = (refreshed?: boolean) => {
    setDialogOpen(false)
    setSelectedId(null)
    if (refreshed) load(1)
  }

  return (
    <main className="main-content min-h-screen bg-background">

      {/* Header */}
      <header className="border-b bg-card px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Video Productions</h1>
            <p className="text-sm text-muted-foreground">Manage scripts, scenes, cast, and production documents</p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => openDialog()}>
              <Plus className="h-4 w-4 mr-2" />New Production
            </Button>
          </div>
        </div>
      </header>

      <div className="p-6 space-y-5">

        {/* Status filter pills */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => { setStatusFilter("all"); setPage(1) }}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
              statusFilter === "all"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground"
            )}
          >
            All
            <span className={cn("rounded-full px-1.5 text-[10px] font-bold tabular-nums",
              statusFilter === "all" ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
            )}>{meta.total}</span>
          </button>
          {PRODUCTION_STATUSES.filter(s => s !== "cancelled").map((s) => (
            <button
              key={s}
              onClick={() => { setStatusFilter(statusFilter === s ? "all" : s); setPage(1) }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                statusFilter === s
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground"
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", STATUS_DOT[s])} />
              {PRODUCTION_STATUS_LABELS[s]}
              <span className={cn("rounded-full px-1.5 text-[10px] font-bold tabular-nums",
                statusFilter === s ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
              )}>{stats[s] ?? 0}</span>
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search productions, clients, directors…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              className="pl-9"
            />
          </div>
          <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setPage(1) }}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {VIDEO_TYPES.map((t) => (
                <SelectItem key={t} value={t}>{VIDEO_TYPE_LABELS[t as VideoType]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="ghost" size="icon" onClick={() => load(1)} title="Refresh">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3 text-muted-foreground">
            <AlertCircle className="h-8 w-8" />
            <p>{error}</p>
            <Button variant="outline" onClick={() => load(1)}>Try Again</Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4 text-muted-foreground">
            <Clapperboard className="h-12 w-12 opacity-30" />
            <div className="text-center">
              <p className="font-medium">No productions found</p>
              <p className="text-sm mt-1">Try adjusting filters or create a new production</p>
            </div>
            <Button onClick={() => openDialog()}>
              <Plus className="h-4 w-4 mr-2" />New Production
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {items.map((p) => (
                <ProductionCard key={p.id} production={p} onClick={() => openDialog(p.id)} />
              ))}
            </div>
            <div className="flex items-center justify-between pt-2">
              <p className="text-sm text-muted-foreground">
                Showing {items.length} of {meta.total} productions
              </p>
              {page < meta.last_page && (
                <Button variant="outline" size="sm" disabled={loadingMore} onClick={() => load(page + 1, true)}>
                  {loadingMore && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                  Load More
                </Button>
              )}
            </div>
          </>
        )}

      </div>

      {dialogOpen && (
        <ProductionScriptDialog
          productionId={selectedId}
          open={dialogOpen}
          onClose={handleDialogClose}
        />
      )}
    </main>
  )
}

// ── Production Card ───────────────────────────────────────────────────────────

function ProductionCard({
  production: p,
  onClick,
}: {
  production: VideoProductionSummary
  onClick: () => void
}) {
  const checklistPct = p.checklist_count > 0
    ? Math.round((p.checklist_done_count / p.checklist_count) * 100)
    : 0

  return (
    <div
      onClick={onClick}
      className="group cursor-pointer rounded-xl border bg-card shadow-sm hover:shadow-md hover:border-primary/40 transition-all flex flex-col"
    >
      {/* Top section */}
      <div className="p-4 pb-3 flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <span className={cn(
            "inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full mb-2",
            PRODUCTION_STATUS_COLORS[p.status as ProductionStatus]
          )}>
            <span className={cn("w-1.5 h-1.5 rounded-full", STATUS_DOT[p.status as ProductionStatus])} />
            {PRODUCTION_STATUS_LABELS[p.status as ProductionStatus]}
          </span>
          <h3 className="text-sm font-semibold leading-tight line-clamp-2 text-foreground">{p.title}</h3>
          {p.client_name && (
            <p className="text-xs text-muted-foreground truncate mt-1">{p.client_name}</p>
          )}
        </div>
        <div className="shrink-0 rounded-lg bg-primary/10 p-1.5 text-primary group-hover:bg-primary/20 transition-colors">
          <Clapperboard className="h-4 w-4" />
        </div>
      </div>

      {/* Deliverable */}
      {p.deliverable_name && (
        <div className="px-4 pb-2">
          <div className="flex items-center gap-1.5 text-xs text-blue-600 bg-blue-50 dark:bg-blue-950/30 dark:text-blue-400 px-2 py-1 rounded-md">
            <Film className="h-3 w-3 shrink-0" />
            <span className="truncate">{p.deliverable_name}</span>
          </div>
        </div>
      )}

      {/* Type + format */}
      {(p.video_type || p.format) && (
        <div className="px-4 pb-2 flex items-center gap-2">
          {p.video_type && (
            <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-normal">
              {VIDEO_TYPE_LABELS[p.video_type as VideoType]}
            </Badge>
          )}
          {p.format && (
            <span className="font-mono text-[10px] text-muted-foreground">{p.format}</span>
          )}
        </div>
      )}

      {/* Mini stats */}
      <div className="px-4 pb-3 mt-auto">
        <div className="grid grid-cols-3 border rounded-lg overflow-hidden">
          <div className="flex flex-col items-center py-2 text-center border-r">
            <span className="text-sm font-bold leading-none">{p.scenes_count}</span>
            <span className="text-[10px] text-muted-foreground mt-0.5">Scenes</span>
          </div>
          <div className="flex flex-col items-center py-2 text-center border-r">
            <span className="text-sm font-bold leading-none">{p.cast_count}</span>
            <span className="text-[10px] text-muted-foreground mt-0.5">Cast</span>
          </div>
          <div className="flex flex-col items-center py-2 text-center">
            <span className="text-sm font-bold leading-none">{checklistPct}%</span>
            <span className="text-[10px] text-muted-foreground mt-0.5">Done</span>
          </div>
        </div>
      </div>

      {/* Footer: shoot date + checklist */}
      {(p.shoot_date || p.checklist_count > 0) && (
        <div className="border-t px-4 py-2.5 space-y-2">
          {p.shoot_date && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarDays className="h-3 w-3" />
              <span>{new Date(p.shoot_date).toLocaleDateString()}</span>
            </div>
          )}
          {p.checklist_count > 0 && (
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>Checklist</span>
                <span>{p.checklist_done_count}/{p.checklist_count}</span>
              </div>
              <div className="h-1 bg-muted rounded-full overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-all", checklistPct === 100 ? "bg-green-500" : "bg-primary")}
                  style={{ width: `${checklistPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}