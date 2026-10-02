"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { PageSkeleton } from "@/components/ui/skeleton-loader"
import {
  Megaphone, Plus, Pencil, Trash2, Globe, Eye, EyeOff,
  Clock, Users, User, CheckCircle2, AlertCircle, X, Search,
  PlayCircle, LogIn, Cake, PartyPopper, Bell, AlertTriangle, ShieldAlert,
} from "lucide-react"
import { remindersApi, Reminder, ReminderPayload } from "@/lib/reminders-api"
import { getPageCache, setPageCache } from "@/lib/page-cache"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"

const CACHE_KEY = "admin_reminders"

const TYPE_LABELS: Record<string, string> = {
  checkin: "Check-In",
  birthday: "Birthday",
  custom: "Custom",
  public: "Public",
  urgent: "URGENT",
}

const TARGET_LABELS: Record<string, string> = {
  all: "Everyone",
  role: "By Role",
  user: "Specific User",
}

const TYPE_COLORS: Record<string, string> = {
  checkin:  "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  birthday: "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300",
  custom:   "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300",
  public:   "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  urgent:   "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 font-bold tracking-wide",
}

const EMPTY_FORM: ReminderPayload = {
  title: "",
  body: "",
  type: "custom",
  target: "all",
  target_value: "",
  scheduled_at: "",
  is_active: true,
  is_published: false,
}

