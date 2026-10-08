"use client"

import { useCallback, useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Clapperboard, Info, Film, Camera, Users, Package, MapPin, CheckSquare,
  Wrench, Plus, Trash2, Pencil, Loader2, Check, X, Copy, ExternalLink,
  ChevronDown, ChevronRight, ChevronUp, Search, FileText,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  productionScriptApi,
  VideoProductionDetail,
  ProductionScene,
  ProductionCast,
  ProductionProp,
  ProductionLocation,
  ProductionChecklistItem,
  ProductionMaterial,
  ProductionShot,
  ProductionStatus,
  VideoType,
  ChecklistPhase,
  DeliverableLookup,
  RequestLookup,
  PRODUCTION_STATUS_LABELS,
  PRODUCTION_STATUS_COLORS,
  VIDEO_TYPE_LABELS,
  CHECKLIST_PHASE_LABELS,
  SHOT_TYPE_LABELS,
  PRODUCTION_STATUSES,
  VIDEO_TYPES,
} from "@/lib/production-script-api"

interface ProductionScriptDialogProps {
  productionId: number | null
  open: boolean
  onClose: (refreshed?: boolean) => void
}

export function ProductionScriptDialog({ productionId, open, onClose }: ProductionScriptDialogProps) {
  const [production, setProduction] = useState<VideoProductionDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)

  const isNew = !(production?.id ?? productionId)

  const loadProduction = useCallback(async () => {
    if (!productionId) return
    try {
      setLoading(true)
      const data = await productionScriptApi.get(productionId)
      setProduction(data)
    } catch {
      // leave empty
    } finally {
      setLoading(false)
    }
  }, [productionId])

  useEffect(() => {
    if (open) {
      if (productionId) {
        loadProduction()
      } else {
        setProduction(null)
      }
      setDirty(false)
    }
  }, [open, productionId, loadProduction])

  // ─── Save overview ────────────────────────────────────────────────────────

  const handleSaveOverview = async (data: Partial<VideoProductionDetail>) => {
    try {
      setSaving(true)
      if (production?.id) {
        await productionScriptApi.update(production.id, data)
        await loadProduction()
        setDirty(false)
      } else {
        const res = await productionScriptApi.create(data)
        // Load the full production now
        const full = await productionScriptApi.get(res.data.id)
        setProduction(full)
        setDirty(false)
      }
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!production) return
    try {
      setSaving(true)
      await productionScriptApi.remove(production.id)
      onClose(true)
    } finally {
      setSaving(false)
    }
  }

  const copyCallsheetLink = () => {
    if (!production?.callsheet_token) return
    const url = `${window.location.origin}/studio/callsheet/${production.callsheet_token}`
    navigator.clipboard.writeText(url)
  }

  const openCallsheetPopup = () => {
    if (!production?.callsheet_token) return
    try {
      // Fast fallback for popup: pre-seed data in localStorage before opening.
      localStorage.setItem(`callsheet_cache_${production.callsheet_token}`, JSON.stringify(production))
    } catch {
      // Ignore storage errors (private mode / quota) and continue opening popup.
    }
    const url = `${window.location.origin}/studio/callsheet/${production.callsheet_token}`
    const popup = window.open(
      url,
      "videoCallsheetFullView",
      "popup=yes,width=1440,height=900,menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes"
    )

    // Fallback when browser blocks popups.
    if (!popup) {
      window.open(url, "_blank", "noopener,noreferrer")
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(dirty) }}>
        <DialogContent className="max-w-6xl max-h-[95vh] flex flex-col p-0 gap-0">
          <DialogHeader className="px-6 py-4 border-b shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Clapperboard className="h-5 w-5 text-primary shrink-0" />
                <DialogTitle className="text-base truncate">
                  {isNew ? "New Video Production" : (production?.title ?? "Loading…")}
                </DialogTitle>
                {production && (
                  <Badge className={cn("shrink-0", PRODUCTION_STATUS_COLORS[production.status as ProductionStatus])}>
                    {PRODUCTION_STATUS_LABELS[production.status as ProductionStatus]}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {production?.callsheet_token && (
                  <Button variant="outline" size="sm" onClick={openCallsheetPopup} title="Open full call sheet view">
                    <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                    Full View
                  </Button>
                )}
                {production?.callsheet_token && (
                  <Button variant="outline" size="sm" onClick={copyCallsheetLink} title="Copy actor call sheet link">
                    <Copy className="h-3.5 w-3.5 mr-1.5" />
                    Actor Link
                  </Button>
                )}
              </div>
            </div>
          </DialogHeader>

          {loading ? (
            <div className="flex-1 flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="flex flex-1 min-h-0 overflow-hidden">
              {/* ── Left sidebar navigation ───────────────────────────── */}
              <nav className="w-44 shrink-0 border-r bg-muted/20 py-3 overflow-y-auto hidden sm:flex flex-col gap-0.5 px-2">
                {([
                  { id: "section-overview", icon: <Info className="h-3.5 w-3.5" />, label: "Overview", count: undefined as number | undefined },
                  { id: "section-scenes", icon: <Film className="h-3.5 w-3.5" />, label: "Script & Scenes", count: production?.scenes.length },
                  { id: "section-cast", icon: <Users className="h-3.5 w-3.5" />, label: "Cast", count: production?.cast.length },
                  { id: "section-props", icon: <Package className="h-3.5 w-3.5" />, label: "Props", count: production?.props.length },
                  { id: "section-locations", icon: <MapPin className="h-3.5 w-3.5" />, label: "Locations", count: production?.locations.length },
                  { id: "section-checklist", icon: <CheckSquare className="h-3.5 w-3.5" />, label: "Checklist", count: production?.checklist.length },
                  { id: "section-materials", icon: <Wrench className="h-3.5 w-3.5" />, label: "Materials", count: production?.materials?.length },
                ] as { id: string; icon: React.ReactNode; label: string; count: number | undefined }[]).map(({ id, icon, label, count }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                    className="flex items-center gap-2 px-2 py-2 text-xs rounded-md hover:bg-accent hover:text-accent-foreground text-left transition-colors text-muted-foreground w-full"
                  >
                    {icon}
                    <span className="flex-1 truncate">{label}</span>
                    {count != null && count > 0 && (
                      <span className="text-[10px] bg-muted rounded px-1 tabular-nums">{count}</span>
                    )}
                  </button>
                ))}
              </nav>

              {/* ── Scrollable content ─────────────────────────────────── */}
              <div className="flex-1 overflow-y-auto">
                {/* Overview — always visible */}
                <div id="section-overview" className="px-5 pt-4 pb-0">
                  <OverviewTab
                    production={production}
                    saving={saving}
                    onSave={handleSaveOverview}
                    onDirty={() => setDirty(true)}
                    canArchive={!!production}
                    onArchive={() => setDeleteConfirm(true)}
                    onClose={() => onClose(dirty)}
                  />
                </div>

                {production && (
                  <>
                    <div className="mx-6 border-t" />
                    <div id="section-scenes" className="px-6 py-5">
                      <div className="flex items-center gap-2 mb-5">
                        <div className="h-5 w-1 rounded-full bg-primary" />
                        <h2 className="text-sm font-semibold">Script & Scenes</h2>
                        {production.scenes.length > 0 && <span className="text-xs text-muted-foreground">({production.scenes.length})</span>}
                      </div>
                      <ScenesTab production={production} onRefresh={loadProduction} />
                    </div>

                    <div className="mx-6 border-t" />
                    <div id="section-cast" className="px-6 py-5">
                      <div className="flex items-center gap-2 mb-5">
                        <div className="h-5 w-1 rounded-full bg-primary" />
                        <h2 className="text-sm font-semibold">Cast & Actors</h2>
                        {production.cast.length > 0 && <span className="text-xs text-muted-foreground">({production.cast.length})</span>}
                      </div>
                      <CastTab production={production} onRefresh={loadProduction} />
                    </div>

                    <div className="mx-6 border-t" />
                    <div id="section-props" className="px-6 py-5">
                      <div className="flex items-center gap-2 mb-5">
                        <div className="h-5 w-1 rounded-full bg-primary" />
                        <h2 className="text-sm font-semibold">Props</h2>
                        {production.props.length > 0 && <span className="text-xs text-muted-foreground">({production.props.length})</span>}
                      </div>
                      <PropsTab production={production} onRefresh={loadProduction} />
                    </div>

                    <div className="mx-6 border-t" />
                    <div id="section-locations" className="px-6 py-5">
                      <div className="flex items-center gap-2 mb-5">
                        <div className="h-5 w-1 rounded-full bg-primary" />
                        <h2 className="text-sm font-semibold">Shooting Locations</h2>
                        {production.locations.length > 0 && <span className="text-xs text-muted-foreground">({production.locations.length})</span>}
                      </div>
                      <LocationsTab production={production} onRefresh={loadProduction} />
                    </div>

                    <div className="mx-6 border-t" />
                    <div id="section-checklist" className="px-6 py-5">
                      <div className="flex items-center gap-2 mb-5">
                        <div className="h-5 w-1 rounded-full bg-primary" />
                        <h2 className="text-sm font-semibold">Checklists</h2>
                        {production.checklist.length > 0 && <span className="text-xs text-muted-foreground">({production.checklist.length})</span>}
                      </div>
                      <ChecklistTab production={production} onRefresh={loadProduction} />
                    </div>

                    <div className="mx-6 border-t" />
                    <div id="section-materials" className="px-6 py-5 pb-10">
                      <div className="flex items-center gap-2 mb-5">
                        <div className="h-5 w-1 rounded-full bg-primary" />
                        <h2 className="text-sm font-semibold">Equipment & Materials</h2>
                        {production.materials && production.materials.length > 0 && <span className="text-xs text-muted-foreground">({production.materials.length})</span>}
                      </div>
                      <MaterialsTab production={production} onRefresh={loadProduction} />
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteConfirm} onOpenChange={setDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive this production?</AlertDialogTitle>
            <AlertDialogDescription>
              This will archive "{production?.title}" and all its scenes, cast, checklist, and production data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

// ─── Shared: search picker ────────────────────────────────────────────────────

interface PickerItem { id: number; primary: string; secondary?: string | null; status?: string | null }

function LinkedPicker({
  icon, selectedId, selectedLabel, search, options, loading, open, placeholder,
  onSearchChange, onFocus, onBlur, onSelect, onClear,
}: {
  icon: React.ReactNode
  selectedId: number | null
  selectedLabel: string
  search: string
  options: PickerItem[]
  loading: boolean
  open: boolean
  placeholder: string
  onSearchChange: (v: string) => void
  onFocus: () => void
  onBlur: () => void
  onSelect: (id: number, label: string) => void
  onClear: () => void
}) {
  if (selectedId) {
    return (
      <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50 text-sm">
        {icon}
        <span className="font-medium flex-1 truncate">{selectedLabel || `#${selectedId}`}</span>
        <button type="button" onClick={onClear} className="text-muted-foreground hover:text-foreground">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    )
  }
  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          className="pl-8"
          placeholder={placeholder}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          onFocus={onFocus}
          onBlur={onBlur}
        />
        {loading && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 animate-spin text-muted-foreground" />}
      </div>
      {open && options.length > 0 && (
        <div className="absolute z-50 w-full mt-1 bg-popover border rounded-md shadow-md max-h-48 overflow-y-auto">
          {options.map(o => (
            <button
              key={o.id}
              type="button"
              className="w-full text-left px-3 py-2 text-sm hover:bg-accent flex items-center gap-3"
              onMouseDown={() => onSelect(o.id, o.primary + (o.secondary ? ` — ${o.secondary}` : ""))}
            >
              <span className="flex-1 truncate font-medium">{o.primary}</span>
              {o.secondary && <span className="text-xs text-muted-foreground shrink-0">{o.secondary}</span>}
              {o.status && <Badge variant="outline" className="text-xs shrink-0 py-0">{o.status}</Badge>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Overview Tab ─────────────────────────────────────────────────────────────

interface OverviewTabProps {
  production: VideoProductionDetail | null
  saving: boolean
  onSave: (data: Partial<VideoProductionDetail>) => Promise<void>
  onDirty: () => void
  canArchive: boolean
  onArchive: () => void
  onClose: () => void
}

function OverviewTab({ production, saving, onSave, onDirty, canArchive, onArchive, onClose }: OverviewTabProps) {
  const [editing, setEditing] = useState(!production)

  const emptyForm = {
    title: production?.title ?? "",
    status: (production?.status ?? "pre_production") as ProductionStatus,
    video_type: (production?.video_type ?? "other") as VideoType,
    prod_deliverable_id: production?.prod_deliverable_id ?? null as number | null,
    prod_request_id: (production as VideoProductionDetail | null)?.prod_request_id ?? null as number | null,
    director: production?.director ?? "",
    format: production?.format ?? "",
    duration_min: production?.duration_min ? String(production.duration_min) : "",
    shoot_date: production?.shoot_date ?? "",
    wrap_date: production?.wrap_date ?? "",
    internal_notes: production?.internal_notes ?? "",
  }
  const [form, setForm] = useState(emptyForm)

  // Sync form when production data refreshes after save
  useEffect(() => {
    setForm({
      title: production?.title ?? "",
      status: (production?.status ?? "pre_production") as ProductionStatus,
      video_type: (production?.video_type ?? "other") as VideoType,
      prod_deliverable_id: production?.prod_deliverable_id ?? null,
      prod_request_id: (production as VideoProductionDetail | null)?.prod_request_id ?? null,
      director: production?.director ?? "",
      format: production?.format ?? "",
      duration_min: production?.duration_min ? String(production.duration_min) : "",
      shoot_date: production?.shoot_date ?? "",
      wrap_date: production?.wrap_date ?? "",
      internal_notes: production?.internal_notes ?? "",
    })
    setDelivLabel(production?.deliverable?.name ?? production?.deliverable_name ?? "")
    setReqLabel((production as VideoProductionDetail | null)?.request?.title ?? "")
  }, [production])

  // Deliverable picker
  const [delivLabel, setDelivLabel] = useState(production?.deliverable?.name ?? production?.deliverable_name ?? "")
  const [delivSearch, setDelivSearch] = useState("")
  const [delivOptions, setDelivOptions] = useState<DeliverableLookup[]>([])
  const [delivLoading, setDelivLoading] = useState(false)
  const [delivOpen, setDelivOpen] = useState(false)

  // Request picker
  const [reqLabel, setReqLabel] = useState((production as VideoProductionDetail | null)?.request?.title ?? "")
  const [reqSearch, setReqSearch] = useState("")
  const [reqOptions, setReqOptions] = useState<RequestLookup[]>([])
  const [reqLoading, setReqLoading] = useState(false)
  const [reqOpen, setReqOpen] = useState(false)

  useEffect(() => {
    if (!delivOpen) return
    const t = setTimeout(async () => {
      setDelivLoading(true)
      try { setDelivOptions(await productionScriptApi.lookupDeliverables(delivSearch)) }
      finally { setDelivLoading(false) }
    }, 300)
    return () => clearTimeout(t)
  }, [delivSearch, delivOpen])

  useEffect(() => {
    if (!reqOpen) return
    const t = setTimeout(async () => {
      setReqLoading(true)
      try { setReqOptions(await productionScriptApi.lookupRequests(reqSearch)) }
      finally { setReqLoading(false) }
    }, 300)
    return () => clearTimeout(t)
  }, [reqSearch, reqOpen])

  const set = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    onDirty()
  }

  const handleSubmit = () => {
    onSave({
      ...form,
      duration_min: form.duration_min ? Number(form.duration_min) : undefined,
    } as Partial<VideoProductionDetail>)
    if (production) setEditing(false)
  }

  // ── Compact view card ───────────────────────────────────────────────────
  if (!editing && production) {
    const infoItems = [
      { label: "Director", value: production.director },
      { label: "Type", value: VIDEO_TYPE_LABELS[production.video_type as VideoType] },
      { label: "Format", value: production.format },
      { label: "Duration", value: production.duration_min ? `${production.duration_min} min` : undefined },
      { label: "Shoot", value: production.shoot_date ? new Date(production.shoot_date).toLocaleDateString() : undefined },
      { label: "Wrap", value: production.wrap_date ? new Date(production.wrap_date).toLocaleDateString() : undefined },
    ].filter((i) => i.value)

    return (
      <div className="border rounded-xl bg-card overflow-hidden mb-4">
        {/* Title row */}
        <div className="flex items-start justify-between gap-3 px-5 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center flex-wrap gap-2 mb-1">
              <span className="font-semibold text-base leading-tight">{production.title}</span>
              <Badge className={cn(PRODUCTION_STATUS_COLORS[production.status as ProductionStatus])}>
                {PRODUCTION_STATUS_LABELS[production.status as ProductionStatus]}
              </Badge>
            </div>
            {production.client && (
              <p className="text-xs text-muted-foreground">
                <Users className="inline h-3 w-3 mr-1" />
                {production.client.company_name}
                {production.client.contact_name && ` · ${production.client.contact_name}`}
              </p>
            )}
            {(delivLabel || reqLabel) && (
              <div className="flex flex-wrap gap-3 mt-1">
                {delivLabel && (
                  <span className="text-xs text-muted-foreground">
                    <Film className="inline h-3 w-3 mr-1" />{delivLabel}
                  </span>
                )}
                {reqLabel && (
                  <span className="text-xs text-muted-foreground">
                    <FileText className="inline h-3 w-3 mr-1" />{reqLabel}
                  </span>
                )}
              </div>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={() => setEditing(true)} className="shrink-0">
            <Pencil className="h-3.5 w-3.5 mr-1.5" /> Edit
          </Button>
        </div>

        {/* Status stepper */}
        <div className="border-t px-5 py-2.5 overflow-x-auto">
          <div className="flex items-center gap-1">
            {(['pre_production', 'production', 'post_production', 'review', 'delivered'] as ProductionStatus[]).map((s, i, arr) => {
              const idx = arr.indexOf(production.status as ProductionStatus)
              const thisIdx = arr.indexOf(s)
              return (
                <div key={s} className="flex items-center">
                  <div className={cn(
                    "flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap",
                    thisIdx < idx ? "bg-green-100 text-green-700" :
                    thisIdx === idx ? PRODUCTION_STATUS_COLORS[s] :
                    "bg-muted text-muted-foreground"
                  )}>
                    {thisIdx < idx && <Check className="h-3 w-3" />}
                    {PRODUCTION_STATUS_LABELS[s]}
                  </div>
                  {i < arr.length - 1 && <ChevronRight className="h-3 w-3 text-muted-foreground mx-0.5" />}
                </div>
              )
            })}
          </div>
        </div>

        {/* Info grid */}
        {infoItems.length > 0 && (
          <div className="border-t px-5 py-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-6 gap-y-2">
            {infoItems.map(({ label, value }) => (
              <div key={label}>
                <p className="text-[10px] uppercase tracking-wide font-medium text-muted-foreground">{label}</p>
                <p className="text-xs font-medium mt-0.5">{value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Internal notes */}
        {production.internal_notes && (
          <div className="border-t px-5 py-2.5">
            <p className="text-[10px] uppercase tracking-wide font-medium text-muted-foreground mb-1">Internal Notes</p>
            <p className="text-xs text-muted-foreground whitespace-pre-wrap">{production.internal_notes}</p>
          </div>
        )}

        {/* Archive */}
        {canArchive && (
          <div className="border-t px-5 py-2.5 flex justify-start">
            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive text-xs h-7" onClick={onArchive}>
              <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Recycle
            </Button>
          </div>
        )}
      </div>
    )
  }

  // ── Edit / Create form — Google Sheets style ──────────────────────────
  const cellLabel = "px-3 py-2 bg-muted/30 border-r text-xs text-muted-foreground flex items-center shrink-0 select-none"
  const cellInput = "px-2 py-1 flex items-center"
  const flatInput = "border-0 shadow-none focus-visible:ring-0 bg-transparent h-8 px-1 text-sm w-full"
  const flatSelect = "border-0 shadow-none focus-visible:ring-0 bg-transparent h-8 text-sm"

  return (
    <div className="border bg-card mb-4 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-muted/30 border-b">
        <span className="text-sm font-semibold">{production ? "Edit Production Details" : "New Production"}</span>
        {production && (
          <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => setEditing(false)}>Cancel</Button>
        )}
      </div>

      {/* Status stepper — only when editing existing */}
      {production && (
        <div className="flex items-center gap-1 overflow-x-auto px-3 py-2 border-b bg-muted/10">
          {(['pre_production', 'production', 'post_production', 'review', 'delivered'] as ProductionStatus[]).map((s, i, arr) => {
            const idx = arr.indexOf(production.status as ProductionStatus)
            const thisIdx = arr.indexOf(s)
            return (
              <div key={s} className="flex items-center">
                <div className={cn(
                  "flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap",
                  thisIdx < idx ? "bg-green-100 text-green-700" :
                  thisIdx === idx ? PRODUCTION_STATUS_COLORS[s] :
                  "bg-muted text-muted-foreground"
                )}>
                  {thisIdx < idx && <Check className="h-3 w-3" />}
                  {PRODUCTION_STATUS_LABELS[s]}
                </div>
                {i < arr.length - 1 && <ChevronRight className="h-3 w-3 text-muted-foreground mx-0.5" />}
              </div>
            )
          })}
        </div>
      )}

      {/* Sheet-style rows */}
      <div className="divide-y text-sm">

        {/* Title — full width */}
        <div className="grid grid-cols-[160px_1fr]">
          <div className={cellLabel}>Production Title *</div>
          <div className={cellInput}>
            <Input id="title" value={form.title} onChange={(e) => set("title", e.target.value)}
              placeholder="e.g. Brand Promo – Summer 2026" className={flatInput} />
          </div>
        </div>

        {/* Status | Video Type */}
        <div className="grid grid-cols-[160px_1fr_160px_1fr]">
          <div className={cellLabel}>Status</div>
          <div className={cn(cellInput, "border-r")}>
            <Select value={form.status} onValueChange={(v) => set("status", v)}>
              <SelectTrigger className={flatSelect}><SelectValue /></SelectTrigger>
              <SelectContent>
                {PRODUCTION_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>{PRODUCTION_STATUS_LABELS[s]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className={cellLabel}>Video Type</div>
          <div className={cellInput}>
            <Select value={form.video_type} onValueChange={(v) => set("video_type", v)}>
              <SelectTrigger className={flatSelect}><SelectValue /></SelectTrigger>
              <SelectContent>
                {VIDEO_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{VIDEO_TYPE_LABELS[t as VideoType]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Director | Format */}
        <div className="grid grid-cols-[160px_1fr_160px_1fr]">
          <div className={cellLabel}>Director / Lead</div>
          <div className={cn(cellInput, "border-r")}>
            <Input value={form.director} onChange={(e) => set("director", e.target.value)}
              placeholder="Director name" className={flatInput} />
          </div>
          <div className={cellLabel}>Format</div>
          <div className={cellInput}>
            <Input value={form.format} onChange={(e) => set("format", e.target.value)}
              placeholder="4K 16:9, 1080p 9:16" className={flatInput} />
          </div>
        </div>

        {/* Duration | Shoot Date */}
        <div className="grid grid-cols-[160px_1fr_160px_1fr]">
          <div className={cellLabel}>Duration (min)</div>
          <div className={cn(cellInput, "border-r")}>
            <Input type="number" min={1} value={form.duration_min}
              onChange={(e) => set("duration_min", e.target.value)}
              placeholder="e.g. 3" className={flatInput} />
          </div>
          <div className={cellLabel}>Shoot Date</div>
          <div className={cellInput}>
            <Input type="date" value={form.shoot_date}
              onChange={(e) => set("shoot_date", e.target.value)} className={flatInput} />
          </div>
        </div>

        {/* Wrap Date */}
        <div className="grid grid-cols-[160px_1fr]">
          <div className={cellLabel}>Wrap Date</div>
          <div className={cellInput}>
            <Input type="date" value={form.wrap_date}
              onChange={(e) => set("wrap_date", e.target.value)} className={flatInput} />
          </div>
        </div>

        {/* Linked Deliverable */}
        <div className="grid grid-cols-[160px_1fr]">
          <div className={cn(cellLabel, "flex-col items-start gap-0.5 py-2.5")}>
            <span>Linked Deliverable</span>
            <span className="text-[10px] font-normal opacity-70">client deliverable</span>
          </div>
          <div className="px-2 py-1.5">
            <LinkedPicker
              icon={<Film className="h-4 w-4 text-muted-foreground shrink-0" />}
              selectedId={form.prod_deliverable_id}
              selectedLabel={delivLabel}
              search={delivSearch}
              options={delivOptions.map(d => ({ id: d.id, primary: d.name, secondary: d.client_name, status: d.status }))}
              loading={delivLoading}
              open={delivOpen}
              placeholder="Search deliverables…"
              onSearchChange={(v) => { setDelivSearch(v); setDelivOpen(true) }}
              onFocus={() => setDelivOpen(true)}
              onBlur={() => setTimeout(() => setDelivOpen(false), 150)}
              onSelect={(id, label) => { setForm(f => ({ ...f, prod_deliverable_id: id, title: f.title.trim() ? f.title : label })); setDelivLabel(label); setDelivSearch(""); setDelivOpen(false); onDirty() }}
              onClear={() => { setForm(f => ({ ...f, prod_deliverable_id: null })); setDelivLabel(""); setDelivSearch(""); onDirty() }}
            />
          </div>
        </div>

        {/* Linked Request */}
        <div className="grid grid-cols-[160px_1fr]">
          <div className={cn(cellLabel, "flex-col items-start gap-0.5 py-2.5")}>
            <span>Linked Request</span>
            <span className="text-[10px] font-normal opacity-70">client request</span>
          </div>
          <div className="px-2 py-1.5">
            <LinkedPicker
              icon={<FileText className="h-4 w-4 text-muted-foreground shrink-0" />}
              selectedId={form.prod_request_id}
              selectedLabel={reqLabel}
              search={reqSearch}
              options={reqOptions.map(r => ({ id: r.id, primary: r.title, secondary: r.client_name, status: r.status }))}
              loading={reqLoading}
              open={reqOpen}
              placeholder="Search client requests…"
              onSearchChange={(v) => { setReqSearch(v); setReqOpen(true) }}
              onFocus={() => setReqOpen(true)}
              onBlur={() => setTimeout(() => setReqOpen(false), 150)}
              onSelect={(id, label) => { setForm(f => ({ ...f, prod_request_id: id, title: f.title.trim() ? f.title : label })); setReqLabel(label); setReqSearch(""); setReqOpen(false); onDirty() }}
              onClear={() => { setForm(f => ({ ...f, prod_request_id: null })); setReqLabel(""); setReqSearch(""); onDirty() }}
            />
          </div>
        </div>

        {/* Internal Notes */}
        <div className="grid grid-cols-[160px_1fr]">
          <div className={cn(cellLabel, "items-start pt-3")}>
            <div>
              <p>Internal Notes</p>
              <p className="text-[10px] font-normal opacity-70">staff only</p>
            </div>
          </div>
          <div className="px-2 py-1.5">
            <Textarea
              value={form.internal_notes}
              onChange={(e) => set("internal_notes", e.target.value)}
              placeholder="Budget notes, client quirks, internal reminders…"
              rows={2}
              className="border-0 shadow-none focus-visible:ring-0 bg-transparent resize-none text-sm px-1 w-full"
            />
          </div>
        </div>

      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-4 py-2.5 border-t bg-muted/20">
        <div>
          {canArchive && (
            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive text-xs h-7" onClick={onArchive}>
              <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Recycle
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          {!production && <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>}
          <Button size="sm" onClick={handleSubmit} disabled={saving || !form.title.trim()}>
            {saving && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
            {production ? "Save Changes" : "Create Production"}
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Scenes Tab ───────────────────────────────────────────────────────────────

function ScenesTab({ production, onRefresh }: { production: VideoProductionDetail; onRefresh: () => void }) {
  // ── Scene state ──────────────────────────────────────────────────────────
  const [editingScene, setEditingScene] = useState<ProductionScene | null>(null)
  const [addingScene, setAddingScene] = useState(false)
  const [savingScene, setSavingScene] = useState(false)
  const [expandedScenes, setExpandedScenes] = useState<Set<number>>(new Set())

  // ── Shot state (inline per scene) ────────────────────────────────────────
  const [shotTarget, setShotTarget] = useState<{ sceneId: number; editId?: number } | null>(null)
  const [savingShot, setSavingShot] = useState(false)

  const emptyScene = {
    scene_number: production.scenes.length + 1,
    name: "",
    description: "",
    location_name: "",
    time_of_day: "",
    interior_exterior: "",
    duration_min: "",
  }
  const [sceneForm, setSceneForm] = useState<typeof emptyScene>(emptyScene)

  const emptyShot = {
    shot_number: 1,
    shot_type: "",
    description: "",
    notes: "",
    camera_angle: "",
    camera_movement: "",
    duration_sec: "",
  }
  const [shotForm, setShotForm] = useState<typeof emptyShot>(emptyShot)

  const SHOT_TYPES = ["wide", "medium", "close_up", "extreme_close_up", "aerial", "POV", "over_shoulder", "cutaway", "other"]
  const CAMERA_ANGLES = ["eye_level", "high_angle", "low_angle", "dutch_angle", "birds_eye", "worms_eye"]
  const CAMERA_MOVES = ["static", "pan", "tilt", "zoom", "dolly", "tracking", "handheld", "crane", "steadicam"]

  const toggleExpand = (id: number) => {
    setExpandedScenes((prev) => {
      const s = new Set(prev)
      s.has(id) ? s.delete(id) : s.add(id)
      return s
    })
  }

  const TIME_OF_DAY_OPTS = ["none", "dawn", "morning", "afternoon", "evening", "night"]
  const INT_EXT_OPTS = ["none", "INT", "EXT", "INT/EXT"]

  // ── Scene handlers ────────────────────────────────────────────────────────

  const startAddScene = () => {
    setSceneForm({ ...emptyScene, scene_number: production.scenes.length + 1 })
    setEditingScene(null)
    setAddingScene(true)
  }

  const startEditScene = (scene: ProductionScene) => {
    setSceneForm({
      scene_number: scene.scene_number,
      name: scene.name ?? "",
      description: scene.description ?? "",
      location_name: scene.location_name ?? "",
      time_of_day: scene.time_of_day ?? "",
      interior_exterior: scene.interior_exterior ?? "",
      duration_min: scene.duration_min ? String(scene.duration_min) : "",
    })
    setEditingScene(scene)
    setAddingScene(true)
  }

  const handleSaveScene = async () => {
    try {
      setSavingScene(true)
      const payload = {
        ...sceneForm,
        duration_min: sceneForm.duration_min ? Number(sceneForm.duration_min) : undefined,
        time_of_day: sceneForm.time_of_day || undefined,
        interior_exterior: sceneForm.interior_exterior || undefined,
      }
      if (editingScene) {
        await productionScriptApi.updateScene(production.id, editingScene.id, payload as Partial<ProductionScene>)
      } else {
        await productionScriptApi.addScene(production.id, payload as Partial<ProductionScene>)
      }
      setAddingScene(false)
      setEditingScene(null)
      onRefresh()
    } finally {
      setSavingScene(false)
    }
  }

  const handleDeleteScene = async (sceneId: number) => {
    if (!confirm("Delete this scene and all its shots?")) return
    await productionScriptApi.deleteScene(production.id, sceneId)
    onRefresh()
  }

  // ── Shot handlers ─────────────────────────────────────────────────────────

  const startAddShot = (scene: ProductionScene) => {
    setShotForm({ ...emptyShot, shot_number: (scene.shots?.length ?? 0) + 1 })
    setShotTarget({ sceneId: scene.id })
    setExpandedScenes((prev) => new Set([...prev, scene.id]))
  }

  const startEditShot = (sceneId: number, shot: ProductionShot) => {
    setShotForm({
      shot_number: shot.shot_number,
      shot_type: shot.shot_type ?? "",
      description: shot.description ?? "",
      notes: shot.notes ?? "",
      camera_angle: shot.camera_angle ?? "",
      camera_movement: shot.camera_movement ?? "",
      duration_sec: shot.duration_sec ? String(shot.duration_sec) : "",
    })
    setShotTarget({ sceneId, editId: shot.id })
  }

  const handleSaveShot = async () => {
    if (!shotTarget) return
    try {
      setSavingShot(true)
      const payload = {
        shot_number: shotForm.shot_number,
        shot_type: shotForm.shot_type || undefined,
        description: shotForm.description || undefined,
        notes: shotForm.notes || undefined,
        camera_angle: shotForm.camera_angle || undefined,
        camera_movement: shotForm.camera_movement || undefined,
        duration_sec: shotForm.duration_sec ? Number(shotForm.duration_sec) : undefined,
      }
      if (shotTarget.editId) {
        await productionScriptApi.updateShot(production.id, shotTarget.sceneId, shotTarget.editId, payload as Partial<ProductionShot>)
      } else {
        await productionScriptApi.addShot(production.id, shotTarget.sceneId, payload as Partial<ProductionShot>)
      }
      setShotTarget(null)
      onRefresh()
    } finally {
      setSavingShot(false)
    }
  }

  const handleDeleteShot = async (sceneId: number, shotId: number) => {
    if (!confirm("Delete this shot?")) return
    await productionScriptApi.deleteShot(production.id, sceneId, shotId)
    onRefresh()
  }

  // ── Shared inline shot form row ─────────────────────────────────────────
  const ShotFormRow = ({ isNew, onCancel }: { isNew: boolean; onCancel: () => void }) => (
    <tr className="bg-sky-50/70 border-b">
      <td className="px-2 py-1.5 align-middle">
        <Input type="number" min={1} value={shotForm.shot_number} className="h-7 text-xs w-12 border-0 bg-white shadow-sm px-1"
          onChange={(e) => setShotForm((f) => ({ ...f, shot_number: Number(e.target.value) }))} />
      </td>
      <td className="px-2 py-1.5 align-middle">
        <Select value={shotForm.shot_type || "none"} onValueChange={(v) => setShotForm((f) => ({ ...f, shot_type: v === "none" ? "" : v }))}>
          <SelectTrigger className="h-7 text-xs border-0 bg-white shadow-sm w-28"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">—</SelectItem>
            {SHOT_TYPES.map((t) => <SelectItem key={t} value={t}>{SHOT_TYPE_LABELS[t as keyof typeof SHOT_TYPE_LABELS] ?? t}</SelectItem>)}
          </SelectContent>
        </Select>
      </td>
      <td className="px-2 py-1.5 align-middle">
        <Textarea placeholder="Action / blocking…" rows={1}
          className="text-xs resize-none border-0 bg-white shadow-sm min-h-0 h-7 py-1 leading-snug"
          value={shotForm.description} onChange={(e) => setShotForm((f) => ({ ...f, description: e.target.value }))} />
      </td>
      <td className="px-2 py-1.5 align-middle">
        <Textarea placeholder={`"Dialogue or narration…"`} rows={1}
          className="text-xs italic resize-none border-0 bg-white shadow-sm min-h-0 h-7 py-1 leading-snug"
          value={shotForm.notes} onChange={(e) => setShotForm((f) => ({ ...f, notes: e.target.value }))} />
      </td>
      <td className="px-2 py-1.5 align-middle">
        <Select value={shotForm.camera_angle || "none"} onValueChange={(v) => setShotForm((f) => ({ ...f, camera_angle: v === "none" ? "" : v }))}>
          <SelectTrigger className="h-7 text-xs border-0 bg-white shadow-sm w-24"><SelectValue placeholder="Angle" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">—</SelectItem>
            {CAMERA_ANGLES.map((a) => <SelectItem key={a} value={a}>{a.replace(/_/g, " ")}</SelectItem>)}
          </SelectContent>
        </Select>
      </td>
      <td className="px-2 py-1.5 align-middle">
        <div className="flex gap-1">
          <Button size="sm" className="h-7 text-xs px-2.5" onClick={handleSaveShot} disabled={savingShot}>
            {savingShot ? <Loader2 className="h-3 w-3 animate-spin" /> : isNew ? "Add" : "Save"}
          </Button>
          <Button variant="ghost" size="sm" className="h-7 text-xs px-2" onClick={onCancel}>✕</Button>
        </div>
      </td>
    </tr>
  )

  // ── Inline scene form row ─────────────────────────────────────────────────
  const SceneFormRow = ({ onCancel }: { onCancel: () => void }) => (
    <tr className="bg-amber-50/70 border-b">
      <td colSpan={6} className="px-3 py-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Input type="number" min={1} value={sceneForm.scene_number}
            className="h-7 text-xs w-12 border-0 bg-white shadow-sm px-1"
            onChange={(e) => setSceneForm((f) => ({ ...f, scene_number: Number(e.target.value) }))}
            placeholder="#" />
          <Input value={sceneForm.name} placeholder="Scene name…"
            className="h-7 text-xs border-0 bg-white shadow-sm flex-1 min-w-[140px]"
            onChange={(e) => setSceneForm((f) => ({ ...f, name: e.target.value }))} />
          <Select value={sceneForm.interior_exterior || "none"} onValueChange={(v) => setSceneForm((f) => ({ ...f, interior_exterior: v === "none" ? "" : v }))}>
            <SelectTrigger className="h-7 text-xs border-0 bg-white shadow-sm w-20"><SelectValue placeholder="INT/EXT" /></SelectTrigger>
            <SelectContent>{INT_EXT_OPTS.map((o) => <SelectItem key={o} value={o}>{o === "none" ? "—" : o}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={sceneForm.time_of_day || "none"} onValueChange={(v) => setSceneForm((f) => ({ ...f, time_of_day: v === "none" ? "" : v }))}>
            <SelectTrigger className="h-7 text-xs border-0 bg-white shadow-sm w-24"><SelectValue placeholder="Time" /></SelectTrigger>
            <SelectContent>{TIME_OF_DAY_OPTS.map((o) => <SelectItem key={o} value={o}>{o === "none" ? "—" : o.charAt(0).toUpperCase() + o.slice(1)}</SelectItem>)}</SelectContent>
          </Select>
          <Input value={sceneForm.location_name} placeholder="Location…"
            className="h-7 text-xs border-0 bg-white shadow-sm flex-1 min-w-[120px]"
            onChange={(e) => setSceneForm((f) => ({ ...f, location_name: e.target.value }))} />
          <Input value={sceneForm.description} placeholder="Director notes…"
            className="h-7 text-xs border-0 bg-white shadow-sm flex-1 min-w-[120px]"
            onChange={(e) => setSceneForm((f) => ({ ...f, description: e.target.value }))} />
          <Button size="sm" className="h-7 text-xs px-3" onClick={handleSaveScene} disabled={savingScene}>
            {savingScene ? <Loader2 className="h-3 w-3 animate-spin" /> : editingScene ? "Save" : "Add"}
          </Button>
          <Button variant="ghost" size="sm" className="h-7 text-xs px-2" onClick={onCancel}>✕</Button>
        </div>
      </td>
    </tr>
  )

  const cancelScene = () => { setAddingScene(false); setEditingScene(null) }

  return (
    <div className="border overflow-hidden">
      {/* ── Table header bar ─────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border-b">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          Script & Scenes <span className="font-normal normal-case ml-1">({production.scenes.length} scene{production.scenes.length !== 1 ? "s" : ""})</span>
        </span>
        <Button size="sm" variant="ghost" className="h-6 text-xs gap-1" onClick={startAddScene}>
          <Plus className="h-3 w-3" /> Add Scene
        </Button>
      </div>

      {/* ── Single flat table ─────────────────────────────────────────── */}
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-muted/20 border-b">
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground w-14">#</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground w-28">Type</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground">Action</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground">Script / Dialogue</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground w-24">Camera</th>
            <th className="w-20"></th>
          </tr>
        </thead>
        <tbody>
          {production.scenes.length === 0 && !addingScene && (
            <tr>
              <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                <Film className="h-7 w-7 mx-auto mb-2 opacity-20" />
                <p>No scenes yet — click <strong>Add Scene</strong> to start.</p>
              </td>
            </tr>
          )}

          {production.scenes.map((scene) => {
            const shots = scene.shots ?? []
            const isEditingScene = editingScene?.id === scene.id && addingScene
            const isAddingShot = shotTarget?.sceneId === scene.id && !shotTarget?.editId

            return (
              <>
                {/* ── Scene row (view mode) ──────────────────────────── */}
                {!isEditingScene && (
                  <tr key={`sc-${scene.id}`} className="bg-muted/25 border-b border-t">
                    <td colSpan={5} className="px-3 py-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-primary/15 text-primary text-[10px] font-bold shrink-0">
                          {scene.scene_number}
                        </span>
                        <span className="font-semibold text-sm">{scene.name || `Scene ${scene.scene_number}`}</span>
                        {scene.interior_exterior && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded border border-border bg-background text-muted-foreground">{scene.interior_exterior}</span>
                        )}
                        {scene.time_of_day && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded border border-border bg-background text-muted-foreground capitalize">{scene.time_of_day}</span>
                        )}
                        {scene.location_name && (
                          <span className="text-xs text-muted-foreground">📍 {scene.location_name}</span>
                        )}
                        {scene.description && (
                          <span className="text-xs text-muted-foreground italic truncate max-w-xs">{scene.description}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-2 py-1.5">
                      <div className="flex items-center gap-0.5 justify-end">
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-foreground" title="Add shot"
                          onClick={() => startAddShot(scene)}>
                          <Plus className="h-3 w-3" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-foreground" title="Edit scene"
                          onClick={() => startEditScene(scene)}>
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive/60 hover:text-destructive" title="Delete scene"
                          onClick={() => handleDeleteScene(scene.id)}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )}

                {/* ── Scene inline edit row ───────────────────────────── */}
                {isEditingScene && (
                  <SceneFormRow key={`sc-edit-${scene.id}`} onCancel={cancelScene} />
                )}

                {/* ── Shot display rows ────────────────────────────────── */}
                {shots.map((shot) => {
                  const isEditingShot = shotTarget?.sceneId === scene.id && shotTarget?.editId === shot.id
                  if (isEditingShot) {
                    return <ShotFormRow key={`shot-form-${shot.id}`} isNew={false} onCancel={() => setShotTarget(null)} />
                  }
                  return (
                    <tr key={`shot-${shot.id}`} className="border-b hover:bg-muted/10 group">
                      <td className="px-2 py-1.5 align-top font-mono text-muted-foreground">
                        {scene.scene_number}.{shot.shot_number}
                      </td>
                      <td className="px-2 py-1.5 align-top">
                        {shot.shot_type && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 whitespace-nowrap">
                            {SHOT_TYPE_LABELS[shot.shot_type as keyof typeof SHOT_TYPE_LABELS] ?? shot.shot_type}
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1.5 align-top max-w-[220px]">
                        <p className="leading-relaxed text-foreground whitespace-pre-wrap break-words">{shot.description || <span className="text-muted-foreground">—</span>}</p>
                      </td>
                      <td className="px-2 py-1.5 align-top max-w-[220px]">
                        <p className="leading-relaxed italic text-foreground whitespace-pre-wrap break-words">
                          {shot.notes ? `"${shot.notes}"` : <span className="not-italic text-muted-foreground">—</span>}
                        </p>
                      </td>
                      <td className="px-2 py-1.5 align-top text-muted-foreground">
                        {shot.camera_angle && <p className="capitalize">{shot.camera_angle.replace(/_/g, " ")}</p>}
                        {shot.camera_movement && shot.camera_movement !== "static" && <p className="capitalize">{shot.camera_movement}</p>}
                        {shot.duration_sec && <p>{shot.duration_sec}s</p>}
                      </td>
                      <td className="px-1 py-1.5 align-top">
                        <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity justify-end">
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => startEditShot(scene.id, shot)}>
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive/60 hover:text-destructive" onClick={() => handleDeleteShot(scene.id, shot.id)}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}

                {/* ── Add shot inline form ─────────────────────────────── */}
                {isAddingShot && (
                  <ShotFormRow key={`add-shot-${scene.id}`} isNew={true} onCancel={() => setShotTarget(null)} />
                )}
              </>
            )
          })}

          {/* ── New scene inline row ───────────────────────────────────── */}
          {addingScene && !editingScene && (
            <SceneFormRow onCancel={cancelScene} />
          )}

          {/* ── Add Scene bottom row ───────────────────────────────────── */}
          {!addingScene && (
            <tr className="border-t">
              <td colSpan={6} className="px-3 py-1.5">
                <Button variant="ghost" size="sm" className="h-6 text-xs gap-1 text-muted-foreground hover:text-foreground w-full justify-start"
                  onClick={startAddScene}>
                  <Plus className="h-3 w-3" /> Add Scene
                </Button>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

// ─── Cast Tab ─────────────────────────────────────────────────────────────────

function CastTab({ production, onRefresh }: { production: VideoProductionDetail; onRefresh: () => void }) {
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<ProductionCast | null>(null)
  const [saving, setSaving] = useState(false)
  const emptyForm = {
    name: "", character_name: "", role: "", is_external: true,
    email: "", phone: "", call_time: "", costume_notes: "", notes: "",
    scene_ids: [] as number[],
  }
  const [form, setForm] = useState(emptyForm)

  const startAdd = () => { setForm(emptyForm); setEditing(null); setAdding(true) }
  const startEdit = (cast: ProductionCast) => {
    setForm({
      name: cast.name, character_name: cast.character_name ?? "",
      role: cast.role ?? "", is_external: cast.is_external,
      email: cast.email ?? "", phone: cast.phone ?? "",
      call_time: cast.call_time ?? "", costume_notes: cast.costume_notes ?? "",
      notes: cast.notes ?? "", scene_ids: cast.scene_ids ?? [],
    })
    setEditing(cast)
    setAdding(true)
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      if (editing) {
        await productionScriptApi.updateCast(production.id, editing.id, form as Partial<ProductionCast>)
      } else {
        await productionScriptApi.addCast(production.id, form as Partial<ProductionCast>)
      }
      setAdding(false); setEditing(null); onRefresh()
    } finally { setSaving(false) }
  }

  const handleDelete = async (castId: number) => {
    if (!confirm("Remove cast member?")) return
    await productionScriptApi.deleteCast(production.id, castId)
    onRefresh()
  }

  const toggleScene = (sceneId: number) => {
    setForm((f) => ({
      ...f,
      scene_ids: f.scene_ids.includes(sceneId)
        ? f.scene_ids.filter((id) => id !== sceneId)
        : [...f.scene_ids, sceneId],
    }))
  }

  // ── Shared cast form row ──────────────────────────────────────────────────
  const CastFormRow = ({ isNew, onCancel }: { isNew: boolean; onCancel: () => void }) => (
    <>
      <tr className="bg-sky-50/70 border-b">
        <td className="px-2 py-1.5 align-top">
          <div className="flex flex-col gap-1">
            <Input value={form.name} placeholder="Full name *" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, name: e.target.value}))} />
            <Input value={form.email} placeholder="Email" type="email" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, email: e.target.value}))} />
          </div>
        </td>
        <td className="px-2 py-1.5 align-top">
          <Input value={form.character_name} placeholder="Character" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, character_name: e.target.value}))} />
        </td>
        <td className="px-2 py-1.5 align-top">
          <Input value={form.role} placeholder="Role" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, role: e.target.value}))} />
        </td>
        <td className="px-2 py-1.5 align-top">
          <div className="flex flex-col gap-1">
            <Input value={form.call_time} placeholder="08:00" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, call_time: e.target.value}))} />
            <Input value={form.phone} placeholder="Phone" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, phone: e.target.value}))} />
          </div>
        </td>
        <td className="px-2 py-1.5 align-top">
          <div className="flex flex-wrap gap-1 mb-1">
            {production.scenes.map(s => (
              <button key={s.id} type="button" onClick={() => toggleScene(s.id)}
                className={cn("px-1.5 py-0.5 rounded text-[10px] border transition-colors",
                  form.scene_ids.includes(s.id) ? "bg-primary text-primary-foreground border-primary" : "bg-white border-border hover:bg-muted")}>
                S{s.scene_number}
              </button>
            ))}
          </div>
          <Input value={form.costume_notes} placeholder="Costume notes" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, costume_notes: e.target.value}))} />
        </td>
        <td className="px-2 py-1.5 align-top">
          <div className="flex gap-1">
            <Button size="sm" className="h-7 text-xs px-2.5" onClick={handleSave} disabled={saving || !form.name.trim()}>
              {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : isNew ? "Add" : "Save"}
            </Button>
            <Button variant="ghost" size="sm" className="h-7 text-xs px-2" onClick={onCancel}>✕</Button>
          </div>
        </td>
      </tr>
    </>
  )

  return (
    <div className="border overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border-b">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          Cast <span className="font-normal normal-case ml-1">({production.cast.length})</span>
        </span>
        <Button size="sm" variant="ghost" className="h-6 text-xs gap-1" onClick={startAdd}>
          <Plus className="h-3 w-3" /> Add Cast
        </Button>
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-muted/20 border-b">
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground">Name</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground">Character</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground">Role</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground w-20">Call / Phone</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground">Scenes</th>
            <th className="w-16"></th>
          </tr>
        </thead>
        <tbody>
          {production.cast.length === 0 && !adding && (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                <Users className="h-6 w-6 mx-auto mb-1 opacity-20" />
                <p>No cast members yet.</p>
              </td>
            </tr>
          )}
          {production.cast.map((c) => {
            const isEditingThis = editing?.id === c.id && adding
            const sceneNums = (c.scene_ids ?? []).map(sid => production.scenes.find(s => s.id === sid)?.scene_number).filter(Boolean)
            if (isEditingThis) {
              return <CastFormRow key={`cast-edit-${c.id}`} isNew={false} onCancel={() => { setAdding(false); setEditing(null) }} />
            }
            return (
              <tr key={`cast-${c.id}`} className="border-b hover:bg-muted/10 group">
                <td className="px-2 py-1.5 font-medium">
                  {c.name}
                  {(c.email || c.phone) && <p className="text-[10px] text-muted-foreground font-normal mt-0.5">{[c.email, c.phone].filter(Boolean).join(" · ")}</p>}
                </td>
                <td className="px-2 py-1.5 italic text-muted-foreground">{c.character_name || "—"}</td>
                <td className="px-2 py-1.5 text-muted-foreground">{c.role || "—"}</td>
                <td className="px-2 py-1.5 text-muted-foreground">{c.call_time || "—"}</td>
                <td className="px-2 py-1.5">
                  {sceneNums.length > 0 ? (
                    <div className="flex gap-1 flex-wrap">
                      {sceneNums.map(n => <span key={n} className="px-1.5 py-0.5 text-[10px] bg-primary/10 text-primary rounded">S{n}</span>)}
                    </div>
                  ) : <span className="text-muted-foreground">—</span>}
                </td>
                <td className="px-1 py-1.5">
                  <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity justify-end">
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => startEdit(c)}><Pencil className="h-3 w-3" /></Button>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive/60 hover:text-destructive" onClick={() => handleDelete(c.id)}><Trash2 className="h-3 w-3" /></Button>
                  </div>
                </td>
              </tr>
            )
          })}
          {adding && !editing && <CastFormRow isNew={true} onCancel={() => { setAdding(false); setEditing(null) }} />}
          {!adding && (
            <tr className="border-t">
              <td colSpan={6} className="px-3 py-1.5">
                <Button variant="ghost" size="sm" className="h-6 text-xs gap-1 text-muted-foreground hover:text-foreground w-full justify-start" onClick={startAdd}>
                  <Plus className="h-3 w-3" /> Add Cast Member
                </Button>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

// ─── Props Tab ────────────────────────────────────────────────────────────────

function PropsTab({ production, onRefresh }: { production: VideoProductionDetail; onRefresh: () => void }) {
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<ProductionProp | null>(null)
  const [saving, setSaving] = useState(false)
  const empty = { name: "", scene_id: "", quantity: "1", responsible_person: "", is_acquired: false, notes: "" }
  const [form, setForm] = useState(empty)

  const startAdd = () => { setForm(empty); setEditing(null); setAdding(true) }
  const startEdit = (prop: ProductionProp) => {
    setForm({
      name: prop.name, scene_id: prop.scene_id ? String(prop.scene_id) : "",
      quantity: String(prop.quantity), responsible_person: prop.responsible_person ?? "",
      is_acquired: prop.is_acquired, notes: prop.notes ?? "",
    })
    setEditing(prop); setAdding(true)
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      const payload = {
        ...form,
        scene_id: form.scene_id ? Number(form.scene_id) : undefined,
        quantity: Number(form.quantity),
      }
      if (editing) {
        await productionScriptApi.updateProp(production.id, editing.id, payload as Partial<ProductionProp>)
      } else {
        await productionScriptApi.addProp(production.id, payload as Partial<ProductionProp>)
      }
      setAdding(false); setEditing(null); onRefresh()
    } finally { setSaving(false) }
  }

  const handleDeleteProp = async (propId: number) => {
    if (!confirm("Delete prop?")) return
    try {
      await productionScriptApi.deleteProp(production.id, propId)
      onRefresh()
    } catch { /* ignore */ }
  }

  return (
    <div className="border overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border-b">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          Props <span className="font-normal normal-case ml-1">({production.props.length})</span>
        </span>
        <Button size="sm" variant="ghost" className="h-6 text-xs gap-1" onClick={startAdd}>
          <Plus className="h-3 w-3" /> Add Prop
        </Button>
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-muted/20 border-b">
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground">Prop</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground w-28">Scene</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground w-12">Qty</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground">Responsible</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground w-20">Status</th>
            <th className="w-16"></th>
          </tr>
        </thead>
        <tbody>
          {production.props.length === 0 && !adding && (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                <Package className="h-6 w-6 mx-auto mb-1 opacity-20" />
                <p>No props tracked yet.</p>
              </td>
            </tr>
          )}
          {production.props.map((prop) => {
            const isEditingThis = editing?.id === prop.id && adding
            if (isEditingThis) {
              return (
                <tr key={`prop-edit-${prop.id}`} className="bg-sky-50/70 border-b">
                  <td className="px-2 py-1.5"><Input value={form.name} placeholder="Prop name *" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, name: e.target.value}))} /></td>
                  <td className="px-2 py-1.5">
                    <Select value={form.scene_id || "none"} onValueChange={v => setForm(f => ({...f, scene_id: v === "none" ? "" : v}))}>
                      <SelectTrigger className="h-7 text-xs border-0 bg-white shadow-sm w-28"><SelectValue placeholder="All" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">All scenes</SelectItem>
                        {production.scenes.map(s => <SelectItem key={s.id} value={String(s.id)}>S{s.scene_number}{s.name ? ` – ${s.name}` : ""}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-2 py-1.5"><Input type="number" min={1} value={form.quantity} className="h-7 text-xs border-0 bg-white shadow-sm w-14" onChange={e => setForm(f => ({...f, quantity: e.target.value}))} /></td>
                  <td className="px-2 py-1.5"><Input value={form.responsible_person} placeholder="Who manages" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, responsible_person: e.target.value}))} /></td>
                  <td className="px-2 py-1.5">
                    <button type="button" onClick={() => setForm(f => ({...f, is_acquired: !f.is_acquired}))}
                      className={cn("px-2 py-0.5 rounded text-[10px] font-medium border transition-colors",
                        form.is_acquired ? "bg-green-100 text-green-700 border-green-300" : "bg-amber-50 text-amber-700 border-amber-200")}>
                      {form.is_acquired ? "✓ Ready" : "Needed"}
                    </button>
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="flex gap-1">
                      <Button size="sm" className="h-7 text-xs px-2.5" onClick={handleSave} disabled={saving || !form.name.trim()}>
                        {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Save"}
                      </Button>
                      <Button variant="ghost" size="sm" className="h-7 text-xs px-2" onClick={() => { setAdding(false); setEditing(null) }}>✕</Button>
                    </div>
                  </td>
                </tr>
              )
            }
            return (
              <tr key={`prop-${prop.id}`} className="border-b hover:bg-muted/10 group">
                <td className="px-2 py-1.5 font-medium">{prop.name}</td>
                <td className="px-2 py-1.5 text-muted-foreground">{prop.scene_number ? `S${prop.scene_number}` : "—"}</td>
                <td className="px-2 py-1.5 text-muted-foreground">× {prop.quantity}</td>
                <td className="px-2 py-1.5 text-muted-foreground">{prop.responsible_person || "—"}</td>
                <td className="px-2 py-1.5">
                  <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-medium", prop.is_acquired ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700")}>
                    {prop.is_acquired ? "Ready" : "Needed"}
                  </span>
                </td>
                <td className="px-1 py-1.5">
                  <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity justify-end">
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => startEdit(prop)}><Pencil className="h-3 w-3" /></Button>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive/60 hover:text-destructive" onClick={() => handleDeleteProp(prop.id)}><Trash2 className="h-3 w-3" /></Button>
                  </div>
                </td>
              </tr>
            )
          })}
          {adding && !editing && (
            <tr className="bg-sky-50/70 border-b">
              <td className="px-2 py-1.5"><Input value={form.name} placeholder="Prop name *" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, name: e.target.value}))} /></td>
              <td className="px-2 py-1.5">
                <Select value={form.scene_id || "none"} onValueChange={v => setForm(f => ({...f, scene_id: v === "none" ? "" : v}))}>
                  <SelectTrigger className="h-7 text-xs border-0 bg-white shadow-sm w-28"><SelectValue placeholder="All" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">All scenes</SelectItem>
                    {production.scenes.map(s => <SelectItem key={s.id} value={String(s.id)}>S{s.scene_number}{s.name ? ` – ${s.name}` : ""}</SelectItem>)}
                  </SelectContent>
                </Select>
              </td>
              <td className="px-2 py-1.5"><Input type="number" min={1} value={form.quantity} className="h-7 text-xs border-0 bg-white shadow-sm w-14" onChange={e => setForm(f => ({...f, quantity: e.target.value}))} /></td>
              <td className="px-2 py-1.5"><Input value={form.responsible_person} placeholder="Who manages" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, responsible_person: e.target.value}))} /></td>
              <td className="px-2 py-1.5">
                <button type="button" onClick={() => setForm(f => ({...f, is_acquired: !f.is_acquired}))}
                  className={cn("px-2 py-0.5 rounded text-[10px] font-medium border transition-colors",
                    form.is_acquired ? "bg-green-100 text-green-700 border-green-300" : "bg-amber-50 text-amber-700 border-amber-200")}>
                  {form.is_acquired ? "✓ Ready" : "Needed"}
                </button>
              </td>
              <td className="px-2 py-1.5">
                <div className="flex gap-1">
                  <Button size="sm" className="h-7 text-xs px-2.5" onClick={handleSave} disabled={saving || !form.name.trim()}>
                    {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Add"}
                  </Button>
                  <Button variant="ghost" size="sm" className="h-7 text-xs px-2" onClick={() => { setAdding(false); setEditing(null) }}>✕</Button>
                </div>
              </td>
            </tr>
          )}
          {!adding && (
            <tr className="border-t">
              <td colSpan={6} className="px-3 py-1.5">
                <Button variant="ghost" size="sm" className="h-6 text-xs gap-1 text-muted-foreground hover:text-foreground w-full justify-start" onClick={startAdd}>
                  <Plus className="h-3 w-3" /> Add Prop
                </Button>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

// ─── Locations Tab ────────────────────────────────────────────────────────────

function LocationsTab({ production, onRefresh }: { production: VideoProductionDetail; onRefresh: () => void }) {
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<ProductionLocation | null>(null)
  const [saving, setSaving] = useState(false)
  const empty = { name: "", address: "", map_url: "", shoot_date: "", call_time: "", notes: "" }
  const [form, setForm] = useState(empty)

  const startAdd = () => { setForm(empty); setEditing(null); setAdding(true) }
  const startEdit = (loc: ProductionLocation) => {
    setForm({
      name: loc.name, address: loc.address ?? "", map_url: loc.map_url ?? "",
      shoot_date: loc.shoot_date ?? "", call_time: loc.call_time ?? "", notes: loc.notes ?? "",
    })
    setEditing(loc); setAdding(true)
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      const payload = { ...form, map_url: form.map_url || undefined }
      if (editing) {
        await productionScriptApi.updateLocation(production.id, editing.id, payload as Partial<ProductionLocation>)
      } else {
        await productionScriptApi.addLocation(production.id, payload as Partial<ProductionLocation>)
      }
      setAdding(false); setEditing(null); onRefresh()
    } finally { setSaving(false) }
  }

  const handleDeleteLocation = async (locId: number) => {
    if (!confirm("Remove location?")) return
    try {
      await productionScriptApi.deleteLocation(production.id, locId)
      onRefresh()
    } catch { /* ignore */ }
  }

  return (
    <div className="border overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border-b">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          Locations <span className="font-normal normal-case ml-1">({production.locations.length})</span>
        </span>
        <Button size="sm" variant="ghost" className="h-6 text-xs gap-1" onClick={startAdd}>
          <Plus className="h-3 w-3" /> Add Location
        </Button>
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-muted/20 border-b">
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground">Location</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground">Address</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground w-24">Date</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground w-18">Call</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground">Notes / Map</th>
            <th className="w-16"></th>
          </tr>
        </thead>
        <tbody>
          {production.locations.length === 0 && !adding && (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                <MapPin className="h-6 w-6 mx-auto mb-1 opacity-20" />
                <p>No locations added yet.</p>
              </td>
            </tr>
          )}
          {production.locations.map((loc) => {
            const isEditingThis = editing?.id === loc.id && adding
            if (isEditingThis) {
              return (
                <tr key={`loc-edit-${loc.id}`} className="bg-sky-50/70 border-b">
                  <td className="px-2 py-1.5 align-top"><Input value={form.name} placeholder="Location name *" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, name: e.target.value}))} /></td>
                  <td className="px-2 py-1.5 align-top"><Input value={form.address} placeholder="Address" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, address: e.target.value}))} /></td>
                  <td className="px-2 py-1.5 align-top"><Input type="date" value={form.shoot_date} className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, shoot_date: e.target.value}))} /></td>
                  <td className="px-2 py-1.5 align-top"><Input value={form.call_time} placeholder="07:00" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, call_time: e.target.value}))} /></td>
                  <td className="px-2 py-1.5 align-top">
                    <div className="flex flex-col gap-1">
                      <Input value={form.notes} placeholder="Notes / instructions" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, notes: e.target.value}))} />
                      <Input value={form.map_url} placeholder="Map URL" type="url" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, map_url: e.target.value}))} />
                    </div>
                  </td>
                  <td className="px-2 py-1.5 align-top">
                    <div className="flex gap-1">
                      <Button size="sm" className="h-7 text-xs px-2.5" onClick={handleSave} disabled={saving || !form.name.trim()}>
                        {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Save"}
                      </Button>
                      <Button variant="ghost" size="sm" className="h-7 text-xs px-2" onClick={() => { setAdding(false); setEditing(null) }}>✕</Button>
                    </div>
                  </td>
                </tr>
              )
            }
            return (
              <tr key={`loc-${loc.id}`} className="border-b hover:bg-muted/10 group">
                <td className="px-2 py-1.5 font-medium">📍 {loc.name}</td>
                <td className="px-2 py-1.5 text-muted-foreground max-w-[140px] truncate">{loc.address || "—"}</td>
                <td className="px-2 py-1.5 text-muted-foreground">{loc.shoot_date ? new Date(loc.shoot_date).toLocaleDateString() : "—"}</td>
                <td className="px-2 py-1.5 text-muted-foreground">{loc.call_time || "—"}</td>
                <td className="px-2 py-1.5 text-muted-foreground">
                  {loc.map_url && (
                    <a href={loc.map_url} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-primary hover:underline mr-2"
                      onClick={e => e.stopPropagation()}>
                      <ExternalLink className="h-3 w-3" /> Map
                    </a>
                  )}
                  <span className="truncate">{loc.notes || ""}</span>
                </td>
                <td className="px-1 py-1.5">
                  <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity justify-end">
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => startEdit(loc)}><Pencil className="h-3 w-3" /></Button>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive/60 hover:text-destructive" onClick={() => handleDeleteLocation(loc.id)}><Trash2 className="h-3 w-3" /></Button>
                  </div>
                </td>
              </tr>
            )
          })}
          {adding && !editing && (
            <tr className="bg-sky-50/70 border-b">
              <td className="px-2 py-1.5 align-top"><Input value={form.name} placeholder="Location name *" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, name: e.target.value}))} /></td>
              <td className="px-2 py-1.5 align-top"><Input value={form.address} placeholder="Address" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, address: e.target.value}))} /></td>
              <td className="px-2 py-1.5 align-top"><Input type="date" value={form.shoot_date} className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, shoot_date: e.target.value}))} /></td>
              <td className="px-2 py-1.5 align-top"><Input value={form.call_time} placeholder="07:00" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, call_time: e.target.value}))} /></td>
              <td className="px-2 py-1.5 align-top">
                <div className="flex flex-col gap-1">
                  <Input value={form.notes} placeholder="Notes / instructions" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, notes: e.target.value}))} />
                  <Input value={form.map_url} placeholder="Map URL" type="url" className="h-7 text-xs border-0 bg-white shadow-sm" onChange={e => setForm(f => ({...f, map_url: e.target.value}))} />
                </div>
              </td>
              <td className="px-2 py-1.5 align-top">
                <div className="flex gap-1">
                  <Button size="sm" className="h-7 text-xs px-2.5" onClick={handleSave} disabled={saving || !form.name.trim()}>
                    {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Add"}
                  </Button>
                  <Button variant="ghost" size="sm" className="h-7 text-xs px-2" onClick={() => { setAdding(false); setEditing(null) }}>✕</Button>
                </div>
              </td>
            </tr>
          )}
          {!adding && (
            <tr className="border-t">
              <td colSpan={6} className="px-3 py-1.5">
                <Button variant="ghost" size="sm" className="h-6 text-xs gap-1 text-muted-foreground hover:text-foreground w-full justify-start" onClick={startAdd}>
                  <Plus className="h-3 w-3" /> Add Location
                </Button>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

// ─── Checklist Tab ────────────────────────────────────────────────────────────

function ChecklistTab({ production, onRefresh }: { production: VideoProductionDetail; onRefresh: () => void }) {
  const [adding, setAdding] = useState<ChecklistPhase | null>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ title: "", phase: "pre_production" as ChecklistPhase, due_date: "", notes: "" })

  const phases: ChecklistPhase[] = ["pre_production", "production", "post_production"]

  const handleAdd = (phase: ChecklistPhase) => {
    setForm({ title: "", phase, due_date: "", notes: "" })
    setAdding(phase)
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      await productionScriptApi.addChecklistItem(production.id, form)
      setAdding(null)
      onRefresh()
    } finally { setSaving(false) }
  }

  const handleToggle = async (itemId: number) => {
    await productionScriptApi.toggleChecklist(production.id, itemId)
    onRefresh()
  }

  const handleDeleteItem = async (itemId: number) => {
    if (!confirm("Delete checklist item?")) return
    await productionScriptApi.deleteChecklistItem(production.id, itemId)
    onRefresh()
  }

  return (
    <div className="border overflow-hidden">
      <div className="px-3 py-2 bg-muted/30 border-b">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Checklist</span>
      </div>
      <table className="w-full text-xs">
        <tbody>
          {phases.map((phase) => {
            const phaseItems = production.checklist.filter(c => c.phase === phase)
            const done = phaseItems.filter(c => c.is_done).length
            const isAddingHere = adding === phase
            return (
              <>
                {/* Phase header row */}
                <tr key={`phase-${phase}`} className="bg-muted/25 border-b border-t">
                  <td className="px-3 py-1.5 w-8"></td>
                  <td colSpan={2} className="px-2 py-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{CHECKLIST_PHASE_LABELS[phase]}</span>
                      {phaseItems.length > 0 && (
                        <span className="text-[10px] text-muted-foreground">{done}/{phaseItems.length} done</span>
                      )}
                    </div>
                  </td>
                  <td className="px-2 py-1.5 text-right">
                    <Button variant="ghost" size="sm" className="h-6 text-xs gap-1 text-muted-foreground hover:text-foreground"
                      onClick={() => handleAdd(phase)}>
                      <Plus className="h-3 w-3" /> Add
                    </Button>
                  </td>
                </tr>

                {phaseItems.length === 0 && !isAddingHere && (
                  <tr key={`empty-${phase}`} className="border-b">
                    <td colSpan={4} className="px-4 py-2 text-muted-foreground italic">No tasks yet.</td>
                  </tr>
                )}

                {phaseItems.map(item => (
                  <tr key={`item-${item.id}`} className={cn("border-b hover:bg-muted/10 group", item.is_done && "opacity-60")}>
                    <td className="px-3 py-1.5 w-8">
                      <button onClick={() => handleToggle(item.id)}
                        className={cn("w-4 h-4 rounded border-2 flex items-center justify-center transition-colors",
                          item.is_done ? "bg-green-500 border-green-500 text-white" : "border-muted-foreground hover:border-primary")}>
                        {item.is_done && <Check className="h-2.5 w-2.5" />}
                      </button>
                    </td>
                    <td className="px-2 py-1.5">
                      <span className={cn(item.is_done && "line-through text-muted-foreground")}>{item.title}</span>
                    </td>
                    <td className="px-2 py-1.5 text-muted-foreground w-28">
                      {item.due_date && !item.is_done && new Date(item.due_date).toLocaleDateString()}
                    </td>
                    <td className="px-2 py-1.5 w-10 text-right">
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive/40 hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => handleDeleteItem(item.id)}>
                        <X className="h-3 w-3" />
                      </Button>
                    </td>
                  </tr>
                ))}

                {isAddingHere && (
                  <tr key={`add-${phase}`} className="bg-sky-50/70 border-b">
                    <td className="px-3 py-1.5 w-8"></td>
                    <td className="px-2 py-1.5">
                      <Input placeholder="Task title…" value={form.title}
                        className="h-7 text-xs border-0 bg-white shadow-sm"
                        onChange={e => setForm(f => ({...f, title: e.target.value}))} />
                    </td>
                    <td className="px-2 py-1.5 w-28">
                      <Input type="date" value={form.due_date}
                        className="h-7 text-xs border-0 bg-white shadow-sm"
                        onChange={e => setForm(f => ({...f, due_date: e.target.value}))} />
                    </td>
                    <td className="px-2 py-1.5">
                      <div className="flex gap-1 justify-end">
                        <Button size="sm" className="h-7 text-xs px-2.5" onClick={handleSave} disabled={saving || !form.title.trim()}>
                          {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Add"}
                        </Button>
                        <Button variant="ghost" size="sm" className="h-7 text-xs px-2" onClick={() => setAdding(null)}>✕</Button>
                      </div>
                    </td>
                  </tr>
                )}
              </>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ─── Materials Tab ────────────────────────────────────────────────────────────

function MaterialsTab({ production, onRefresh }: { production: VideoProductionDetail; onRefresh: () => void }) {
  const [materials, setMaterials] = useState<ProductionMaterial[]>(production.materials ?? [])
  const [saving, setSaving] = useState(false)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ name: "", qty: "1", category: "", notes: "" })

  const CATEGORIES = ["Camera", "Lens", "Lighting", "Audio", "Drone", "Monitor", "Grip", "Power", "Transport", "Other"]

  const handleAdd = async () => {
    const newItem: ProductionMaterial = {
      name: form.name,
      qty: form.qty ? Number(form.qty) : undefined,
      category: form.category || undefined,
      notes: form.notes || undefined,
    }
    const updated = [...materials, newItem]
    try {
      setSaving(true)
      await productionScriptApi.update(production.id, { materials: updated } as Partial<VideoProductionDetail>)
      setMaterials(updated)
      setForm({ name: "", qty: "1", category: "", notes: "" })
      setAdding(false)
      onRefresh()
    } finally { setSaving(false) }
  }

  const handleRemove = async (index: number) => {
    const updated = materials.filter((_, i) => i !== index)
    try {
      setSaving(true)
      await productionScriptApi.update(production.id, { materials: updated } as Partial<VideoProductionDetail>)
      setMaterials(updated)
      onRefresh()
    } finally { setSaving(false) }
  }

  const byCategory = CATEGORIES.filter((c) =>
    materials.some((m) => (m.category ?? "Other") === c || (!m.category && c === "Other"))
  )

  return (
    <div className="border overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border-b">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          Equipment & Materials <span className="font-normal normal-case ml-1">({materials.length})</span>
        </span>
        <Button size="sm" variant="ghost" className="h-6 text-xs gap-1" onClick={() => setAdding(true)}>
          <Plus className="h-3 w-3" /> Add Item
        </Button>
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-muted/20 border-b">
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground">Item</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground w-24">Category</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground w-12">Qty</th>
            <th className="px-2 py-1.5 text-left font-medium text-muted-foreground">Notes</th>
            <th className="w-10"></th>
          </tr>
        </thead>
        <tbody>
          {materials.length === 0 && !adding && (
            <tr>
              <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                <Wrench className="h-6 w-6 mx-auto mb-1 opacity-20" />
                <p>No equipment tracked yet.</p>
              </td>
            </tr>
          )}
          {materials.map((item, index) => (
            <tr key={index} className="border-b hover:bg-muted/10 group">
              <td className="px-2 py-1.5 font-medium">{item.name}</td>
              <td className="px-2 py-1.5 text-muted-foreground">{item.category || "Other"}</td>
              <td className="px-2 py-1.5 text-muted-foreground">× {item.qty ?? 1}</td>
              <td className="px-2 py-1.5 text-muted-foreground">{item.notes || "—"}</td>
              <td className="px-1 py-1.5">
                <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive/40 hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => handleRemove(index)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </td>
            </tr>
          ))}
          {adding && (
            <tr className="bg-sky-50/70 border-b">
              <td className="px-2 py-1.5">
                <Input value={form.name} placeholder="Item name *" className="h-7 text-xs border-0 bg-white shadow-sm"
                  onChange={e => setForm(f => ({...f, name: e.target.value}))} />
              </td>
              <td className="px-2 py-1.5">
                <Select value={form.category || "none"} onValueChange={v => setForm(f => ({...f, category: v === "none" ? "" : v}))}>
                  <SelectTrigger className="h-7 text-xs border-0 bg-white shadow-sm w-24"><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">—</SelectItem>
                    {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </td>
              <td className="px-2 py-1.5">
                <Input type="number" min={1} value={form.qty} className="h-7 text-xs border-0 bg-white shadow-sm w-14"
                  onChange={e => setForm(f => ({...f, qty: e.target.value}))} />
              </td>
              <td className="px-2 py-1.5">
                <Input value={form.notes} placeholder="Notes" className="h-7 text-xs border-0 bg-white shadow-sm"
                  onChange={e => setForm(f => ({...f, notes: e.target.value}))} />
              </td>
              <td className="px-2 py-1.5">
                <div className="flex gap-1">
                  <Button size="sm" className="h-7 text-xs px-2.5" onClick={handleAdd} disabled={saving || !form.name.trim()}>
                    {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Add"}
                  </Button>
                  <Button variant="ghost" size="sm" className="h-7 text-xs px-2" onClick={() => setAdding(false)}>✕</Button>
                </div>
              </td>
            </tr>
          )}
          {!adding && (
            <tr className="border-t">
              <td colSpan={5} className="px-3 py-1.5">
                <Button variant="ghost" size="sm" className="h-6 text-xs gap-1 text-muted-foreground hover:text-foreground w-full justify-start"
                  onClick={() => setAdding(true)}>
                  <Plus className="h-3 w-3" /> Add Equipment
                </Button>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
