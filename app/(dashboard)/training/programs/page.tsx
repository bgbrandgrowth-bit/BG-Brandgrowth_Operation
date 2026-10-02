"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  GraduationCap, Users, TrendingUp, BookOpen, Award, Plus, Search,
  Pencil, Trash2, Loader2, RefreshCw, AlertCircle, Star, CalendarDays,
  MapPin, Tag, BarChart3, ChevronLeft, ChevronRight, DollarSign,
  CheckCircle2, Circle, PlayCircle, BookMarked, ChevronUp, ChevronDown,
  Eye, EyeOff, GripVertical, UserCheck,
} from "lucide-react"
import { formatCurrency, formatDate, cn } from "@/lib/utils"
import {
  trainingProgramsApi, trainingLessonsApi, trainingEnrollmentApi,
  TrainingProgram, TrainingLesson, MyProgressResponse,
  ProgramListResponse, TrainingInstructor,
} from "@/lib/training-api"
import { useAuth } from "@/contexts/auth-context"

// â”€â”€ Constants â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const TYPE_LABELS: Record<string, string> = {
  course: "Course", workshop: "Workshop", bootcamp: "Bootcamp",
  masterclass: "Masterclass", clinic: "Clinic",
}
const MODE_LABELS: Record<string, string> = {
  live: "Live", hybrid: "Hybrid", recorded: "Recorded", onsite: "On-site",
}
const LEVEL_LABELS: Record<string, string> = {
  beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced",
}
const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  draft:     { label: "Draft",     className: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300" },
  upcoming:  { label: "Upcoming",  className: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" },
  active:    { label: "Active",    className: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300" },
  completed: { label: "Completed", className: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300" },
  cancelled: { label: "Cancelled", className: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300" },
}

const EMPTY_FORM = {
  title: "", type: "" as string, delivery_mode: "" as string, level: "" as string,
  status: "draft" as string, summary: "", objectives: "", audience: "",
  instructor_id: "" as string, capacity: "" as string, enrolled_count: "" as string,
  modules_count: "" as string, sessions_count: "" as string, completion_rate: "" as string,
  rating: "" as string, price: "" as string, currency: "USD", location: "",
  start_date: "", end_date: "", next_session_at: "",
}

// â”€â”€ Sub-components â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function StatusBadge({ status }: { status: string | null }) {
  const cfg = STATUS_CONFIG[status ?? ""] ?? { label: status ?? "â€”", className: "bg-gray-100 text-gray-600" }
  return <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium", cfg.className)}>{cfg.label}</span>
}

function StarRating({ rating }: { rating: number | null }) {
  if (!rating) return <span className="text-muted-foreground text-sm">â€”</span>
  return (
    <span className="flex items-center gap-1 text-sm font-medium">
      <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
      {Number(rating).toFixed(1)}
    </span>
  )
}
// ── Lessons Manage Dialog ──────────────────────────────────────────────────────

const EMPTY_LESSON_FORM = { title: "", content: "", video_url: "", resource_url: "", duration_minutes: "" as string, is_published: false }

function LessonsManageDialog({ open, onOpenChange, program, onSuccess }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  program: TrainingProgram | null
  onSuccess: () => void
}) {
  const [lessons, setLessons] = useState<TrainingLesson[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({ ...EMPTY_LESSON_FORM })
  const [editId, setEditId] = useState<number | null>(null)
  const [editForm, setEditForm] = useState({ ...EMPTY_LESSON_FORM })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<number | null>(null)

  const setF = (k: keyof typeof form, v: string | boolean) => setForm(f => ({ ...f, [k]: v }))
  const setEF = (k: keyof typeof editForm, v: string | boolean) => setEditForm(f => ({ ...f, [k]: v }))

  const loadLessons = useCallback(async () => {
    if (!program) return
    setLoading(true); setError(null)
    try { setLessons(await trainingLessonsApi.list(program.id)) }
    catch { setError("Failed to load lessons.") }
    finally { setLoading(false) }
  }, [program])

  useEffect(() => { if (open) { loadLessons(); setForm({ ...EMPTY_LESSON_FORM }); setEditId(null) } }, [open, loadLessons])

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!program || !form.title.trim()) return
    setSaving(true)
    try {
      await trainingLessonsApi.create(program.id, {
        title: form.title,
        ...(form.content && { content: form.content }),
        ...(form.video_url && { video_url: form.video_url }),
        ...(form.resource_url && { resource_url: form.resource_url }),
        ...(form.duration_minutes !== "" && { duration_minutes: Number(form.duration_minutes) }),
        is_published: form.is_published,
      })
      setForm({ ...EMPTY_LESSON_FORM })
      await loadLessons()
      onSuccess()
    } catch { setError("Failed to add lesson.") }
    finally { setSaving(false) }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!program || editId === null) return
    setSaving(true)
    try {
      await trainingLessonsApi.update(program.id, editId, {
        title: editForm.title,
        content: editForm.content || null,
        video_url: editForm.video_url || null,
        resource_url: editForm.resource_url || null,
        duration_minutes: editForm.duration_minutes !== "" ? Number(editForm.duration_minutes) : 0,
        is_published: editForm.is_published,
      })
      setEditId(null)
      await loadLessons()
    } catch { setError("Failed to update lesson.") }
    finally { setSaving(false) }
  }

  async function handleDelete(lessonId: number) {
    if (!program) return
    setDeleting(lessonId)
    try { await trainingLessonsApi.remove(program.id, lessonId); await loadLessons(); onSuccess() }
    catch { setError("Failed to delete lesson.") }
    finally { setDeleting(null) }
  }

  async function handleTogglePublish(lesson: TrainingLesson) {
    if (!program) return
    try {
      await trainingLessonsApi.update(program.id, lesson.id, { is_published: !lesson.is_published })
      await loadLessons()
    } catch { setError("Failed to update lesson.") }
  }

  async function handleMove(idx: number, dir: -1 | 1) {
    if (!program) return
    const newList = [...lessons]
    const target = idx + dir
    if (target < 0 || target >= newList.length) return
    ;[newList[idx], newList[target]] = [newList[target], newList[idx]]
    setLessons(newList)
    try { await trainingLessonsApi.reorder(program.id, newList.map(l => l.id)) }
    catch { await loadLessons() }
  }

  function openEditLesson(lesson: TrainingLesson) {
    setEditId(lesson.id)
    setEditForm({
      title: lesson.title,
      content: lesson.content ?? "",
      video_url: lesson.video_url ?? "",
      resource_url: lesson.resource_url ?? "",
      duration_minutes: lesson.duration_minutes ? String(lesson.duration_minutes) : "",
      is_published: lesson.is_published,
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookMarked className="h-5 w-5 text-primary" />
            Lessons &mdash; {program?.title}
          </DialogTitle>
          <DialogDescription>Add, edit, and reorder lessons for this program.</DialogDescription>
        </DialogHeader>

        {error && (
          <div className="flex items-center gap-2 text-destructive bg-destructive/10 px-3 py-2 rounded-md text-sm">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />{error}
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {loading ? (
            <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : lessons.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No lessons yet. Add the first one below.</p>
          ) : (
            lessons.map((lesson, idx) => (
              <div key={lesson.id} className="border rounded-lg p-3 bg-muted/20">
                {editId === lesson.id ? (
                  <form onSubmit={handleEdit} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="col-span-2 space-y-1">
                        <Label>Title</Label>
                        <Input value={editForm.title} onChange={e => setEF("title", e.target.value)} required placeholder="Lesson title" />
                      </div>
                      <div className="space-y-1">
                        <Label>Video URL</Label>
                        <Input value={editForm.video_url} onChange={e => setEF("video_url", e.target.value)} placeholder="https://..." type="url" />
                      </div>
                      <div className="space-y-1">
                        <Label>Resource URL</Label>
                        <Input value={editForm.resource_url} onChange={e => setEF("resource_url", e.target.value)} placeholder="https://..." type="url" />
                      </div>
                      <div className="space-y-1">
                        <Label>Duration (min)</Label>
                        <Input value={editForm.duration_minutes} onChange={e => setEF("duration_minutes", e.target.value)} type="number" min="0" placeholder="0" />
                      </div>
                      <div className="space-y-1">
                        <Label>Status</Label>
                        <button type="button" onClick={() => setEF("is_published", !editForm.is_published)}
                          className={cn("w-full h-9 rounded-md border text-sm font-medium flex items-center gap-2 px-3 transition-colors",
                            editForm.is_published ? "bg-green-50 border-green-300 text-green-700 dark:bg-green-950/30 dark:text-green-400" : "bg-muted text-muted-foreground")}>
                          {editForm.is_published ? <><Eye className="h-4 w-4" />Published</> : <><EyeOff className="h-4 w-4" />Draft</>}
                        </button>
                      </div>
                      <div className="col-span-2 space-y-1">
                        <Label>Content / Notes</Label>
                        <Textarea value={editForm.content} onChange={e => setEF("content", e.target.value)} rows={2} placeholder="Lesson notes or description..." />
                      </div>
                    </div>
                    <div className="flex gap-2 justify-end">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setEditId(null)} disabled={saving}>Cancel</Button>
                      <Button type="submit" size="sm" disabled={saving || !editForm.title.trim()}>
                        {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Save
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="flex flex-col gap-0.5">
                      <button type="button" onClick={() => handleMove(idx, -1)} disabled={idx === 0} className="p-0.5 rounded hover:bg-muted disabled:opacity-30">
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => handleMove(idx, 1)} disabled={idx === lessons.length - 1} className="p-0.5 rounded hover:bg-muted disabled:opacity-30">
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium truncate">{lesson.title}</span>
                        <span className={cn("text-xs px-1.5 py-0.5 rounded-full",
                          lesson.is_published ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-gray-100 text-gray-500 dark:bg-gray-800")}>
                          {lesson.is_published ? "Published" : "Draft"}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {lesson.duration_minutes > 0 ? `${lesson.duration_minutes} min` : "No duration"}
                        {lesson.video_url ? " · Video" : ""}
                        {lesson.resource_url ? " · Resource" : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" title={lesson.is_published ? "Set as Draft" : "Publish"}
                        onClick={() => handleTogglePublish(lesson)}
                        className="p-1.5 rounded hover:bg-muted text-muted-foreground">
                        {lesson.is_published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                      <button type="button" title="Edit" onClick={() => openEditLesson(lesson)}
                        className="p-1.5 rounded hover:bg-muted text-muted-foreground">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" title="Delete"
                        onClick={() => handleDelete(lesson.id)} disabled={deleting === lesson.id}
                        className="p-1.5 rounded hover:bg-destructive/10 text-destructive">
                        {deleting === lesson.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Add lesson form */}
        <div className="border-t pt-4 mt-2">
          <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wide">Add New Lesson</p>
          <form onSubmit={handleAdd} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1">
                <Input value={form.title} onChange={e => setF("title", e.target.value)} placeholder="Lesson title *" required />
              </div>
              <Input value={form.video_url} onChange={e => setF("video_url", e.target.value)} placeholder="Video URL" type="url" />
              <Input value={form.resource_url} onChange={e => setF("resource_url", e.target.value)} placeholder="Resource URL" type="url" />
              <Input value={form.duration_minutes} onChange={e => setF("duration_minutes", e.target.value)} type="number" min="0" placeholder="Duration (min)" />
              <button type="button" onClick={() => setF("is_published", !form.is_published)}
                className={cn("h-9 rounded-md border text-sm font-medium flex items-center gap-2 px-3 transition-colors",
                  form.is_published ? "bg-green-50 border-green-300 text-green-700 dark:bg-green-950/30 dark:text-green-400" : "bg-muted text-muted-foreground")}>
                {form.is_published ? <><Eye className="h-4 w-4" />Published</> : <><EyeOff className="h-4 w-4" />Draft</>}
              </button>
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={saving || !form.title.trim()}>
                {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-1.5 h-3.5 w-3.5" />}
                Add Lesson
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Learn Dialog (staff enrollment + progress) ─────────────────────────────────

function LearnDialog({ open, onOpenChange, program }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  program: TrainingProgram | null
}) {
  const [progress, setProgress] = useState<MyProgressResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [enrolling, setEnrolling] = useState(false)
  const [unenrolling, setUnenrolling] = useState(false)
  const [toggling, setToggling] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!program) return
    setLoading(true); setError(null)
    try { setProgress(await trainingEnrollmentApi.myProgress(program.id)) }
    catch { setError("Failed to load progress.") }
    finally { setLoading(false) }
  }, [program])

  useEffect(() => { if (open) load() }, [open, load])

  async function handleEnroll() {
    if (!program) return
    setEnrolling(true); setError(null)
    try { await trainingEnrollmentApi.enroll(program.id); await load() }
    catch (err: unknown) { setError((err as { message?: string })?.message ?? "Failed to enroll.") }
    finally { setEnrolling(false) }
  }

  async function handleUnenroll() {
    if (!program) return
    setUnenrolling(true); setError(null)
    try { await trainingEnrollmentApi.unenroll(program.id); await load() }
    catch { setError("Failed to unenroll.") }
    finally { setUnenrolling(false) }
  }

  async function handleToggleLesson(lesson: { id: number; completed: boolean }) {
    if (!program || !progress?.enrollment) return
    setToggling(lesson.id)
    try {
      if (lesson.completed) {
        await trainingEnrollmentApi.uncompleteLesson(program.id, lesson.id)
      } else {
        await trainingEnrollmentApi.completeLesson(program.id, lesson.id)
      }
      await load()
    } catch { setError("Failed to update lesson.") }
    finally { setToggling(null) }
  }

  const enrollment = progress?.enrollment
  const lessons = progress?.lessons ?? []
  const STATUS_LABEL: Record<string, string> = {
    enrolled: "Enrolled", in_progress: "In Progress", completed: "Completed", dropped: "Dropped",
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PlayCircle className="h-5 w-5 text-primary" />
            {program?.title}
          </DialogTitle>
          <DialogDescription>Track your learning progress and mark lessons complete.</DialogDescription>
        </DialogHeader>

        {error && (
          <div className="flex items-center gap-2 text-destructive bg-destructive/10 px-3 py-2 rounded-md text-sm">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />{error}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : !enrollment ? (
          <div className="flex flex-col items-center gap-4 py-8">
            <GraduationCap className="h-12 w-12 text-muted-foreground opacity-40" />
            <div className="text-center">
              <p className="font-medium">You are not enrolled in this program.</p>
              <p className="text-sm text-muted-foreground mt-1">Enroll to start learning and track your progress.</p>
            </div>
            <Button onClick={handleEnroll} disabled={enrolling}>
              {enrolling ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserCheck className="mr-2 h-4 w-4" />}
              Enroll Now
            </Button>
          </div>
        ) : (
          <>
            {/* Enrollment summary */}
            <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">{STATUS_LABEL[enrollment.status] ?? enrollment.status}</p>
                  <p className="text-xs text-muted-foreground">
                    Enrolled {new Date(enrollment.enrolled_at).toLocaleDateString()}
                    {enrollment.completed_at ? ` · Completed ${new Date(enrollment.completed_at).toLocaleDateString()}` : ""}
                  </p>
                </div>
                <span className="text-2xl font-bold text-primary">{enrollment.progress_pct}%</span>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-all",
                    enrollment.progress_pct >= 100 ? "bg-green-500" :
                    enrollment.progress_pct >= 50 ? "bg-primary" : "bg-amber-500")}
                  style={{ width: `${enrollment.progress_pct}%` }}
                />
              </div>
            </div>

            {/* Lessons */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {lessons.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No published lessons yet.</p>
              ) : (
                lessons.map(lesson => (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => handleToggleLesson(lesson)}
                    disabled={toggling === lesson.id}
                    className={cn(
                      "w-full flex items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50",
                      lesson.completed && "bg-green-50/50 border-green-200 dark:bg-green-950/20 dark:border-green-800"
                    )}
                  >
                    <div className="mt-0.5 shrink-0">
                      {toggling === lesson.id ? (
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      ) : lesson.completed ? (
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                      ) : (
                        <Circle className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={cn("text-sm font-medium", lesson.completed && "line-through text-muted-foreground")}>
                        {lesson.title}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {lesson.duration_minutes > 0 ? `${lesson.duration_minutes} min` : ""}
                        {lesson.video_url ? (lesson.duration_minutes > 0 ? " · " : "") + "Video" : ""}
                        {lesson.resource_url ? " · Resource" : ""}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>

            {/* Unenroll */}
            <div className="border-t pt-3 flex justify-end">
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive" onClick={handleUnenroll} disabled={unenrolling}>
                {unenrolling && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Leave Program
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
// â”€â”€ Program Form Dialog â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface ProgramFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  program: TrainingProgram | null
  instructorOptions: TrainingInstructor[]
  onSuccess: () => void
}

function ProgramFormDialog({ open, onOpenChange, program, instructorOptions, onSuccess }: ProgramFormProps) {
  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      if (program) {
        setForm({
          title: program.title ?? "",
          type: program.type ?? "",
          delivery_mode: program.delivery_mode ?? "",
          level: program.level ?? "",
          status: program.status ?? "draft",
          summary: program.summary ?? "",
          objectives: program.objectives ?? "",
          audience: program.audience ?? "",
          instructor_id: program.instructor_id ? String(program.instructor_id) : "",
          capacity: program.capacity ? String(program.capacity) : "",
          enrolled_count: program.enrolled_count ? String(program.enrolled_count) : "",
          modules_count: program.modules_count ? String(program.modules_count) : "",
          sessions_count: program.sessions_count ? String(program.sessions_count) : "",
          completion_rate: program.completion_rate ? String(program.completion_rate) : "",
          rating: program.rating ? String(program.rating) : "",
          price: program.price ? String(program.price) : "",
          currency: program.currency ?? "USD",
          location: program.location ?? "",
          start_date: program.start_date ?? "",
          end_date: program.end_date ?? "",
          next_session_at: program.next_session_at ? program.next_session_at.slice(0, 16) : "",
        })
      } else {
        setForm({ ...EMPTY_FORM })
      }
      setError(null)
    }
  }, [open, program])

  const set = (key: keyof typeof form, val: string) => setForm(f => ({ ...f, [key]: val }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const payload: Record<string, unknown> = {
        title: form.title,
        ...(form.type && { type: form.type }),
        ...(form.delivery_mode && { delivery_mode: form.delivery_mode }),
        ...(form.level && { level: form.level }),
        status: form.status || "draft",
        ...(form.summary && { summary: form.summary }),
        ...(form.objectives && { objectives: form.objectives }),
        ...(form.audience && { audience: form.audience }),
        ...(form.instructor_id && { instructor_id: Number(form.instructor_id) }),
        ...(form.capacity !== "" && { capacity: Number(form.capacity) }),
        ...(form.enrolled_count !== "" && { enrolled_count: Number(form.enrolled_count) }),
        ...(form.modules_count !== "" && { modules_count: Number(form.modules_count) }),
        ...(form.sessions_count !== "" && { sessions_count: Number(form.sessions_count) }),
        ...(form.completion_rate !== "" && { completion_rate: Number(form.completion_rate) }),
        ...(form.rating !== "" && { rating: Number(form.rating) }),
        ...(form.price !== "" && { price: Number(form.price) }),
        currency: form.currency || "USD",
        ...(form.location && { location: form.location }),
        ...(form.start_date && { start_date: form.start_date }),
        ...(form.end_date && { end_date: form.end_date }),
        ...(form.next_session_at && { next_session_at: form.next_session_at }),
      }
      if (program) {
        await trainingProgramsApi.update(program.id, payload as Partial<TrainingProgram>)
      } else {
        await trainingProgramsApi.create(payload as Partial<TrainingProgram>)
      }
      onSuccess()
      onOpenChange(false)
    } catch (err: unknown) {
      const e = err as { message?: string }
      setError(e?.message ?? "Failed to save program.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{program ? "Edit Program" : "Create Training Program"}</DialogTitle>
          <DialogDescription>
            {program ? "Update the program details below." : "Fill in the details for the new training program."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5 mt-2">
          {error && (
            <div className="flex items-center gap-2 text-destructive bg-destructive/10 px-3 py-2 rounded-md text-sm">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              {error}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="pg_title">Title <span className="text-destructive">*</span></Label>
            <Input id="pg_title" value={form.title} onChange={e => set("title", e.target.value)} placeholder="e.g. Digital Marketing Masterclass" required />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={form.type} onValueChange={v => set("type", v)}>
                <SelectTrigger><SelectValue placeholder="Type" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(TYPE_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Delivery Mode</Label>
              <Select value={form.delivery_mode} onValueChange={v => set("delivery_mode", v)}>
                <SelectTrigger><SelectValue placeholder="Mode" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(MODE_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Level</Label>
              <Select value={form.level} onValueChange={v => set("level", v)}>
                <SelectTrigger><SelectValue placeholder="Level" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(LEVEL_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={v => set("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pg_location">Location</Label>
              <Input id="pg_location" value={form.location} onChange={e => set("location", e.target.value)} placeholder="e.g. Online, Office, etc." />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Instructor (Optional)</Label>
            <Select value={form.instructor_id || "__none__"} onValueChange={v => set("instructor_id", v === "__none__" ? "" : v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select instructor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No instructor</SelectItem>
                {instructorOptions.map((row) => (
                  <SelectItem key={row.id} value={String(row.id)}>
                    {row.name}{row.position ? ` - ${row.position}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="pg_summary">Summary</Label>
            <Textarea id="pg_summary" value={form.summary} onChange={e => set("summary", e.target.value)} rows={3} placeholder="Brief overview of the program..." />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="pg_start">Start Date</Label>
              <Input id="pg_start" type="date" value={form.start_date} onChange={e => set("start_date", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pg_end">End Date</Label>
              <Input id="pg_end" type="date" value={form.end_date} onChange={e => set("end_date", e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="pg_capacity">Capacity</Label>
              <Input id="pg_capacity" type="number" min="0" value={form.capacity} onChange={e => set("capacity", e.target.value)} placeholder="30" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pg_enrolled">Enrolled</Label>
              <Input id="pg_enrolled" type="number" min="0" value={form.enrolled_count} onChange={e => set("enrolled_count", e.target.value)} placeholder="0" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pg_price">Price</Label>
              <Input id="pg_price" type="number" min="0" step="0.01" value={form.price} onChange={e => set("price", e.target.value)} placeholder="0.00" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pg_currency">Currency</Label>
              <Input id="pg_currency" value={form.currency} onChange={e => set("currency", e.target.value)} placeholder="USD" maxLength={10} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="pg_modules">Modules</Label>
              <Input id="pg_modules" type="number" min="0" value={form.modules_count} onChange={e => set("modules_count", e.target.value)} placeholder="0" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pg_sessions">Sessions</Label>
              <Input id="pg_sessions" type="number" min="0" value={form.sessions_count} onChange={e => set("sessions_count", e.target.value)} placeholder="0" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pg_completion">Completion %</Label>
              <Input id="pg_completion" type="number" min="0" max="100" value={form.completion_rate} onChange={e => set("completion_rate", e.target.value)} placeholder="0" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading || !form.title.trim()}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {program ? "Save Changes" : "Create Program"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// â”€â”€ Main Page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export default function TrainingProgramsPage() {
  const [data, setData] = useState<ProgramListResponse | null>(null)
  const [instructorOptions, setInstructorOptions] = useState<TrainingInstructor[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // filters
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")
  const [type, setType] = useState("all")
  const [deliveryMode, setDeliveryMode] = useState("all")
  const [level, setLevel] = useState("all")
  const [page, setPage] = useState(1)

  const { hasPermission, hasRole } = useAuth()
  const canManage = hasPermission('training.manage') || hasRole('admin') || hasRole('super_admin')

  // dialogs
  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<TrainingProgram | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<TrainingProgram | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [lessonsTarget, setLessonsTarget] = useState<TrainingProgram | null>(null)
  const [learnTarget, setLearnTarget] = useState<TrainingProgram | null>(null)
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null)

  const showToast = (msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3500)
  }

  const load = useCallback(async (p = page) => {
    setLoading(true)
    setError(null)
    try {
      const res = await trainingProgramsApi.list({ search, status, type, delivery_mode: deliveryMode, level, page: p, per_page: 10 })
      setData(res)
    } catch {
      setError("Failed to load training programs. Please try again.")
    } finally {
      setLoading(false)
    }
  }, [search, status, type, deliveryMode, level, page])

  useEffect(() => { load() }, [load])
  useEffect(() => { setPage(1) }, [search, status, type, deliveryMode, level])

  useEffect(() => {
    let mounted = true
    trainingProgramsApi.instructors()
      .then((rows) => {
        if (mounted) setInstructorOptions(rows)
      })
      .catch(() => {
        if (mounted) setInstructorOptions([])
      })
    return () => { mounted = false }
  }, [])

  function openCreate() { setEditTarget(null); setFormOpen(true) }
  function openEdit(p: TrainingProgram) { setEditTarget(p); setFormOpen(true) }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleteLoading(true)
    try {
      await trainingProgramsApi.remove(deleteTarget.id)
      setDeleteTarget(null)
      showToast("Program archived successfully.")
      load()
    } catch {
      showToast("Failed to archive program.", "err")
    } finally {
      setDeleteLoading(false)
    }
  }

  const stats = data?.stats
  const programs = data?.programs ?? []
  const meta = data?.meta
  const instructors = data?.instructors ?? []
  const upcomingSessions = data?.upcoming_sessions ?? []

  const avgRating = useMemo(() => {
    const rated = programs.filter(p => p.rating)
    if (!rated.length) return null
    return (rated.reduce((s, p) => s + (p.rating ?? 0), 0) / rated.length).toFixed(1)
  }, [programs])

  return (
    <main className="main-content min-h-screen bg-background">
      {/* Toast */}
      {toast && (
        <div className={cn(
          "fixed top-5 right-5 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium transition-all",
          toast.type === "ok" ? "bg-green-600 text-white" : "bg-destructive text-destructive-foreground"
        )}>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <header className="border-b bg-card px-6 py-4 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <GraduationCap className="h-6 w-6 text-primary" />
              Training Programs
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">Manage courses, workshops, bootcamps, and more</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => load()} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              New Program
            </Button>
          </div>
        </div>
      </header>

      <div className="p-6 space-y-6">
        {/* Stats Cards */}
        <div className="grid gap-4 grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
          {[
            { icon: GraduationCap, label: "Total Programs", value: stats?.total_programs ?? "â€”", color: "text-blue-600" },
            { icon: BookOpen,      label: "Active",          value: stats?.active_programs ?? "â€”", color: "text-green-600" },
            { icon: CalendarDays,  label: "Upcoming",        value: stats?.upcoming_programs ?? "â€”", color: "text-sky-600" },
            { icon: Users,         label: "Total Students",  value: stats?.total_students ?? "â€”", color: "text-indigo-600" },
            { icon: DollarSign,    label: "Est. Revenue",    value: stats ? formatCurrency(stats.total_revenue) : "â€”", color: "text-emerald-600" },
            { icon: TrendingUp,    label: "Avg Completion",  value: stats ? `${stats.avg_completion}%` : "â€”", color: "text-violet-600" },
            { icon: BarChart3,     label: "Capacity Used",   value: stats ? `${stats.capacity_utilization}%` : "â€”", color: "text-amber-600" },
          ].map(({ icon: Icon, label, value, color }) => (
            <Card key={label} className="col-span-1">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <Icon className={cn("h-4 w-4", color)} />
                </div>
                <p className="text-xl font-bold">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-52">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search programs..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              {Object.entries(STATUS_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={type} onValueChange={setType}>
            <SelectTrigger className="w-36"><SelectValue placeholder="Type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {Object.entries(TYPE_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={deliveryMode} onValueChange={setDeliveryMode}>
            <SelectTrigger className="w-36"><SelectValue placeholder="Mode" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Modes</SelectItem>
              {Object.entries(MODE_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger className="w-36"><SelectValue placeholder="Level" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Levels</SelectItem>
              {Object.entries(LEVEL_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Programs List */}
          <div className="lg:col-span-2 space-y-4">
            {loading && (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
                <Loader2 className="h-8 w-8 animate-spin" />
                <span className="text-sm">Loading programs...</span>
              </div>
            )}
            {!loading && error && (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <AlertCircle className="h-8 w-8 text-destructive" />
                <p className="text-sm text-muted-foreground">{error}</p>
                <Button variant="outline" size="sm" onClick={() => load()}>Retry</Button>
              </div>
            )}
            {!loading && !error && programs.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
                <GraduationCap className="h-10 w-10 opacity-30" />
                <p className="text-sm">No programs found.</p>
                <Button size="sm" onClick={openCreate}><Plus className="mr-2 h-4 w-4" />Add Your First Program</Button>
              </div>
            )}
            {!loading && !error && programs.map((program) => (
              <Card key={program.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  <div className="flex items-start gap-4">
                    <div className="flex-1 min-w-0">
                      {/* Title row */}
                      <div className="flex items-center flex-wrap gap-2 mb-1">
                        <h3 className="font-semibold text-base leading-tight">{program.title}</h3>
                        <StatusBadge status={program.status} />
                        {program.type && (
                          <span className="text-xs bg-secondary px-2 py-0.5 rounded-full text-secondary-foreground">
                            {TYPE_LABELS[program.type] ?? program.type}
                          </span>
                        )}
                        {program.level && (
                          <span className="text-xs border px-2 py-0.5 rounded-full text-muted-foreground">
                            {LEVEL_LABELS[program.level] ?? program.level}
                          </span>
                        )}
                      </div>

                      {/* Instructor & mode */}
                      <p className="text-sm text-muted-foreground mb-3">
                        {program.instructor?.name ? `Instructor: ${program.instructor.name}` : "No instructor assigned"}
                        {program.delivery_mode ? ` Â· ${MODE_LABELS[program.delivery_mode] ?? program.delivery_mode}` : ""}
                        {program.location ? ` Â· ${program.location}` : ""}
                      </p>

                      {/* Stats grid */}
                      <div className="grid grid-cols-5 gap-3 text-sm mb-4">
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Enrolled</p>
                          <p className="font-semibold flex items-center gap-1">
                            <Users className="h-3.5 w-3.5 text-muted-foreground" />
                            {program.enrolled_count}/{program.capacity || "âˆž"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Modules</p>
                          <p className="font-semibold flex items-center gap-1">
                            <BookOpen className="h-3.5 w-3.5 text-muted-foreground" />
                            {program.modules_count}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Completion</p>
                          <p className="font-semibold">{program.completion_rate}%</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Rating</p>
                          <StarRating rating={program.rating} />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Price</p>
                          <p className="font-semibold text-primary">{formatCurrency(program.price)}</p>
                        </div>
                      </div>

                      {/* Enrollment bar */}
                      {program.capacity > 0 && (
                        <div className="mb-3">
                          <div className="flex justify-between text-xs text-muted-foreground mb-1">
                            <span>Occupancy</span>
                            <span>{program.occupancy_rate}%</span>
                          </div>
                          <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all",
                                program.occupancy_rate >= 90 ? "bg-red-500" :
                                program.occupancy_rate >= 70 ? "bg-amber-500" : "bg-primary"
                              )}
                              style={{ width: `${Math.min(program.occupancy_rate, 100)}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Footer row */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          {program.start_date && (
                            <span className="flex items-center gap-1">
                              <CalendarDays className="h-3 w-3" />
                              {formatDate(program.start_date)}
                              {program.end_date ? ` â†’ ${formatDate(program.end_date)}` : ""}
                            </span>
                          )}
                          {program.tags?.length > 0 && (
                            <span className="flex items-center gap-1">
                              <Tag className="h-3 w-3" />
                              {program.tags.slice(0, 3).join(", ")}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {canManage && (
                            <Button variant="outline" size="sm" className="h-8 px-2 gap-1 text-xs" onClick={() => setLessonsTarget(program)}>
                              <BookMarked className="h-3.5 w-3.5" />
                              Lessons
                            </Button>
                          )}
                          <Button variant="outline" size="sm" className="h-8 px-2 gap-1 text-xs text-primary border-primary/40 hover:bg-primary/5" onClick={() => setLearnTarget(program)}>
                            <PlayCircle className="h-3.5 w-3.5" />
                            Learn
                          </Button>
                          {canManage && (
                            <>
                              <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => openEdit(program)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="sm" className="h-8 px-2 text-destructive hover:text-destructive" onClick={() => setDeleteTarget(program)}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}

            {/* Pagination */}
            {meta && meta.last_page > 1 && (
              <div className="flex items-center justify-between mt-4 text-sm text-muted-foreground">
                <span>Page {meta.current_page} of {meta.last_page} Â· {meta.total} total</span>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="sm" disabled={meta.current_page <= 1} onClick={() => { setPage(p => p - 1) }}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="sm" disabled={meta.current_page >= meta.last_page} onClick={() => { setPage(p => p + 1) }}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Right sidebar */}
          <div className="space-y-5">
            {/* Upcoming Sessions */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">Upcoming Sessions</CardTitle>
              </CardHeader>
              <CardContent>
                {upcomingSessions.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No upcoming sessions.</p>
                ) : (
                  <div className="space-y-3">
                    {upcomingSessions.map(s => (
                      <div key={s.id} className="p-3 rounded-lg border bg-muted/30">
                        <p className="text-xs text-muted-foreground mb-1">
                          {new Date(s.next_session_at).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </p>
                        <p className="text-sm font-medium leading-tight">{s.title}</p>
                        <div className="flex items-center justify-between mt-1">
                          <p className="text-xs text-muted-foreground">{s.instructor_name ?? "â€”"}</p>
                          <Badge variant="outline" className="text-xs">{s.enrolled_count} students</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Top Instructors */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">Top Instructors</CardTitle>
              </CardHeader>
              <CardContent>
                {instructors.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No instructor data.</p>
                ) : (
                  <div className="space-y-3">
                    {instructors.map(inst => (
                      <div key={inst.id} className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">{inst.name}</p>
                          <p className="text-xs text-muted-foreground">{inst.position ?? "Instructor"}</p>
                        </div>
                        <div className="text-right text-xs shrink-0">
                          <p className="font-semibold">{inst.programs} prog.</p>
                          <p className="text-muted-foreground">{inst.students} students</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Performance summary */}
            {stats && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold">Performance Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {[
                    { label: "Active Programs", value: stats.active_programs },
                    { label: "Total Students", value: stats.total_students.toLocaleString() },
                    { label: "Avg Completion", value: `${stats.avg_completion}%` },
                    { label: "Avg Rating", value: avgRating ? `${avgRating}/5.0` : "â€”" },
                    { label: "Capacity Utilization", value: `${stats.capacity_utilization}%` },
                    { label: "Est. Revenue", value: formatCurrency(stats.total_revenue) },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex items-center justify-between">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-semibold">{value}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* Form Dialog */}
      <ProgramFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        program={editTarget}
        instructorOptions={instructorOptions}
        onSuccess={() => { showToast(editTarget ? "Program updated." : "Program created."); load() }}
      />

      {/* Lessons Manage Dialog */}
      <LessonsManageDialog
        open={!!lessonsTarget}
        onOpenChange={open => !open && setLessonsTarget(null)}
        program={lessonsTarget}
        onSuccess={() => { showToast("Lessons updated."); load() }}
      />

      {/* Learn Dialog */}
      <LearnDialog
        open={!!learnTarget}
        onOpenChange={open => !open && setLearnTarget(null)}
        program={learnTarget}
      />

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Program?</AlertDialogTitle>
            <AlertDialogDescription>
              This will archive <strong>{deleteTarget?.title}</strong>. It can be restored later if needed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleteLoading} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleteLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}