export default function RemindersPage() {
  const _initCache = getPageCache<Reminder[]>(CACHE_KEY)

  const [loading, setLoading] = useState(!_initCache)
  const loadingRef = useRef(false)
  const [reminders, setReminders] = useState<Reminder[]>(_initCache ?? [])
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")

  // Modal state
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<ReminderPayload>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Delete confirm
  const [deletingId, setDeletingId] = useState<number | null>(null)

  // Preview / test popup
  const [previewReminder, setPreviewReminder] = useState<Reminder | null>(null)

  useEffect(() => {
    loadReminders(!!_initCache)
  }, [])

  const loadReminders = async (background = false) => {
    if (loadingRef.current) return
    loadingRef.current = true
    if (!background) { setLoading(true); setError(null) }
    try {
      const res = await remindersApi.list()
      if (res?.success) {
        setReminders(res.data ?? [])
        setPageCache(CACHE_KEY, res.data ?? [])
      }
    } catch (e: any) {
      if (!background) setError(e.message || "Failed to load reminders")
    } finally {
      if (!background) setLoading(false)
      loadingRef.current = false
    }
  }

  useAutoRefresh(loadReminders, 30_000)

  const openCreate = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setModalError(null)
    setShowModal(true)
  }

  const openEdit = (r: Reminder) => {
    setEditingId(r.id)
    setForm({
      title: r.title,
      body: r.body,
      type: r.type,
      target: r.target,
      target_value: r.target_value ?? "",
      scheduled_at: r.scheduled_at
        ? new Date(r.scheduled_at).toISOString().slice(0, 16)
        : "",
      is_active: r.is_active,
      is_published: r.is_published,
    })
    setModalError(null)
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingId(null)
    setForm(EMPTY_FORM)
    setModalError(null)
  }

  const handleSave = async () => {
    if (!form.title.trim() || !form.body.trim()) {
      setModalError("Title and body are required.")
      return
    }
    setSaving(true)
    setModalError(null)
    try {
      const payload: ReminderPayload = {
        ...form,
        target_value: form.target === "all" ? null : (form.target_value || null),
        scheduled_at: form.scheduled_at || null,
      }
      if (editingId) {
        const res = await remindersApi.update(editingId, payload)
        if (res?.success) {
          setReminders(prev => prev.map(r => r.id === editingId ? res.data : r))
          setPageCache(CACHE_KEY, reminders.map(r => r.id === editingId ? res.data : r))
          flash("Reminder updated.")
          closeModal()
        } else {
          setModalError("Failed to update reminder.")
        }
      } else {
        const res = await remindersApi.create(payload)
        if (res?.success) {
          const updated = [res.data, ...reminders]
          setReminders(updated)
          setPageCache(CACHE_KEY, updated)
          flash("Reminder created.")
          closeModal()
        } else {
          setModalError("Failed to create reminder.")
        }
      }
    } catch (e: any) {
      setModalError(e.message || "An error occurred.")
    } finally {
      setSaving(false)
    }
  }

  const handlePublishToggle = async (r: Reminder) => {
    try {
      const res = await remindersApi.publish(r.id)
      if (res?.success) {
        const updated = reminders.map(x => x.id === r.id ? res.data : x)
        setReminders(updated)
        setPageCache(CACHE_KEY, updated)
        flash(res.message)
      }
    } catch (e: any) {
      setError(e.message || "Failed to toggle publish status.")
    }
  }

  const handleDelete = async (id: number) => {
    try {
      const res = await remindersApi.delete(id)
      if (res?.success) {
        const updated = reminders.filter(r => r.id !== id)
        setReminders(updated)
        setPageCache(CACHE_KEY, updated)
        setDeletingId(null)
        flash("Reminder deleted.")
      }
    } catch (e: any) {
      setError(e.message || "Failed to delete reminder.")
    }
  }

  const flash = (msg: string) => {
    setSuccessMsg(msg)
    setTimeout(() => setSuccessMsg(null), 3000)
  }

  const filtered = reminders.filter(r =>
    r.title.toLowerCase().includes(search.toLowerCase()) ||
    r.body.toLowerCase().includes(search.toLowerCase())
  )

  const published = reminders.filter(r => r.is_published).length
  const draft = reminders.filter(r => !r.is_published).length
  const scheduled = reminders.filter(r => r.scheduled_at).length

  if (loading) return <PageSkeleton />

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Page Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-border/40">
        <div>
          <h1 className="text-sm md:text-base font-bold text-foreground leading-tight">Automated Reminders &amp; SLA Schedules</h1>
          <p className="text-[11px] text-muted-foreground">Create, configure, and publish recurring alerts and deadline notices for your team</p>
        </div>
        <Button onClick={openCreate} size="sm" className="h-7 px-2.5 text-xs gap-1.5 shrink-0">
          <Plus className="h-3.5 w-3.5" />
          New Reminder
        </Button>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { label: "Total Reminders", value: reminders.length, color: "text-foreground", accent: "bg-blue-600" },
          { label: "Published & Active", value: published, color: "text-emerald-600 dark:text-emerald-400", accent: "bg-emerald-600" },
          { label: "Draft State", value: draft, color: "text-amber-600 dark:text-amber-400", accent: "bg-amber-600" },
          { label: "Scheduled Runs", value: scheduled, color: "text-blue-600 dark:text-blue-400", accent: "bg-purple-600" },
        ].map(s => (
          <div key={s.label} className="rounded-lg border bg-card/80 px-3 py-2 flex items-center justify-between shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div>
              <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">{s.label}</p>
              <p className={`text-sm font-bold leading-none mt-1 ${s.color}`}>{s.value}</p>
            </div>
            <span className={`w-2 h-2 rounded-full ${s.accent}`} />
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="relative w-full sm:w-72">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search reminders…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Notifications */}
      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 text-sm text-red-600 dark:text-red-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
          <button className="ml-auto" onClick={() => setError(null)}><X className="h-4 w-4" /></button>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {successMsg}
        </div>
      )}

      {/* Reminders list */}
      {filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="p-12 text-center text-muted-foreground">
            <Megaphone className="h-10 w-10 mx-auto mb-4 opacity-30" />
            <p className="font-medium">{search ? "No reminders match your search." : "No reminders yet."}</p>
            {!search && <p className="text-sm mt-1">Click <strong>New Reminder</strong> to create your first one.</p>}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map(r => (
            <Card key={r.id} className="border shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h3 className="font-semibold text-sm truncate">{r.title}</h3>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLORS[r.type] ?? TYPE_COLORS.custom}`}>
                        {TYPE_LABELS[r.type] ?? r.type}
                      </span>
                      <Badge variant={r.is_published ? "success" : "secondary"} className="text-xs">
                        {r.is_published ? "Published" : "Draft"}
                      </Badge>
                      {!r.is_active && (
                        <Badge variant="outline" className="text-xs text-muted-foreground">Inactive</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2">{r.body}</p>
                    <div className="flex flex-wrap gap-3 mt-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        {r.target === "all" ? <Globe className="h-3 w-3" /> : r.target === "role" ? <Users className="h-3 w-3" /> : <User className="h-3 w-3" />}
                        {TARGET_LABELS[r.target]}
                        {r.target !== "all" && r.target_value && ` — ${r.target_value}`}
                      </span>
                      {r.scheduled_at && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(r.scheduled_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
                        </span>
                      )}
                      {r.creator && (
                        <span className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {r.creator.name}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 text-xs text-violet-600 hover:text-violet-700 hover:bg-violet-50 dark:hover:bg-violet-950/20"
                      onClick={() => setPreviewReminder(r)}
                      title="Preview this popup"
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      Test
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 text-xs"
                      onClick={() => handlePublishToggle(r)}
                      title={r.is_published ? "Unpublish" : "Publish"}
                    >
                      {r.is_published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {r.is_published ? "Unpublish" : "Publish"}
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(r)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                      onClick={() => setDeletingId(r.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ─── Create / Edit Modal ─────────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <Card className="w-full max-w-lg shadow-2xl border-2 max-h-[90vh] overflow-y-auto">
            <CardHeader className="pb-4 border-b sticky top-0 bg-card z-10">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">
                  {editingId ? "Edit Reminder" : "New Reminder"}
                </CardTitle>
                <Button variant="ghost" size="icon" onClick={closeModal}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-5 space-y-4">

              {modalError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 text-sm text-red-600 dark:text-red-400">
                  {modalError}
                </div>
              )}

              {/* Title */}
              <div className="space-y-1.5">
                <Label htmlFor="r-title">Title <span className="text-red-500">*</span></Label>
                <Input
                  id="r-title"
                  placeholder="e.g. Daily Check-In Reminder"
                  value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                />
              </div>

              {/* Body */}
              <div className="space-y-1.5">
                <Label htmlFor="r-body">Message Body <span className="text-red-500">*</span></Label>
                <Textarea
                  id="r-body"
                  rows={4}
                  placeholder="Write the reminder content here…"
                  value={form.body}
                  onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
                />
              </div>

              {/* Type + Target */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="r-type">Type</Label>
                  <select
                    id="r-type"
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    value={form.type}
                    onChange={e => setForm(f => ({ ...f, type: e.target.value as any }))}
                  >
                    <option value="custom">Custom</option>
                    <option value="checkin">Check-In</option>
                    <option value="birthday">Birthday</option>
                    <option value="public">Public</option>
                    <option value="urgent">⚠️ URGENT</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="r-target">Audience</Label>
                  <select
                    id="r-target"
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    value={form.target}
                    onChange={e => setForm(f => ({ ...f, target: e.target.value as any, target_value: "" }))}
                  >
                    <option value="all">Everyone</option>
                    <option value="role">By Role</option>
                    <option value="user">Specific User ID</option>
                  </select>
                </div>
              </div>

              {/* Target value (only when not "all") */}
              {form.target !== "all" && (
                <div className="space-y-1.5">
                  <Label htmlFor="r-tval">
                    {form.target === "role" ? "Role Slug (e.g. manager)" : "User ID"}
                  </Label>
                  <Input
                    id="r-tval"
                    placeholder={form.target === "role" ? "manager" : "42"}
                    value={form.target_value ?? ""}
                    onChange={e => setForm(f => ({ ...f, target_value: e.target.value }))}
                  />
                </div>
              )}

              {/* Schedule */}
              <div className="space-y-1.5">
                <Label htmlFor="r-sched">Schedule Date & Time (optional)</Label>
                <Input
                  id="r-sched"
                  type="datetime-local"
                  value={form.scheduled_at ?? ""}
                  onChange={e => setForm(f => ({ ...f, scheduled_at: e.target.value }))}
                />
              </div>

              {/* Toggles */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40">
                <div>
                  <p className="text-sm font-medium">Active</p>
                  <p className="text-xs text-muted-foreground">Visible to recipients when published</p>
                </div>
                <Switch
                  checked={form.is_active}
                  onCheckedChange={v => setForm(f => ({ ...f, is_active: v }))}
                />
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40">
                <div>
                  <p className="text-sm font-medium">Published</p>
                  <p className="text-xs text-muted-foreground">Show to audience right away</p>
                </div>
                <Switch
                  checked={form.is_published}
                  onCheckedChange={v => setForm(f => ({ ...f, is_published: v }))}
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1" onClick={closeModal} disabled={saving}>
                  Cancel
                </Button>
                <Button className="flex-1" onClick={handleSave} disabled={saving}>
                  {saving ? "Saving…" : editingId ? "Update" : "Create"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ─── Preview / Test Modal ────────────────────────────────── */}
      {previewReminder && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-sm">
            {/* Admin label */}
            <div className="mb-2 flex items-center justify-center gap-2">
              <span className="rounded-full bg-violet-600 px-3 py-0.5 text-xs font-semibold text-white shadow">
                Preview — staff will see this popup
              </span>
            </div>

            {/* Close button */}
            <button
              onClick={() => setPreviewReminder(null)}
              className="absolute right-2 top-9 z-10 rounded-full bg-white/80 p-1 text-gray-500 shadow hover:bg-white hover:text-gray-800 dark:bg-gray-800/80 dark:text-gray-300 dark:hover:bg-gray-700"
            >
              <X className="h-4 w-4" />
            </button>

            {/* ── Check-in popup style ── */}
            {previewReminder.type === "checkin" && (
              <div className="rounded-2xl bg-white dark:bg-gray-900 shadow-2xl overflow-hidden border border-gray-100 dark:border-gray-800">
                <div className="p-6 flex flex-col items-center gap-4">
                  <div className="h-16 w-16 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center">
                    <Clock className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div className="text-center">
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">{previewReminder.title}</h2>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{previewReminder.body}</p>
                  </div>
                  <div className="w-full grid grid-cols-2 gap-2 rounded-xl bg-gray-50 dark:bg-gray-800 p-3 text-xs">
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="text-gray-400">Current Time</span>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="text-gray-400">Status</span>
                      <span className="rounded-full bg-green-100 px-2 py-0.5 font-semibold text-green-700">
                        On Time
                      </span>
                    </div>
                  </div>
                  <div className="flex w-full gap-3 pt-1">
                    <button className="flex-1 rounded-lg border border-gray-200 py-2 text-sm text-gray-600 hover:bg-gray-50">
                      Later
                    </button>
                    <button className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700">
                      <LogIn className="h-4 w-4" />
                      Check In Now
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── Birthday popup style ── */}
            {previewReminder.type === "birthday" && (
              <div className="rounded-2xl bg-white dark:bg-gray-900 shadow-2xl overflow-hidden border border-pink-100 dark:border-pink-800">
                <div className="bg-gradient-to-br from-pink-400 via-purple-500 to-indigo-500 p-6 flex flex-col items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Cake className="h-10 w-10 text-white drop-shadow" />
                    <PartyPopper className="h-8 w-8 text-yellow-200 drop-shadow" />
                  </div>
                  <h2 className="text-xl font-bold bg-gradient-to-r from-yellow-200 via-pink-100 to-white bg-clip-text text-transparent text-center">
                    {previewReminder.title}
                  </h2>
                </div>
                <div className="p-5 flex flex-col items-center gap-4">
                  <p className="text-center text-sm text-gray-600 dark:text-gray-300">{previewReminder.body}</p>
                  <div className="flex items-center gap-2 rounded-xl border border-pink-100 dark:border-pink-800 bg-pink-50 dark:bg-pink-950/20 px-4 py-2.5">
                    <div className="h-8 w-8 rounded-full bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold">
                      JD
                    </div>
                    <div className="text-sm">
                      <p className="font-semibold text-gray-900 dark:text-white">John Doe</p>
                      <p className="text-xs text-gray-400">Sample Employee</p>
                    </div>
                  </div>
                  <button className="w-full rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 py-2.5 text-sm font-semibold text-white shadow hover:opacity-90">
                    Got it! Let's celebrate! 🎉
                  </button>
                </div>
              </div>
            )}

            {/* ── URGENT style ── */}
            {previewReminder.type === "urgent" && (
              <div className="rounded-2xl bg-white dark:bg-gray-950 shadow-2xl overflow-hidden border-2 border-red-500">
                {/* Pulsing red top stripe */}
                <div className="bg-gradient-to-r from-red-600 via-orange-500 to-red-600 px-5 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-2.5 w-2.5 rounded-full bg-white animate-ping" />
                    <span className="text-xs font-black tracking-[0.2em] text-white uppercase">Urgent Notice</span>
                  </div>
                  <span className="text-xs text-red-100 opacity-80">
                    {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>

                {/* Main content */}
                <div className="p-6 flex flex-col items-center gap-5">
                  {/* Icon */}
                  <div className="relative">
                    <div className="h-20 w-20 rounded-full bg-red-100 dark:bg-red-900/40 flex items-center justify-center ring-4 ring-red-200 dark:ring-red-800">
                      <ShieldAlert className="h-10 w-10 text-red-600 dark:text-red-400" />
                    </div>
                    <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[9px] font-black text-white shadow">!</span>
                  </div>

                  {/* URGENT badge */}
                  <span className="rounded-full bg-red-600 px-4 py-0.5 text-xs font-black tracking-[0.18em] text-white shadow">
                    ⚠ URGENT
                  </span>

                  {/* Title */}
                  <div className="text-center space-y-1.5">
                    <h2 className="text-xl font-black text-red-700 dark:text-red-400 uppercase leading-tight">
                      {previewReminder.title}
                    </h2>
                    {/* Divider */}
                    <div className="mx-auto h-0.5 w-12 rounded-full bg-red-300 dark:bg-red-700" />
                  </div>

                  {/* Body */}
                  <p className="text-center text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                    {previewReminder.body}
                  </p>

                  {/* Timestamp */}
                  <div className="w-full rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-4 py-2.5 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-red-500 shrink-0" />
                    <p className="text-xs text-red-700 dark:text-red-300">
                      This message requires your immediate attention. Please read and acknowledge.
                    </p>
                  </div>

                  {/* Acknowledge button */}
                  <button
                    onClick={() => setPreviewReminder(null)}
                    className="w-full rounded-xl bg-red-600 py-3 text-sm font-black tracking-wide text-white shadow-lg hover:bg-red-700 active:scale-[0.98] transition-transform uppercase"
                  >
                    I Acknowledge
                  </button>
                </div>
              </div>
            )}

            {/* ── Custom / Public / generic style ── */}
            {(previewReminder.type === "custom" || previewReminder.type === "public") && (
              <div className="rounded-2xl bg-white dark:bg-gray-900 shadow-2xl overflow-hidden border border-gray-100 dark:border-gray-800">
                <div className="p-6 flex flex-col items-center gap-4">
                  <div className="h-16 w-16 rounded-full bg-violet-100 dark:bg-violet-900/40 flex items-center justify-center">
                    {previewReminder.type === "public"
                      ? <Globe className="h-8 w-8 text-violet-600 dark:text-violet-400" />
                      : <Bell className="h-8 w-8 text-violet-600 dark:text-violet-400" />
                    }
                  </div>
                  <div className="text-center">
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">{previewReminder.title}</h2>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{previewReminder.body}</p>
                  </div>
                  {previewReminder.scheduled_at && (
                    <p className="text-xs text-gray-400">
                      Scheduled: {new Date(previewReminder.scheduled_at).toLocaleString()}
                    </p>
                  )}
                  <button
                    onClick={() => setPreviewReminder(null)}
                    className="w-full rounded-xl bg-violet-600 py-2.5 text-sm font-semibold text-white shadow hover:bg-violet-700"
                  >
                    Got it, thanks!
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── Delete Confirm ──────────────────────────────────────── */}
      {deletingId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <Card className="w-full max-w-sm shadow-2xl border-2">
            <CardContent className="p-6 space-y-4 text-center">
              <div className="mx-auto h-12 w-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <Trash2 className="h-6 w-6 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="font-semibold">Delete this reminder?</p>
                <p className="text-sm text-muted-foreground mt-1">This action cannot be undone.</p>
              </div>
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setDeletingId(null)}>
                  Cancel
                </Button>
                <Button variant="destructive" className="flex-1" onClick={() => handleDelete(deletingId)}>
                  Delete
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
