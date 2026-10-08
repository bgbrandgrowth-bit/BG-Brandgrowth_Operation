"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Upload, Search, Loader2, AlertCircle, RefreshCw, Download,
  Trash2, Pencil, Image as ImageIcon, Video, FileText, Folder,
  ChevronLeft, ChevronRight, File, Lock, X,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { studioAssetsApi, StudioAsset } from "@/lib/studio-api"
import { useAuth } from "@/contexts/auth-context"
import { ScriptEditor } from "@/components/work/ScriptEditor"

const ASSET_TYPE_OPTIONS = ["image", "video", "document", "template", "other"] as const
type AssetTypeOption = (typeof ASSET_TYPE_OPTIONS)[number]

const formatSize = (bytes: number) => {
  if (bytes <= 0) return "0 B"
  const units = ["B", "KB", "MB", "GB", "TB"]
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** idx
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`
}

const getAssetIcon = (type: string) => {
  if (type === "image") return ImageIcon
  if (type === "video") return Video
  if (type === "document") return FileText
  if (type === "template") return Folder
  return File
}

const TYPE_COLOR: Record<string, string> = {
  image:    "text-violet-600 bg-violet-50 dark:bg-violet-900/30 dark:text-violet-300",
  video:    "text-rose-600   bg-rose-50   dark:bg-rose-900/30   dark:text-rose-300",
  document: "text-blue-600  bg-blue-50   dark:bg-blue-900/30   dark:text-blue-300",
  template: "text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 dark:text-emerald-300",
}
const getTypeColor = (type: string) => TYPE_COLOR[type] ?? "text-muted-foreground bg-muted"

const TYPE_BADGE: Record<string, string> = {
  image:    "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300",
  video:    "bg-rose-100   text-rose-700   dark:bg-rose-900/40   dark:text-rose-300",
  document: "bg-blue-100   text-blue-700   dark:bg-blue-900/40   dark:text-blue-300",
  template: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
}
const getTypeBadge = (type: string) => TYPE_BADGE[type] ?? "bg-muted text-muted-foreground"

interface UploadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onUploaded: () => void
}

function UploadDialog({ open, onOpenChange, onUploaded }: UploadDialogProps) {
  const [file, setFile] = useState<File | null>(null)
  const [assetType, setAssetType] = useState<AssetTypeOption>("other")
  const [category, setCategory] = useState("")
  const [tags, setTags] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setFile(null)
    setAssetType("other")
    setCategory("")
    setTags("")
    setError(null)
  }, [open])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) {
      setError("Please select a file to upload.")
      return
    }

    setLoading(true)
    setError(null)

    try {
      await studioAssetsApi.upload(file, {
        asset_type: assetType,
        category: category || undefined,
        tags: tags.split(",").map(v => v.trim()).filter(Boolean),
      })
      onOpenChange(false)
      onUploaded()
    } catch (err: unknown) {
      const maybe = err as { message?: string }
      setError(maybe?.message ?? "Upload failed.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload Asset</DialogTitle>
          <DialogDescription>Add a new file to the studio asset library.</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4 mt-2">
          {error && (
            <div className="flex items-center gap-2 text-destructive bg-destructive/10 px-3 py-2 rounded-md text-sm">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="file_upload">File <span className="text-destructive">*</span></Label>
            <Input id="file_upload" type="file" onChange={e => setFile(e.target.files?.[0] ?? null)} required />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Asset Type</Label>
              <Select value={assetType} onValueChange={v => setAssetType(v as AssetTypeOption)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ASSET_TYPE_OPTIONS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="asset_category">Category</Label>
              <Input id="asset_category" value={category} onChange={e => setCategory(e.target.value)} placeholder="e.g. Brand Assets" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="asset_tags">Tags</Label>
            <Input id="asset_tags" value={tags} onChange={e => setTags(e.target.value)} placeholder="comma,separated,tags" />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading || !file}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Upload
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface AssetEditDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  asset: StudioAsset | null
  onSaved: () => void
}

function AssetEditDialog({ open, onOpenChange, asset, onSaved }: AssetEditDialogProps) {
  const [name, setName] = useState("")
  const [assetType, setAssetType] = useState<AssetTypeOption>("other")
  const [category, setCategory] = useState("")
  const [tags, setTags] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !asset) return
    setName(asset.name)
    setAssetType(asset.asset_type as AssetTypeOption)
    setCategory(asset.category ?? "")
    setTags((asset.tags ?? []).join(", "))
    setError(null)
  }, [open, asset])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!asset) return

    setLoading(true)
    setError(null)
    try {
      await studioAssetsApi.update(asset.id, {
        name,
        asset_type: assetType,
        category: category || null,
        tags: tags.split(",").map(v => v.trim()).filter(Boolean),
      })
      onOpenChange(false)
      onSaved()
    } catch (err: unknown) {
      const maybe = err as { message?: string }
      setError(maybe?.message ?? "Failed to update asset.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Asset</DialogTitle>
          <DialogDescription>Update asset metadata.</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4 mt-2">
          {error && (
            <div className="flex items-center gap-2 text-destructive bg-destructive/10 px-3 py-2 rounded-md text-sm">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="asset_name">Name</Label>
            <Input id="asset_name" value={name} onChange={e => setName(e.target.value)} required />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Asset Type</Label>
              <Select value={assetType} onValueChange={v => setAssetType(v as AssetTypeOption)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ASSET_TYPE_OPTIONS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit_category">Category</Label>
              <Input id="edit_category" value={category} onChange={e => setCategory(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit_tags">Tags</Label>
            <Input id="edit_tags" value={tags} onChange={e => setTags(e.target.value)} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading || !name.trim()}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default function AssetsPage() {
  const { hasPermission } = useAuth()
  const canUpload  = hasPermission("studio.create")  || hasPermission("studio.manage")
  const canEdit    = hasPermission("studio.manage")
  const canDelete  = hasPermission("studio.delete")  || hasPermission("studio.manage")
  const canBulk    = hasPermission("studio.manage")
  const canExport  = hasPermission("studio.create")  || hasPermission("studio.manage")

  const [assets, setAssets]   = useState<StudioAsset[]>([])
  const [stats,  setStats]    = useState<{ total_assets: number; total_size: number; images: number; videos: number; documents: number; templates: number } | null>(null)
  const [meta,   setMeta]     = useState<{ current_page: number; last_page: number; per_page: number; total: number } | null>(null)
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState<string | null>(null)

  const [search,    setSearch]    = useState("")
  const [assetType, setAssetType] = useState("all")
  const [category,  setCategory]  = useState("all")
  const [fromDate,  setFromDate]  = useState("")
  const [toDate,    setToDate]    = useState("")
  const [page,      setPage]      = useState(1)

  const [selectedIds,    setSelectedIds]    = useState<number[]>([])
  const [bulkAction,     setBulkAction]     = useState<"delete" | "update_category">("update_category")
  const [bulkCategory,   setBulkCategory]   = useState("")
  const [bulkLoading,    setBulkLoading]    = useState(false)
  const [exportLoading,  setExportLoading]  = useState(false)

  const [uploadOpen,    setUploadOpen]    = useState(false)
  const [editOpen,      setEditOpen]      = useState(false)
  const [editTarget,    setEditTarget]    = useState<StudioAsset | null>(null)
  const [deleteTarget,  setDeleteTarget]  = useState<StudioAsset | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [previewAsset,  setPreviewAsset]  = useState<StudioAsset | null>(null)

  const [scriptEditorOpen,  setScriptEditorOpen]  = useState(false)
  const [scriptEditorAsset, setScriptEditorAsset] = useState<StudioAsset | null>(null)
  const [savingScript,      setSavingScript]      = useState(false)

  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null)

  const showToast = (msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3500)
  }

  const load = useCallback(async (p = page) => {
    setLoading(true)
    setError(null)
    try {
      const res = await studioAssetsApi.list({
        search,
        asset_type: assetType,
        category,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
        page: p,
        per_page: 24,
      })
      setAssets(res.assets)
      setStats(res.stats)
      setMeta(res.meta)
    } catch {
      setError("Failed to load studio assets.")
    } finally {
      setLoading(false)
    }
  }, [search, assetType, category, fromDate, toDate, page])

  useEffect(() => { load() }, [load])
  useEffect(() => { setPage(1) }, [search, assetType, category, fromDate, toDate])
  useEffect(() => { setSelectedIds([]) }, [assets])

  const categories = useMemo(() => {
    const set = new Set<string>()
    assets.forEach(asset => {
      if (asset.category) set.add(asset.category)
    })
    return ["all", ...Array.from(set).sort((a, b) => a.localeCompare(b))]
  }, [assets])

  const selectedAssets = useMemo(
    () => assets.filter(asset => selectedIds.includes(asset.id)),
    [assets, selectedIds],
  )

  const normalizedBulkCategory = bulkCategory.trim() || null
  const isNoopCategoryChange = bulkAction === "update_category"
    && selectedAssets.length > 0
    && selectedAssets.every(asset => (asset.category ?? null) === normalizedBulkCategory)

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleteLoading(true)
    try {
      await studioAssetsApi.remove(deleteTarget.id)
      setDeleteTarget(null)
      showToast("Asset archived.")
      load()
    } catch {
      showToast("Failed to archive asset.", "err")
    } finally {
      setDeleteLoading(false)
    }
  }

  const setDatePreset = (preset: "today" | "week" | "month") => {
    const now = new Date()
    const end = new Date(now)
    const start = new Date(now)
    if (preset === "week") {
      start.setDate(now.getDate() - 6)
    } else if (preset === "month") {
      start.setDate(now.getDate() - 29)
    }
    setFromDate(start.toISOString().slice(0, 10))
    setToDate(end.toISOString().slice(0, 10))
  }

  const toggleRow = (id: number, checked: boolean) => {
    setSelectedIds(prev => checked ? Array.from(new Set([...prev, id])) : prev.filter(v => v !== id))
  }

  const toggleSelectPage = (checked: boolean) => {
    if (checked) {
      setSelectedIds(assets.map(asset => asset.id))
      return
    }
    setSelectedIds([])
  }

  const runBulk = async () => {
    if (selectedIds.length === 0) return
    setBulkLoading(true)
    try {
      await studioAssetsApi.bulk({
        action: bulkAction,
        ids: selectedIds,
        category: bulkAction === "update_category" ? (bulkCategory.trim() || null) : undefined,
      })
      showToast(`Updated ${selectedIds.length} asset(s).`)
      setSelectedIds([])
      load()
    } catch {
      showToast("Bulk action failed.", "err")
    } finally {
      setBulkLoading(false)
    }
  }

  const exportCsv = async () => {
    setExportLoading(true)
    try {
      await studioAssetsApi.exportCsv({
        search,
        asset_type: assetType,
        category,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
      })
      showToast("CSV export started.")
    } catch {
      showToast("CSV export failed.", "err")
    } finally {
      setExportLoading(false)
    }
  }

  return (
    <main className="main-content min-h-screen bg-background">
      {/* Toast */}
      {toast && (
        <div className={cn(
          "fixed top-5 right-5 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium",
          toast.type === "ok" ? "bg-green-600 text-white" : "bg-destructive text-destructive-foreground"
        )}>
          {toast.msg}
        </div>
      )}

      {/* Page header */}
      <header className="border-b bg-card px-6 py-4 sticky top-0 z-10">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Asset Library</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Browse, download, and manage production assets.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => load()} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
            {canExport && (
              <Button variant="outline" size="sm" onClick={exportCsv} disabled={exportLoading}>
                {exportLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                Export CSV
              </Button>
            )}
            {canUpload && (
              <Button size="sm" onClick={() => setUploadOpen(true)}>
                <Upload className="mr-2 h-4 w-4" />
                Upload Asset
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="p-6 space-y-5">

        {/* Stats strip */}
        <div className="flex flex-wrap gap-2">
          {[
            { label: "Total",     value: stats?.total_assets ?? "–",                 color: "text-foreground" },
            { label: "Size",      value: stats ? formatSize(stats.total_size) : "–", color: "text-foreground" },
            { label: "Images",    value: stats?.images    ?? "–", color: "text-violet-600" },
            { label: "Videos",    value: stats?.videos    ?? "–", color: "text-rose-600"   },
            { label: "Documents", value: stats?.documents ?? "–", color: "text-blue-600"   },
            { label: "Templates", value: stats?.templates ?? "–", color: "text-emerald-600" },
          ].map(item => (
            <div key={item.label} className="flex items-center gap-1.5 rounded-md border bg-card px-3 py-1.5">
              <span className="text-[11px] text-muted-foreground">{item.label}</span>
              <span className={cn("text-sm font-bold", item.color)}>{item.value}</span>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-52">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name or category…"
              className="pl-9 h-9"
            />
          </div>
          <Select value={assetType} onValueChange={setAssetType}>
            <SelectTrigger className="w-36 h-9"><SelectValue placeholder="All Types" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {ASSET_TYPE_OPTIONS.map(t => (
                <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-44 h-9"><SelectValue placeholder="All Categories" /></SelectTrigger>
            <SelectContent>
              {categories.map(cat => (
                <SelectItem key={cat} value={cat}>{cat === "all" ? "All Categories" : cat}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="w-[136px] h-9" />
          <span className="text-muted-foreground text-xs">–</span>
          <Input type="date" value={toDate}   onChange={e => setToDate(e.target.value)}   className="w-[136px] h-9" />
          <Button variant="outline" size="sm" className="h-9" onClick={() => setDatePreset("today")}>Today</Button>
          <Button variant="outline" size="sm" className="h-9" onClick={() => setDatePreset("week")}>Week</Button>
          <Button variant="outline" size="sm" className="h-9" onClick={() => setDatePreset("month")}>Month</Button>
          <Button variant="outline" size="sm" className="h-9" onClick={() => {
            setSearch(""); setAssetType("all"); setCategory("all"); setFromDate(""); setToDate(""); setSelectedIds([])
          }}>Reset</Button>
        </div>

        {/* Bulk toolbar — admin only */}
        {canBulk && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card px-3 py-2">
            <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
              <input
                type="checkbox"
                checked={assets.length > 0 && selectedIds.length === assets.length}
                onChange={e => toggleSelectPage(e.target.checked)}
                className="rounded"
              />
              <span className="text-muted-foreground">Select page</span>
            </label>
            <span className="text-xs text-muted-foreground border rounded-full px-2 py-0.5">
              {selectedIds.length} selected
            </span>
            {selectedIds.length > 0 && (
              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setSelectedIds([])}>
                Clear
              </Button>
            )}
            <Select value={bulkAction} onValueChange={v => setBulkAction(v as "delete" | "update_category")}>
              <SelectTrigger className="w-44 h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="update_category">Update category</SelectItem>
                <SelectItem value="delete">Archive assets</SelectItem>
              </SelectContent>
            </Select>
            {bulkAction === "update_category" && (
              <Input
                value={bulkCategory}
                onChange={e => setBulkCategory(e.target.value)}
                placeholder="New category (blank clears)"
                className="w-52 h-8 text-sm"
              />
            )}
            <Button
              size="sm"
              className="h-8"
              onClick={runBulk}
              disabled={bulkLoading || selectedIds.length === 0 || isNoopCategoryChange}
            >
              {bulkLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Apply
            </Button>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-24 gap-3 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin" />
            <span className="text-sm">Loading assets…</span>
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <AlertCircle className="h-8 w-8 text-destructive" />
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button variant="outline" size="sm" onClick={() => load()}>Retry</Button>
          </div>
        )}

        {/* Empty */}
        {!loading && !error && assets.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 gap-3 text-muted-foreground">
            <Folder className="h-10 w-10 opacity-30" />
            <p className="text-sm">No assets found.</p>
            {canUpload && (
              <Button size="sm" onClick={() => setUploadOpen(true)}>
                <Upload className="mr-2 h-4 w-4" />Upload first asset
              </Button>
            )}
          </div>
        )}

        {/* Asset grid — 4 per row */}
        {!loading && !error && assets.length > 0 && (
          <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {assets.map(asset => {
              const Icon   = getAssetIcon(asset.asset_type)
              const icolor = getTypeColor(asset.asset_type)
              const tbadge = getTypeBadge(asset.asset_type)

              return (
                <div
                  key={asset.id}
                  className="relative group rounded-md border bg-card hover:border-primary/40 hover:shadow-sm transition-all cursor-pointer"
                  onClick={() => setPreviewAsset(asset)}
                >
                  {/* Checkbox — stops propagation so card click doesn't fire */}
                  {canBulk && (
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(asset.id)}
                      onChange={e => toggleRow(asset.id, e.target.checked)}
                      onClick={e => e.stopPropagation()}
                      className="absolute top-2 left-2 rounded z-10"
                    />
                  )}

                  {/* Card body */}
                  <div className="px-2.5 pt-2.5 pb-1.5 flex flex-col gap-1.5">
                    {/* Icon + type badge */}
                    <div className="flex items-center justify-between">
                      <div className={cn("p-1 rounded", icolor)}>
                        <Icon className="h-3 w-3" />
                      </div>
                      <span className={cn("text-[9px] font-medium rounded-full px-1.5 py-0.5 capitalize leading-none", tbadge)}>
                        {asset.asset_type}
                      </span>
                    </div>

                    {/* Name + size */}
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold truncate leading-tight" title={asset.name}>
                        {asset.name}
                      </p>
                      <p className="text-[10px] text-muted-foreground leading-tight">{formatSize(asset.size)}</p>
                    </div>

                    {/* Badges */}
                    <div className="flex items-center gap-1 flex-wrap">
                      {asset.is_source_script && (
                        <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-sky-600 bg-sky-50 border border-sky-200 rounded px-1 py-0.5 leading-none">
                          <Lock className="h-2 w-2" /> Script
                        </span>
                      )}
                      {asset.client_name && (
                        <span className="text-[9px] text-muted-foreground bg-muted rounded px-1 py-0.5 truncate max-w-[70px] leading-none">
                          {asset.client_name}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action row */}
                  <div className="flex items-center border-t px-1 py-0.5 gap-0.5" onClick={e => e.stopPropagation()}>
                    {(asset.is_source_script || asset.mime_type === "text/plain") && (
                      <button
                        className="flex-1 flex items-center justify-center h-6 rounded hover:bg-sky-100 text-sky-600 hover:text-sky-700 transition-colors"
                        title="Open Script Editor"
                        onClick={() => { setScriptEditorAsset(asset); setScriptEditorOpen(true) }}
                      >
                        <FileText className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      className="flex-1 flex items-center justify-center h-6 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                      title="Download"
                      onClick={() => studioAssetsApi.download(asset)}
                    >
                      <Download className="h-3 w-3" />
                    </button>
                    {canEdit && (
                      <button
                        className="flex-1 flex items-center justify-center h-6 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                        title={asset.is_source_script ? "Auto-generated — edit in My Work" : "Edit"}
                        disabled={asset.is_source_script}
                        onClick={() => { if (!asset.is_source_script) { setEditTarget(asset); setEditOpen(true) } }}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        className="flex-1 flex items-center justify-center h-6 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                        title={asset.is_source_script ? "Auto-generated — cannot be deleted" : "Archive"}
                        disabled={asset.is_source_script}
                        onClick={() => { if (!asset.is_source_script) setDeleteTarget(asset) }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Pagination */}
        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between pt-1 text-sm text-muted-foreground">
            <span>Page {meta.current_page} of {meta.last_page} · {meta.total} total</span>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" disabled={meta.current_page <= 1} onClick={() => setPage(p => p - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" disabled={meta.current_page >= meta.last_page} onClick={() => setPage(p => p + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} onUploaded={() => { showToast("Asset uploaded."); load() }} />
      <AssetEditDialog open={editOpen} onOpenChange={setEditOpen} asset={editTarget} onSaved={() => { showToast("Asset updated."); load() }} />

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Asset?</AlertDialogTitle>
            <AlertDialogDescription>
              This will archive <strong>{deleteTarget?.name}</strong> from the studio library.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleteLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ScriptEditor
        open={scriptEditorOpen}
        onClose={() => { setScriptEditorOpen(false); setScriptEditorAsset(null) }}
        deliverableName={scriptEditorAsset?.name ?? ""}
        category={scriptEditorAsset?.category ?? undefined}
        clientName={scriptEditorAsset?.client_name ?? undefined}
        initialContent={scriptEditorAsset?.content ?? ""}
        readonly={!canEdit}
        saving={savingScript}
        saveLabel="Save Script"
        onSave={async (html) => {
          if (!scriptEditorAsset) return
          setSavingScript(true)
          try {
            await studioAssetsApi.update(scriptEditorAsset.id, { content: html })
            showToast("Script saved.")
            load()
          } catch {
            showToast("Failed to save script.", "err")
          } finally {
            setSavingScript(false)
          }
        }}
      />

      {/* Script preview modal */}
      {previewAsset && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setPreviewAsset(null)}
        >
          <div
            className="bg-card rounded-xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal header */}
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{previewAsset.name}</p>
                <p className="text-[11px] text-muted-foreground">{formatSize(previewAsset.size)} · {previewAsset.client_name ?? "—"}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-3">
                <button
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                  onClick={() => studioAssetsApi.download(previewAsset)}
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
                <button
                  className="text-muted-foreground hover:text-foreground"
                  onClick={() => setPreviewAsset(null)}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            {/* Content */}
            {previewAsset.content ? (
              <pre className="flex-1 overflow-auto p-4 text-xs font-mono whitespace-pre-wrap leading-relaxed text-foreground">
                {previewAsset.content}
              </pre>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 text-muted-foreground p-8">
                <FileText className="h-8 w-8 opacity-30" />
                <p className="text-sm">No preview available.</p>
                <button
                  className="text-xs underline hover:text-foreground"
                  onClick={() => studioAssetsApi.download(previewAsset)}
                >
                  Download file instead
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
