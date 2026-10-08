"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  FileText, Video, BookOpen, Download, Eye, Clock, Users, Search, Filter,
  Plus, Upload, X, Tag, Check, TrendingUp, Target, Star, Award, Share2,
  BarChart2, Calendar, Link, Paperclip, ChevronRight, Sparkles, Globe,
  FileSpreadsheet, Presentation, AlertCircle, Loader2, RefreshCw, Pencil, Heart,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { knowledgeApi, KnowledgeShare, KnowledgeKpiData } from "@/lib/knowledge-api"
import { formatDate } from "@/lib/utils"
import { API_URL } from "@/lib/config"

// ── Constants ────────────────────────────────────────────────────────────────

const CATEGORIES = [
  "General", "Strategy", "SEO", "Social Media", "Email Marketing",
  "PPC", "Content", "Analytics", "Design", "Development",
  "Sales", "HR", "Finance", "Operations", "Leadership",
  "Concept video", "Service Content", "Clothes Content", "Shose Content",
]

const FILE_TYPE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  PDF: FileText,
  Video: Video,
  Excel: FileSpreadsheet,
  Word: FileText,
  PowerPoint: Presentation,
  Image: FileText,
  File: Paperclip,
}

const FILE_TYPE_COLORS: Record<string, string> = {
  PDF: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  Video: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  Excel: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  Word: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  PowerPoint: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  Image: "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400",
  File: "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400",
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function getFileIcon(fileType: string | null) {
  if (!fileType) return Globe
  return FILE_TYPE_ICONS[fileType] || Paperclip
}

function getFileColor(fileType: string | null) {
  if (!fileType) return "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400"
  return FILE_TYPE_COLORS[fileType] || FILE_TYPE_COLORS.File
}

function getUserInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function parseKeyTakeaways(raw: string | null): string[] {
  if (!raw) return []
  return raw
    .split(/\n|•|–|-/)
    .map((s) => s.trim())
    .filter(Boolean)
}

// ── Upload Dialog ────────────────────────────────────────────────────────────

interface UploadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

function UploadDialog({ open, onOpenChange, onSuccess }: UploadDialogProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tagInput, setTagInput] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)

  const [form, setForm] = useState({
    title: "",
    summary: "",
    takeaway1: "",
    takeaway2: "",
    takeaway3: "",
    category: "General",
    tags: [] as string[],
    external_url: "",
    file: null as File | null,
  })

  const reset = () => {
    setForm({
      title: "",
      summary: "",
      takeaway1: "",
      takeaway2: "",
      takeaway3: "",
      category: "General",
      tags: [],
      external_url: "",
      file: null,
    })
    setTagInput("")
    setError(null)
    if (fileRef.current) fileRef.current.value = ""
  }

  const handleClose = () => {
    reset()
    onOpenChange(false)
  }

  const addTag = () => {
    const tag = tagInput.trim().toLowerCase().replace(/\s+/g, "-")
    if (tag && !form.tags.includes(tag)) {
      setForm((prev) => ({ ...prev, tags: [...prev.tags, tag] }))
    }
    setTagInput("")
  }

  const removeTag = (tag: string) => {
    setForm((prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tag) }))
  }

  const handleSubmit = async () => {
    if (!form.title.trim()) {
      setError("Title is required.")
      return
    }
    if (!form.summary.trim()) {
      setError("Summary is required — briefly describe what this knowledge share covers.")
      return
    }
    if (!form.takeaway1.trim() || !form.takeaway2.trim() || !form.takeaway3.trim()) {
      setError("All 3 Key Takeaways are required.")
      return
    }
    if (!form.file && !form.external_url.trim()) {
      setError("Please attach a file or provide an external URL.")
      return
    }
    setLoading(true)
    setError(null)
    try {
      const combined = [form.takeaway1.trim(), form.takeaway2.trim(), form.takeaway3.trim()].join("\n")
      await knowledgeApi.create({
        title: form.title.trim(),
        summary: form.summary.trim(),
        key_takeaways: combined,
        category: form.category,
        tags: form.tags.length ? form.tags : undefined,
        external_url: form.external_url.trim() || undefined,
        file: form.file,
      })
      handleClose()
      onSuccess()
    } catch (e: any) {
      setError(e.message || "Upload failed. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-5xl w-[95vw] max-h-[92vh] overflow-y-auto p-0">
        {/* ── Landscape header ── */}
        <div className="flex items-center gap-3 px-6 pt-6 pb-4 border-b">
          <div className="p-2 rounded-lg bg-primary/10">
            <Share2 className="h-5 w-5 text-primary" />
          </div>
          <div>
            <DialogTitle className="text-lg">Share Knowledge</DialogTitle>
            <DialogDescription className="text-xs">
              Share what you've learned. <strong>Summary</strong> and all <strong>3 Key Takeaways</strong> are required.
            </DialogDescription>
          </div>
        </div>

        <div className="px-6 py-5">
          {error && (
            <div className="flex items-center gap-2 p-3 mb-4 rounded-lg bg-destructive/10 text-destructive text-sm">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {/* ── TWO-COLUMN LANDSCAPE LAYOUT ── */}
          <div className="grid grid-cols-2 gap-6">

            {/* ── LEFT COLUMN ── */}
            <div className="space-y-4">
              {/* Title */}
              <div className="space-y-1.5">
                <Label htmlFor="ks-title">
                  Title <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="ks-title"
                  placeholder="e.g. How We Increased CTR by 40% in Q1"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                />
              </div>

              {/* Category */}
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm((p) => ({ ...p, category: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Summary — required */}
              <div className="space-y-1.5">
                <Label htmlFor="ks-summary">
                  Summary <span className="text-destructive">*</span>
                  <span className="ml-1 text-xs text-muted-foreground font-normal">— must be complete</span>
                </Label>
                <Textarea
                  id="ks-summary"
                  placeholder="Write a complete description of what this knowledge share covers, why it matters, and what readers will gain from it…"
                  rows={5}
                  value={form.summary}
                  onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
                  className={!form.summary.trim() && error ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                <div className="flex justify-end">
                  <span className={`text-xs ${form.summary.length < 20 ? "text-muted-foreground" : "text-green-600"}`}>
                    {form.summary.length} chars
                  </span>
                </div>
              </div>

              {/* File or URL */}
              <div className="space-y-3">
                <Label>Attachment <span className="text-destructive">*</span></Label>

                {/* File Upload zone */}
                <div
                  className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors ${
                    form.file ? "border-primary/60 bg-primary/5" : "hover:border-primary/50"
                  } ${form.external_url ? "opacity-50 pointer-events-none" : ""}`}
                  onClick={() => !form.external_url && fileRef.current?.click()}
                >
                  {form.file ? (
                    <div className="space-y-1">
                      <Paperclip className="h-5 w-5 mx-auto text-primary" />
                      <p className="text-sm font-medium truncate">{form.file.name}</p>
                      <p className="text-xs text-muted-foreground">{(form.file.size / 1024 / 1024).toFixed(1)} MB</p>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive h-6 px-2"
                        onClick={(e) => {
                          e.stopPropagation()
                          setForm((p) => ({ ...p, file: null }))
                          if (fileRef.current) fileRef.current.value = ""
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <Upload className="h-6 w-6 mx-auto text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">Click to upload a file</p>
                      <p className="text-xs text-muted-foreground">PDF, Video, Excel, Word, PPT (max 50 MB)</p>
                    </div>
                  )}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.doc,.docx,.xlsx,.xls,.csv,.pptx,.ppt,.mp4,.mov,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null
                    setForm((p) => ({ ...p, file: f, external_url: f ? "" : p.external_url }))
                  }}
                />

                {/* Divider */}
                <div className="flex items-center gap-2">
                  <div className="flex-1 border-t" />
                  <span className="text-xs text-muted-foreground px-1">or</span>
                  <div className="flex-1 border-t" />
                </div>

                {/* External URL */}
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-9"
                    placeholder="https://example.com/article"
                    value={form.external_url}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, external_url: e.target.value, file: e.target.value ? null : p.file }))
                      if (e.target.value && fileRef.current) fileRef.current.value = ""
                    }}
                    disabled={!!form.file}
                  />
                </div>
              </div>
            </div>

            {/* ── RIGHT COLUMN ── */}
            <div className="space-y-4">
              {/* Key Takeaways — 3 individual required fields */}
              <div className="space-y-3">
                <div>
                  <Label className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    Key Takeaways
                    <span className="text-destructive">*</span>
                    <span className="ml-1 text-xs text-muted-foreground font-normal">— all 3 required</span>
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Each takeaway should be a concrete, actionable insight from this resource.
                  </p>
                </div>

                {/* Takeaway 1 */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">1</div>
                    <Label htmlFor="ks-t1" className="text-sm font-medium">First Takeaway <span className="text-destructive">*</span></Label>
                  </div>
                  <Input
                    id="ks-t1"
                    placeholder="e.g. Short-form videos under 30s get 2× more engagement"
                    value={form.takeaway1}
                    onChange={(e) => setForm((p) => ({ ...p, takeaway1: e.target.value }))}
                    className={!form.takeaway1.trim() && error ? "border-destructive" : ""}
                  />
                </div>

                {/* Takeaway 2 */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">2</div>
                    <Label htmlFor="ks-t2" className="text-sm font-medium">Second Takeaway <span className="text-destructive">*</span></Label>
                  </div>
                  <Input
                    id="ks-t2"
                    placeholder="e.g. Consistent posting schedule increases reach by 35%"
                    value={form.takeaway2}
                    onChange={(e) => setForm((p) => ({ ...p, takeaway2: e.target.value }))}
                    className={!form.takeaway2.trim() && error ? "border-destructive" : ""}
                  />
                </div>

                {/* Takeaway 3 */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">3</div>
                    <Label htmlFor="ks-t3" className="text-sm font-medium">Third Takeaway <span className="text-destructive">*</span></Label>
                  </div>
                  <Input
                    id="ks-t3"
                    placeholder="e.g. A/B test CTAs every 2 weeks to improve conversion"
                    value={form.takeaway3}
                    onChange={(e) => setForm((p) => ({ ...p, takeaway3: e.target.value }))}
                    className={!form.takeaway3.trim() && error ? "border-destructive" : ""}
                  />
                </div>

                {/* Completeness indicator */}
                <div className="flex items-center gap-1.5 pt-1">
                  {[form.takeaway1, form.takeaway2, form.takeaway3].map((t, i) => (
                    <div
                      key={i}
                      className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${
                        t.trim()
                          ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {t.trim() ? <Check className="h-2.5 w-2.5" /> : <span className="h-2.5 w-2.5 inline-block" />}
                      Takeaway {i + 1}
                    </div>
                  ))}
                </div>
              </div>

              {/* Tags */}
              <div className="space-y-1.5">
                <Label>Tags <span className="text-xs text-muted-foreground font-normal">(optional)</span></Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="Add tag (press Enter)"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        addTag()
                      }
                    }}
                  />
                  <Button type="button" variant="outline" size="sm" onClick={addTag} className="shrink-0">
                    <Tag className="h-4 w-4" />
                  </Button>
                </div>
                {form.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {form.tags.map((tag) => (
                      <Badge
                        key={tag}
                        variant="secondary"
                        className="cursor-pointer gap-1"
                        onClick={() => removeTag(tag)}
                      >
                        {tag}
                        <X className="h-2.5 w-2.5" />
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Completion checklist */}
              <div className="rounded-lg border bg-muted/30 p-3 space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Checklist</p>
                {[
                  { label: "Title", done: !!form.title.trim() },
                  { label: "Summary (complete)", done: form.summary.trim().length >= 20 },
                  { label: "Takeaway 1", done: !!form.takeaway1.trim() },
                  { label: "Takeaway 2", done: !!form.takeaway2.trim() },
                  { label: "Takeaway 3", done: !!form.takeaway3.trim() },
                  { label: "File or link", done: !!(form.file || form.external_url.trim()) },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs">
                    <div className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 ${item.done ? "bg-green-500" : "bg-muted-foreground/20"}`}>
                      {item.done && <Check className="h-2.5 w-2.5 text-white" />}
                    </div>
                    <span className={item.done ? "text-green-700 dark:text-green-400" : "text-muted-foreground"}>
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-t bg-muted/30">
          <Button variant="outline" onClick={handleClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Uploading…
              </>
            ) : (
              <>
                <Share2 className="mr-2 h-4 w-4" />
                Share Knowledge
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Edit Dialog ──────────────────────────────────────────────────────────────

interface EditDialogProps {
  share: KnowledgeShare | null
  open: boolean
  onOpenChange: (v: boolean) => void
  onSuccess: () => void
}

function EditDialog({ share, open, onOpenChange, onSuccess }: EditDialogProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tagInput, setTagInput] = useState("")

  const [form, setForm] = useState({
    title: "",
    summary: "",
    takeaway1: "",
    takeaway2: "",
    takeaway3: "",
    category: "General",
    tags: [] as string[],
    external_url: "",
  })

  useEffect(() => {
    if (share) {
      const takeaways = parseKeyTakeaways(share.key_takeaways)
      setForm({
        title: share.title,
        summary: share.summary ?? "",
        takeaway1: takeaways[0] ?? "",
        takeaway2: takeaways[1] ?? "",
        takeaway3: takeaways[2] ?? "",
        category: share.category,
        tags: share.tags ?? [],
        external_url: share.external_url ?? "",
      })
      setError(null)
      setTagInput("")
    }
  }, [share])

  const handleClose = () => { setError(null); onOpenChange(false) }

  const addTag = () => {
    const tag = tagInput.trim().toLowerCase().replace(/\s+/g, "-")
    if (tag && !form.tags.includes(tag)) setForm((p) => ({ ...p, tags: [...p.tags, tag] }))
    setTagInput("")
  }
  const removeTag = (tag: string) => setForm((p) => ({ ...p, tags: p.tags.filter((t) => t !== tag) }))

  const handleSubmit = async () => {
    if (!form.title.trim()) { setError("Title is required."); return }
    if (!form.summary.trim()) { setError("Summary is required."); return }
    if (!form.takeaway1.trim() || !form.takeaway2.trim() || !form.takeaway3.trim()) {
      setError("All 3 Key Takeaways are required."); return
    }
    setLoading(true); setError(null)
    try {
      await knowledgeApi.update(share!.id, {
        title: form.title.trim(),
        summary: form.summary.trim(),
        key_takeaways: [form.takeaway1, form.takeaway2, form.takeaway3].map((t) => t.trim()).join("\n"),
        category: form.category,
        tags: form.tags,
        external_url: form.external_url.trim() || undefined,
      })
      handleClose()
      onSuccess()
    } catch (e: any) {
      setError(e.message || "Update failed.")
    } finally {
      setLoading(false)
    }
  }

  if (!share) return null

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-5xl w-[95vw] max-h-[92vh] overflow-y-auto p-0">
        <div className="flex items-center gap-3 px-6 pt-6 pb-4 border-b">
          <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
            <Pencil className="h-5 w-5 text-amber-600" />
          </div>
          <div>
            <DialogTitle className="text-lg">Edit Knowledge Share</DialogTitle>
            <DialogDescription className="text-xs">
              Update your post. All fields remain required.
            </DialogDescription>
          </div>
        </div>

        <div className="px-6 py-5">
          {error && (
            <div className="flex items-center gap-2 p-3 mb-4 rounded-lg bg-destructive/10 text-destructive text-sm">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />{error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-6">
            {/* LEFT */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="edit-title">Title <span className="text-destructive">*</span></Label>
                <Input id="edit-title" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} />
              </div>

              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm((p) => ({ ...p, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-summary">
                  Summary <span className="text-destructive">*</span>
                  <span className="ml-1 text-xs text-muted-foreground font-normal">— must be complete</span>
                </Label>
                <Textarea
                  id="edit-summary"
                  rows={6}
                  value={form.summary}
                  onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-url">External Link</Label>
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="edit-url"
                    className="pl-9"
                    placeholder="https://…"
                    value={form.external_url}
                    onChange={(e) => setForm((p) => ({ ...p, external_url: e.target.value }))}
                  />
                </div>
              </div>

              {share.file_path && (
                <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground flex items-start gap-2">
                  <Paperclip className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
                  <span><strong>{share.file_name}</strong> is already attached. File cannot be changed after upload.</span>
                </div>
              )}
            </div>

            {/* RIGHT */}
            <div className="space-y-4">
              <div className="space-y-3">
                <div>
                  <Label className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    Key Takeaways <span className="text-destructive">*</span>
                    <span className="ml-1 text-xs text-muted-foreground font-normal">— all 3 required</span>
                  </Label>
                </div>

                {([
                  { id: "edit-t1", field: "takeaway1" as const, label: "First Takeaway" },
                  { id: "edit-t2", field: "takeaway2" as const, label: "Second Takeaway" },
                  { id: "edit-t3", field: "takeaway3" as const, label: "Third Takeaway" },
                ] as const).map((item, idx) => (
                  <div key={item.id} className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">{idx + 1}</div>
                      <Label htmlFor={item.id} className="text-sm font-medium">{item.label} <span className="text-destructive">*</span></Label>
                    </div>
                    <Input
                      id={item.id}
                      value={form[item.field]}
                      onChange={(e) => setForm((p) => ({ ...p, [item.field]: e.target.value }))}
                      className={!form[item.field].trim() && !!error ? "border-destructive" : ""}
                    />
                  </div>
                ))}

                <div className="flex items-center gap-1.5 pt-1">
                  {[form.takeaway1, form.takeaway2, form.takeaway3].map((t, i) => (
                    <div key={i} className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${t.trim() ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-muted text-muted-foreground"}`}>
                      {t.trim() ? <Check className="h-2.5 w-2.5" /> : <span className="h-2.5 w-2.5 inline-block" />}
                      Takeaway {i + 1}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Tags</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="Add tag (press Enter)"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag() } }}
                  />
                  <Button type="button" variant="outline" size="sm" onClick={addTag} className="shrink-0">
                    <Tag className="h-4 w-4" />
                  </Button>
                </div>
                {form.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {form.tags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="cursor-pointer gap-1" onClick={() => removeTag(tag)}>
                        {tag}<X className="h-2.5 w-2.5" />
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-t bg-muted/30">
          <Button variant="outline" onClick={handleClose} disabled={loading}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading} className="bg-amber-600 hover:bg-amber-700 text-white">
            {loading
              ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</>
              : <><Pencil className="mr-2 h-4 w-4" />Save Changes</>}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Knowledge Card ───────────────────────────────────────────────────────────

function KnowledgeCard({
  share,
  currentUserId,
  onView,
  onDownload,
  onEdit,
}: {
  share: KnowledgeShare
  currentUserId: number | null
  onView: (share: KnowledgeShare) => void
  onDownload: (share: KnowledgeShare) => void
  onEdit: (share: KnowledgeShare) => void
}) {
  const FileIcon = getFileIcon(share.file_type)
  const colorClass = getFileColor(share.file_type)
  const takeaways = parseKeyTakeaways(share.key_takeaways)
  const isOwner = share.user_id === currentUserId

  // Optimistic like state
  const [liked, setLiked] = useState(share.liked_by_me ?? false)
  const [likesCount, setLikesCount] = useState(share.likes_count ?? 0)
  const [liking, setLiking] = useState(false)

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (liking) return
    setLiking(true)
    const wasLiked = liked
    setLiked(!wasLiked)
    setLikesCount((c) => wasLiked ? c - 1 : c + 1)
    try {
      const res = await knowledgeApi.like(share.id)
      setLiked(res.liked)
      setLikesCount(res.likes_count)
    } catch {
      // revert on error
      setLiked(wasLiked)
      setLikesCount((c) => wasLiked ? c + 1 : c - 1)
    } finally {
      setLiking(false)
    }
  }

  return (
    <Card className="hover:shadow-md transition-shadow group">
      <CardHeader className="pb-3">
        <div className="flex items-start gap-3">
          <div className={`p-2.5 rounded-lg flex-shrink-0 ${colorClass}`}>
            <FileIcon className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <CardTitle className="text-base leading-snug line-clamp-2">
                {share.title}
              </CardTitle>
              {isOwner && (
                <Badge variant="outline" className="text-xs shrink-0 text-primary border-primary/40">
                  Mine
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              {share.file_type && (
                <Badge variant="outline" className="text-xs">
                  {share.file_type}
                </Badge>
              )}
              <Badge variant="secondary" className="text-xs">
                {share.category}
              </Badge>
              {share.external_url && !share.file_path && (
                <Badge variant="outline" className="text-xs text-indigo-600 border-indigo-300">
                  <Globe className="h-2.5 w-2.5 mr-0.5" />
                  Link
                </Badge>
              )}
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Summary */}
        {share.summary && (
          <p className="text-sm text-muted-foreground line-clamp-2">{share.summary}</p>
        )}

        {/* Key Takeaways */}
        {takeaways.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1">
              <Sparkles className="h-3 w-3" />
              Key Takeaways
            </p>
            <ul className="space-y-0.5">
              {takeaways.slice(0, 3).map((t, i) => (
                <li key={i} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                  <Check className="h-3 w-3 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="line-clamp-1">{t}</span>
                </li>
              ))}
              {takeaways.length > 3 && (
                <li className="text-xs text-muted-foreground pl-4.5">
                  +{takeaways.length - 3} more…
                </li>
              )}
            </ul>
          </div>
        )}

        {/* Tags */}
        {share.tags && share.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {share.tags.slice(0, 4).map((tag, i) => (
              <Badge key={i} variant="outline" className="text-xs py-0">
                {tag}
              </Badge>
            ))}
            {share.tags.length > 4 && (
              <Badge variant="outline" className="text-xs py-0">
                +{share.tags.length - 4}
              </Badge>
            )}
          </div>
        )}

        {/* Meta */}
        <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground py-2 border-t">
          <div className="flex items-center gap-1">
            <Eye className="h-3 w-3" />
            {share.views} views
          </div>
          {share.file_path && (
            <div className="flex items-center gap-1">
              <Download className="h-3 w-3" />
              {share.downloads} downloads
            </div>
          )}
          {share.file_size && (
            <div className="flex items-center gap-1 col-span-1">
              <Paperclip className="h-3 w-3" />
              {share.file_size}
            </div>
          )}
          <div className="flex items-center gap-1 col-span-2">
            <Calendar className="h-3 w-3" />
            {share.user?.name} · {formatDate(new Date(share.created_at))}
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2">
          {/* Like + Edit row */}
          <div className="flex items-center gap-1">
            <button
              onClick={handleLike}
              disabled={liking}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-sm transition-colors ${
                liked
                  ? "text-rose-500 bg-rose-50 hover:bg-rose-100 dark:bg-rose-900/20 dark:hover:bg-rose-900/30"
                  : "text-muted-foreground hover:bg-muted hover:text-rose-500"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 transition-all ${liked ? "fill-rose-500" : ""}`} />
              <span className="text-xs font-medium">{likesCount > 0 ? likesCount : "Like"}</span>
            </button>
            <div className="flex-1" />
            {isOwner && (
              <button
                onClick={() => onEdit(share)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-sm text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span className="text-xs font-medium">Edit</span>
              </button>
            )}
          </div>

          {/* View / Download / Open */}
          <div className="flex gap-2">
            <Button
              size="sm"
              className="flex-1"
              onClick={() => onView(share)}
            >
              <Eye className="mr-1.5 h-3.5 w-3.5" />
              View
            </Button>
            {share.file_path && (
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => onDownload(share)}
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Download
              </Button>
            )}
            {share.external_url && !share.file_path && (
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                asChild
              >
                <a href={share.external_url} target="_blank" rel="noopener noreferrer">
                  <Globe className="mr-1.5 h-3.5 w-3.5" />
                  Open
                </a>
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ── KPI Progress ─────────────────────────────────────────────────────────────

function KpiProgress({ kpi }: { kpi: KnowledgeKpiData | null }) {
  if (!kpi) return null

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">My Weekly KPI</CardTitle>
          </div>
          <Badge
            className={
              kpi.met
                ? "bg-green-100 text-green-700 border-green-300 dark:bg-green-900/30"
                : "bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-900/30"
            }
          >
            {kpi.met ? (
              <><Check className="h-3 w-3 mr-1" />KPI Met</>
            ) : (
              <><TrendingUp className="h-3 w-3 mr-1" />In Progress</>
            )}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-lg bg-background p-3 border">
            <p className="text-2xl font-bold text-primary">{kpi.uploaded}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Uploaded</p>
          </div>
          <div className="rounded-lg bg-background p-3 border">
            <p className="text-2xl font-bold">{kpi.target}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Target / Week</p>
          </div>
          <div className="rounded-lg bg-background p-3 border">
            <p className="text-2xl font-bold text-green-600">{kpi.percentage}%</p>
            <p className="text-xs text-muted-foreground mt-0.5">Completion</p>
          </div>
        </div>

        {/* Progress bar */}
        <div>
          <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
            <span>Week {kpi.current_week} Progress</span>
            <span>{kpi.uploaded} / {kpi.target} uploads</span>
          </div>
          <div className="w-full bg-muted rounded-full h-2.5">
            <div
              className={`h-2.5 rounded-full transition-all ${
                kpi.met ? "bg-green-500" : "bg-primary"
              }`}
              style={{ width: `${kpi.percentage}%` }}
            />
          </div>
        </div>

        {/* 8-week history */}
        {kpi.history && kpi.history.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">
              8-Week History
            </p>
            <div className="flex items-end gap-1 h-16">
              {kpi.history.map((h, i) => {
                const pct = h.target > 0 ? Math.min(100, (h.count / h.target) * 100) : 0
                return (
                  <div
                    key={i}
                    className="flex-1 flex flex-col items-center gap-0.5"
                    title={`${h.week}: ${h.count}/${h.target}`}
                  >
                    <div className="w-full flex items-end" style={{ height: 40 }}>
                      <div
                        className={`w-full rounded-t transition-all ${
                          h.met
                            ? "bg-green-500/80"
                            : i === kpi.history.length - 1
                            ? "bg-primary/80"
                            : "bg-muted-foreground/30"
                        }`}
                        style={{ height: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                    <span className="text-[9px] text-muted-foreground">{h.week}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ── View Detail Dialog ───────────────────────────────────────────────────────

function ViewDialog({
  share,
  open,
  onOpenChange,
  onDownload,
  currentUserId,
  onEdit,
}: {
  share: KnowledgeShare | null
  open: boolean
  onOpenChange: (v: boolean) => void
  onDownload: (s: KnowledgeShare) => void
  currentUserId: number | null
  onEdit: (s: KnowledgeShare) => void
}) {
  if (!share) return null
  const FileIcon = getFileIcon(share.file_type)
  const colorClass = getFileColor(share.file_type)
  const takeaways = parseKeyTakeaways(share.key_takeaways)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <div className={`p-2.5 rounded-lg flex-shrink-0 ${colorClass}`}>
              <FileIcon className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg leading-snug">{share.title}</DialogTitle>
              <div className="flex items-center gap-2 mt-1.5">
                <Badge variant="secondary">{share.category}</Badge>
                {share.file_type && <Badge variant="outline">{share.file_type}</Badge>}
                <span className="text-xs text-muted-foreground">
                  W{share.week_number} {share.year}
                </span>
              </div>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Uploader */}
          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center text-sm font-bold text-primary">
              {share.user ? getUserInitials(share.user.name) : "?"}
            </div>
            <div>
              <p className="text-sm font-medium">{share.user?.name || "Team Member"}</p>
              <p className="text-xs text-muted-foreground">
                {[share.user?.position, share.user?.department].filter(Boolean).join(" · ") || "Team Member"}
              </p>
            </div>
            <div className="ml-auto text-xs text-muted-foreground">
              {formatDate(new Date(share.created_at))}
            </div>
          </div>

          {/* Summary */}
          {share.summary && (
            <div>
              <h4 className="text-sm font-semibold mb-1.5 flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-primary" />
                Summary
              </h4>
              <p className="text-sm text-muted-foreground leading-relaxed">{share.summary}</p>
            </div>
          )}

          {/* Key Takeaways */}
          {takeaways.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Key Takeaways
              </h4>
              <ul className="space-y-2">
                {takeaways.map((t, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <div className="w-5 h-5 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="h-3 w-3 text-green-600" />
                    </div>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Tags */}
          {share.tags && share.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {share.tags.map((tag, i) => (
                <Badge key={i} variant="outline">
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          {/* Stats */}
          <div className="flex items-center gap-4 text-sm text-muted-foreground border-t pt-3">
            <span className="flex items-center gap-1">
              <Eye className="h-4 w-4" />
              {share.views} views
            </span>
            {share.file_path && (
              <span className="flex items-center gap-1">
                <Download className="h-4 w-4" />
                {share.downloads} downloads
              </span>
            )}
            {share.file_size && (
              <span className="flex items-center gap-1">
                <Paperclip className="h-4 w-4" />
                {share.file_size}
              </span>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {share.user_id === currentUserId && (
            <Button
              variant="outline"
              className="text-amber-600 border-amber-300 hover:bg-amber-50 dark:hover:bg-amber-900/20"
              onClick={() => { onOpenChange(false); onEdit(share) }}
            >
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </Button>
          )}
          {share.file_path && (
            <Button onClick={() => onDownload(share)}>
              <Download className="mr-2 h-4 w-4" />
              Download
            </Button>
          )}
          {share.external_url && !share.file_path && (
            <Button asChild>
              <a href={share.external_url} target="_blank" rel="noopener noreferrer">
                <Globe className="mr-2 h-4 w-4" />
                Open Resource
              </a>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Excel Exporter for Knowledge Shares
function exportToExcel(
  shares: KnowledgeShare[],
  activeCategory: string,
  timeFilter: string,
  dateFrom: string,
  dateTo: string
) {
  const generatedDate = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  
  const th = (txt: string, right = false) =>
    `<td style="background:#1e3a5f;color:#fff;font-weight:700;padding:6px 10px;border:1px solid #1e3a5f;font-size:11px;${right ? "text-align:right" : ""}">${txt}</td>`;
  const td = (txt: string, bold = false, right = false, bg = "") =>
    `<td style="padding:5px 10px;border:1px solid #d1d5db;font-size:11px;${bold ? "font-weight:700;" : ""}${right ? "text-align:right;" : ""}${bg ? `background:${bg};` : ""}">${txt}</td>`;

  const filterInfo = `Category: ${activeCategory} | Time Filter: ${timeFilter}${timeFilter === "custom" ? ` (From: ${dateFrom || "—"} To: ${dateTo || "—"})` : ""}`;

  const rows = shares.map((s, i) => {
    const title = s.title;
    const cat = s.category;
    const summary = s.summary || "—";
    const takeaways = parseKeyTakeaways(s.key_takeaways).join(" ; ");
    const tags = s.tags && s.tags.length > 0 ? s.tags.join(", ") : "—";
    const link = s.external_url || (s.file_path ? `${API_URL}/storage/${s.file_path}` : "—");
    const uploader = s.user?.name || "—";
    const dateShared = new Date(s.created_at).toLocaleDateString("en-GB");

    return `<tr>
      ${td(String(i + 1), false, true)}
      ${td(title, true)}
      ${td(cat)}
      ${td(summary)}
      ${td(takeaways)}
      ${td(tags)}
      ${td(link)}
      ${td(uploader)}
      ${td(dateShared)}
    </tr>`;
  }).join("");

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
<head><meta charset="UTF-8">
  <xml><x:ExcelWorkbook><x:ExcelWorksheets>
    <x:ExcelWorksheet><x:Name>Knowledge Shares</x:Name>
    <x:WorksheetOptions>
      <x:Selected/>
      <x:Print><x:FitWidth/><x:Landscape/></x:Print>
    </x:WorksheetOptions>
    </x:ExcelWorksheet>
  </x:ExcelWorksheets></x:ExcelWorkbook></xml>
</head>
<body style="font-family:Arial;font-size:11px">
  <h2 style="color:#1e3a5f;font-size:16px;margin-bottom:2px">Knowledge Share Export</h2>
  <p style="font-size:10px;color:#666;margin-bottom:10px">Generated: ${generatedDate} &nbsp;·&nbsp; Filters: ${filterInfo}</p>

  <table style="border-collapse:collapse">
    <thead>
      <tr>
        ${th("No.")}
        ${th("Title")}
        ${th("Category")}
        ${th("Summary")}
        ${th("Key Takeaways")}
        ${th("Tags / Keywords")}
        ${th("Link / Resource URL")}
        ${th("Shared By")}
        ${th("Date Shared")}
      </tr>
    </thead>
    <tbody>
      ${rows.length > 0 ? rows : `<tr><td colspan="9" style="text-align:center;padding:10px;color:#999">No knowledge shares found matching current criteria.</td></tr>`}
    </tbody>
  </table>
</body></html>`;

  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const fileCategory = activeCategory.replace(/[\/\s:]+/g, "-");
  a.download = `knowledge-share-export-${fileCategory}-${generatedDate.replace(/[\/\s:]+/g, "-")}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function KnowledgePage() {
  const { user } = useAuth()
  const [shares, setShares] = useState<KnowledgeShare[]>([])
  const [kpi, setKpi] = useState<KnowledgeKpiData | null>(null)
  const [categories, setCategories] = useState<{ category: string; count: number }[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState("")
  const [activeCategory, setActiveCategory] = useState("All")
  const [timeFilter, setTimeFilter] = useState<"all" | "week" | "month" | "custom">("all")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [uploadOpen, setUploadOpen] = useState(false)
  const [viewShare, setViewShare] = useState<KnowledgeShare | null>(null)
  const [editShare, setEditShare] = useState<KnowledgeShare | null>(null)

  // Compute ISO week / month / year for the current moment
  const getNow = () => {
    const d = new Date()
    // ISO week calculation
    const jan4 = new Date(d.getFullYear(), 0, 4)
    const startOfWeek1 = new Date(jan4)
    startOfWeek1.setDate(jan4.getDate() - (jan4.getDay() || 7) + 1)
    const diffMs = d.getTime() - startOfWeek1.getTime()
    const weekNum = Math.floor(diffMs / (7 * 24 * 60 * 60 * 1000)) + 1
    return { week: weekNum, month: d.getMonth() + 1, year: d.getFullYear() }
  }

  // Computed stats from loaded data
  const totalShares = shares.length
  const thisWeekShares = kpi
    ? shares.filter(
        (s) => s.week_number === kpi.current_week && s.year === kpi.current_year
      ).length
    : 0

  // ── Data loading ────────────────────────────────────────────────────────────

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { week, month, year } = getNow()
      const timeParams =
        timeFilter === "week"   ? { week, year } :
        timeFilter === "month"  ? { month, year } :
        timeFilter === "custom" ? { date_from: dateFrom || undefined, date_to: dateTo || undefined } :
        {}
      const [sharesRes, kpiRes, catsRes] = await Promise.allSettled([
        knowledgeApi.list({ category: activeCategory, search, ...timeParams }),
        knowledgeApi.myKpi(),
        knowledgeApi.categories({ search, ...timeParams }),
      ])

      if (sharesRes.status === "fulfilled" && sharesRes.value) {
        const val = sharesRes.value
        setShares(Array.isArray(val?.data) ? val.data : Array.isArray(val) ? val : [])
      } else if (sharesRes.status === "rejected") {
        console.error("Failed to load knowledge shares:", sharesRes.reason)
        setError(sharesRes.reason?.message || "Failed to load knowledge shares.")
        setShares([])
      } else {
        setShares([])
      }

      if (kpiRes.status === "fulfilled" && kpiRes.value) {
        setKpi(kpiRes.value)
      }

      if (catsRes.status === "fulfilled" && Array.isArray(catsRes.value)) {
        setCategories(catsRes.value)
      } else {
        setCategories([])
      }
    } catch (e: any) {
      setError(e.message || "Failed to load knowledge shares.")
    } finally {
      setLoading(false)
    }
  }, [activeCategory, search, timeFilter, dateFrom, dateTo])

  useEffect(() => {
    const t = setTimeout(() => loadData(), search ? 400 : 0)
    return () => clearTimeout(t)
  }, [loadData, search])
  useAutoRefresh(loadData)

  const handleDownload = async (share: KnowledgeShare) => {
    try {
      const res = await knowledgeApi.download(share.id)
      if (res?.url) {
        const link = document.createElement("a")
        link.href = res.url
        link.download = res.file_name || share.file_name || "download"
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        // Refresh to update download count
        loadData()
      }
    } catch {
      // fail silently
    }
  }

  const handleView = (share: KnowledgeShare) => {
    setViewShare(share)
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  const safeCategories = Array.isArray(categories) ? categories : []
  const totalFilteredCount = safeCategories.reduce((sum, c) => sum + (c?.count ?? 0), 0)

  const allCategories = [
    { category: "All", count: totalFilteredCount },
    ...safeCategories,
  ]

  return (
    <div className="flex min-h-screen bg-background">
      <main className="main-content">

        {/* ── Header ── */}
        <header className="border-b bg-card px-6 py-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Share2 className="h-6 w-6 text-primary" />
                Knowledge Share
              </h1>
              <p className="text-sm text-muted-foreground">
                Share what you've learned · Browse the team's collective knowledge
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              {/* Time filter pills */}
              <div className="flex items-center rounded-lg border bg-muted/50 p-0.5 gap-0.5">
                {([
                  { key: "all",    label: "All Time" },
                  { key: "week",   label: "This Week" },
                  { key: "month",  label: "This Month" },
                  { key: "custom", label: "Custom" },
                ] as const).map(({ key, label }) => (
                  <button
                    key={key}
                    onClick={() => setTimeFilter(key)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      timeFilter === key
                        ? "bg-background shadow-sm text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {key === "custom" ? (
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />Custom
                      </span>
                    ) : label}
                  </button>
                ))}
              </div>

              {/* Custom date range */}
              {timeFilter === "custom" && (
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs">
                    <span className="text-muted-foreground whitespace-nowrap">From</span>
                    <input type="date" value={dateFrom} max={dateTo || undefined}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="bg-transparent text-xs outline-none w-28 cursor-pointer" />
                  </div>
                  <span className="text-muted-foreground text-xs">→</span>
                  <div className="flex items-center gap-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs">
                    <span className="text-muted-foreground whitespace-nowrap">To</span>
                    <input type="date" value={dateTo} min={dateFrom || undefined}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="bg-transparent text-xs outline-none w-28 cursor-pointer" />
                  </div>
                  {(dateFrom || dateTo) && (
                    <button onClick={() => { setDateFrom(""); setDateTo("") }}
                      className="text-muted-foreground hover:text-destructive transition-colors">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* Search */}
              <div className="relative hidden sm:block">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input type="text" placeholder="Search knowledge…"
                  className="pl-9 pr-8 py-2 border rounded-lg w-56 text-sm bg-background"
                  value={search} onChange={(e) => setSearch(e.target.value)} />
                {search && (
                  <button className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    onClick={() => setSearch("")}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <Button variant="outline" size="sm" onClick={() => loadData()}>
                <RefreshCw className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={() => exportToExcel(shares, activeCategory, timeFilter, dateFrom, dateTo)} className="h-9 gap-1.5 px-3 border-emerald-200 text-emerald-700 hover:bg-emerald-50 font-semibold">
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Excel
              </Button>
              <Button onClick={() => setUploadOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />Share Knowledge
              </Button>
            </div>
          </div>
        </header>

        <div className="p-6 space-y-5">

          {/* ── Compact stats + KPI banner ── */}
          <div className="grid gap-3 grid-cols-2 md:grid-cols-4 lg:grid-cols-6">
            {/* Stat: Total */}
            <Card className="col-span-1">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Share2 className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total Shares</p>
                  <p className="text-xl font-bold">{totalShares}</p>
                </div>
              </CardContent>
            </Card>

            {/* Stat: This week */}
            <Card className="col-span-1">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                  <Calendar className="h-4 w-4 text-blue-600" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">This Week</p>
                  <p className="text-xl font-bold">{thisWeekShares}</p>
                </div>
              </CardContent>
            </Card>

            {/* Stat: My uploads */}
            <Card className="col-span-1">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/30">
                  <Upload className="h-4 w-4 text-indigo-600" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">My Week</p>
                  <p className="text-xl font-bold text-primary">{kpi?.uploaded ?? 0}
                    <span className="text-sm font-normal text-muted-foreground">/{kpi?.target ?? "—"}</span>
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Stat: KPI status */}
            <Card className={`col-span-1 border-2 ${kpi?.met ? "border-green-400 bg-green-50 dark:bg-green-950/20" : "border-amber-300 bg-amber-50 dark:bg-amber-950/20"}`}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`p-2 rounded-lg ${kpi?.met ? "bg-green-100 dark:bg-green-900/30" : "bg-amber-100 dark:bg-amber-900/30"}`}>
                  <Target className={`h-4 w-4 ${kpi?.met ? "text-green-600" : "text-amber-600"}`} />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">KPI Status</p>
                  <p className={`text-xl font-bold ${kpi?.met ? "text-green-600" : "text-amber-600"}`}>
                    {kpi?.percentage ?? 0}%
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* KPI Progress bar (spans 2 cols) */}
            <Card className="col-span-2 md:col-span-4 lg:col-span-2">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium flex items-center gap-1">
                    <Target className="h-3 w-3 text-primary" />
                    Week {kpi?.current_week} Progress
                  </span>
                  <Badge className={kpi?.met
                    ? "bg-green-100 text-green-700 border-green-300 dark:bg-green-900/30 text-xs"
                    : "bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-900/30 text-xs"
                  }>
                    {kpi?.met ? <><Check className="h-2.5 w-2.5 mr-1" />KPI Met</> : <><TrendingUp className="h-2.5 w-2.5 mr-1" />In Progress</>}
                  </Badge>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${kpi?.met ? "bg-green-500" : "bg-primary"}`}
                    style={{ width: `${kpi?.percentage ?? 0}%` }}
                  />
                </div>
                <div className="flex items-end gap-0.5 h-8 mt-1">
                  {(kpi?.history ?? []).slice(-8).map((h, i, arr) => {
                    const pct = h.target > 0 ? Math.min(100, (h.count / h.target) * 100) : 0
                    return (
                      <div key={i} className="flex-1 flex flex-col items-center" title={`${h.week}: ${h.count}/${h.target}`}>
                        <div className="w-full flex items-end" style={{ height: 24 }}>
                          <div className={`w-full rounded-t transition-all ${h.met ? "bg-green-500/70" : i === arr.length - 1 ? "bg-primary/70" : "bg-muted-foreground/25"}`}
                            style={{ height: `${Math.max(4, pct)}%` }} />
                        </div>
                        <span className="text-[8px] text-muted-foreground leading-none mt-0.5">{h.week}</span>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── Error Banner ── */}
          {error && (
            <div className="flex items-center gap-2 p-4 rounded-lg bg-destructive/10 text-destructive">
              <AlertCircle className="h-5 w-5 flex-shrink-0" />
              <p className="text-sm">{error}</p>
              <Button variant="ghost" size="sm" onClick={() => loadData()} className="ml-auto">Retry</Button>
            </div>
          )}

          {/* ── Category chips row ── */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none">
            {allCategories.map((cat, i) => (
              <button
                key={i}
                onClick={() => setActiveCategory(cat.category)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
                  activeCategory === cat.category
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground border"
                }`}
              >
                {cat.category}
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                  activeCategory === cat.category
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-background text-muted-foreground"
                }`}>
                  {cat.count}
                </span>
              </button>
            ))}
          </div>

          {/* ── Content grid (full width) ── */}
          {loading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <Card key={i} className="animate-pulse">
                  <CardHeader>
                    <div className="flex gap-3">
                      <div className="w-10 h-10 rounded-lg bg-muted" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-muted rounded w-3/4" />
                        <div className="h-3 bg-muted rounded w-1/2" />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="h-3 bg-muted rounded w-full" />
                    <div className="h-3 bg-muted rounded w-2/3" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : shares.length === 0 ? (
            <Card className="flex flex-col items-center justify-center p-16 text-center border-dashed">
              <Share2 className="h-12 w-12 text-muted-foreground/40 mb-4" />
              <h3 className="text-lg font-semibold mb-2">No knowledge shares yet</h3>
              <p className="text-muted-foreground text-sm mb-4">
                {search || activeCategory !== "All" || timeFilter !== "all" || dateFrom || dateTo
                  ? "No results match your current filters."
                  : "Be the first to share your knowledge with the team!"}
              </p>
              {(!search && activeCategory === "All" && timeFilter === "all" && !dateFrom && !dateTo) && (
                <Button onClick={() => setUploadOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />Share Knowledge
                </Button>
              )}
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {shares.map((share) => (
                <KnowledgeCard
                  key={share.id}
                  share={share}
                  currentUserId={user?.id ?? null}
                  onView={handleView}
                  onDownload={handleDownload}
                  onEdit={(s) => setEditShare(s)}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Upload Dialog */}
      <UploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onSuccess={() => {
          loadData()
        }}
      />

      {/* View Detail Dialog */}
      <ViewDialog
        share={viewShare}
        open={!!viewShare}
        onOpenChange={(v) => { if (!v) setViewShare(null) }}
        onDownload={handleDownload}
        currentUserId={user?.id ?? null}
        onEdit={(s) => { setViewShare(null); setEditShare(s) }}
      />

      {/* Edit Dialog */}
      <EditDialog
        share={editShare}
        open={!!editShare}
        onOpenChange={(v) => { if (!v) setEditShare(null) }}
        onSuccess={() => { setEditShare(null); loadData() }}
      />
    </div>
  )
}
