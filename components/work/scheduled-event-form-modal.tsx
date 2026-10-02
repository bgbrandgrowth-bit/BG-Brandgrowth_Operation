"use client"

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Loader2, Users, Building2, Globe } from "lucide-react"
import { scheduledEventsApi, ScheduledEventPayload } from "@/lib/admin-api"

interface Department {
  id: number
  name: string
}

interface UserOption {
  id: number
  name: string
  department?: string
}

export interface ScheduledEventItem {
  id: number
  title: string
  description?: string
  type: string
  event_date: string
  start_time: string
  end_time?: string
  location?: string
  target_type: "all" | "department" | "user"
  department_id?: number | null
  department?: { id: number; name: string } | null
  target_user_id?: number | null
  target_user?: { id: number; name: string } | null
  creator?: { id: number; name: string } | null
  is_active: boolean
  created_at: string
  recurrence_type?: 'none' | 'daily' | 'weekdays' | 'weekly'
  recurrence_days?: number[]
  rsvp_accepted?: number
  rsvp_declined?: number
  rsvp_pending?: number
}

interface Props {
  open: boolean
  onClose: () => void
  event?: ScheduledEventItem | null
  departments: Department[]
  users: UserOption[]
  onSuccess: () => void
}

const EVENT_TYPES = [
  { value: "meeting", label: "Meeting" },
  { value: "review", label: "Review" },
  { value: "planning", label: "Planning" },
  { value: "training", label: "Training" },
  { value: "announcement", label: "Announcement" },
  { value: "other", label: "Other" },
]

const DAYS = [
  { label: "Sun", value: 0 },
  { label: "Mon", value: 1 },
  { label: "Tue", value: 2 },
  { label: "Wed", value: 3 },
  { label: "Thu", value: 4 },
  { label: "Fri", value: 5 },
  { label: "Sat", value: 6 },
]

const REPEAT_OPTIONS = [
  { value: "none",     label: "None" },
  { value: "daily",    label: "Daily" },
  { value: "weekdays", label: "Weekdays" },
  { value: "weekly",   label: "Weekly" },
]

const defaultForm = (): ScheduledEventPayload => ({
  title: "",
  description: "",
  type: "meeting",
  event_date: new Date().toISOString().slice(0, 10),
  start_time: "09:00",
  end_time: "",
  location: "",
  target_type: "all",
  department_id: null,
  target_user_id: null,
  is_active: true,
  recurrence_type: "none",
  recurrence_days: [],
})

export function ScheduledEventFormModal({ open, onClose, event, departments, users, onSuccess }: Props) {
  const [form, setForm] = useState<ScheduledEventPayload>(defaultForm())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open) return
    setError("")
    if (event) {
      setForm({
        title:           event.title,
        description:     event.description ?? "",
        type:            (event.type as ScheduledEventPayload["type"]) ?? "meeting",
        event_date:      event.event_date,
        start_time:      (event.start_time ?? "09:00").slice(0, 5),
        end_time:        event.end_time ? event.end_time.slice(0, 5) : "",
        location:        event.location ?? "",
        target_type:     event.target_type,
        department_id:   event.department_id ?? null,
        target_user_id:  event.target_user_id ?? null,
        is_active:       event.is_active,
        recurrence_type: (event.recurrence_type as ScheduledEventPayload["recurrence_type"]) ?? "none",
        recurrence_days: event.recurrence_days ?? [],
      })
    } else {
      setForm(defaultForm())
    }
  }, [open, event])

  const set = <K extends keyof ScheduledEventPayload>(k: K, v: ScheduledEventPayload[K]) =>
    setForm((prev) => ({ ...prev, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSaving(true)
    try {
      // Guard: weekly with no days selected
      if (form.recurrence_type === "weekly" && (form.recurrence_days ?? []).length === 0) {
        setError("Please pick at least one day for Weekly repeat.")
        setSaving(false)
        return
      }
      const payload: ScheduledEventPayload = {
        ...form,
        department_id:   form.target_type === "department" ? form.department_id : null,
        target_user_id:  form.target_type === "user" ? form.target_user_id : null,
        end_time:        form.end_time || undefined,
        recurrence_days: form.recurrence_type === "weekly" ? (form.recurrence_days ?? []) : [],
      }
      const res = event
        ? await scheduledEventsApi.update(event.id, payload)
        : await scheduledEventsApi.create(payload)

      if (res?.success) {
        onSuccess()
        onClose()
      } else {
        setError(res?.message ?? "Failed to save event")
      }
    } catch {
      setError("Network error, please try again")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{event ? "Edit Scheduled Event" : "New Scheduled Event"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Title */}
          <div className="space-y-1.5">
            <Label htmlFor="se-title">Title <span className="text-destructive">*</span></Label>
            <Input id="se-title" value={form.title} onChange={(e) => set("title", e.target.value)} required />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="se-desc">Description</Label>
            <Textarea id="se-desc" rows={2} value={form.description ?? ""} onChange={(e) => set("description", e.target.value)} />
          </div>

          {/* Type + Date row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={form.type ?? "meeting"} onValueChange={(v) => set("type", v as ScheduledEventPayload["type"])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EVENT_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="se-date">Date <span className="text-destructive">*</span></Label>
              <Input id="se-date" type="date" value={form.event_date} onChange={(e) => set("event_date", e.target.value)} required />
            </div>
          </div>

          {/* Start/End time row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="se-start">Start Time <span className="text-destructive">*</span></Label>
              <Input id="se-start" type="time" value={form.start_time} onChange={(e) => set("start_time", e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="se-end">End Time</Label>
              <Input id="se-end" type="time" value={form.end_time ?? ""} onChange={(e) => set("end_time", e.target.value)} />
            </div>
          </div>

          {/* Location */}
          <div className="space-y-1.5">
            <Label htmlFor="se-loc">Location</Label>
            <Input id="se-loc" placeholder="Room, link…" value={form.location ?? ""} onChange={(e) => set("location", e.target.value)} />
          </div>

          {/* Target */}
          <div className="space-y-2 p-3 rounded-lg border bg-muted/40">
            <Label className="text-xs uppercase tracking-wide text-muted-foreground">Visible to</Label>
            <div className="flex gap-2">
              {(["all", "department", "user"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => set("target_type", t)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-sm rounded-md border font-medium transition-colors ${
                    form.target_type === t
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background hover:bg-accent"
                  }`}
                >
                  {t === "all" && <Globe className="h-3.5 w-3.5" />}
                  {t === "department" && <Building2 className="h-3.5 w-3.5" />}
                  {t === "user" && <Users className="h-3.5 w-3.5" />}
                  {t === "all" ? "Everyone" : t === "department" ? "Department" : "Specific User"}
                </button>
              ))}
            </div>

            {form.target_type === "department" && (
              <Select
                value={form.department_id ? String(form.department_id) : ""}
                onValueChange={(v) => set("department_id", Number(v))}
              >
                <SelectTrigger><SelectValue placeholder="Pick a department" /></SelectTrigger>
                <SelectContent>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {form.target_type === "user" && (
              <Select
                value={form.target_user_id ? String(form.target_user_id) : ""}
                onValueChange={(v) => set("target_user_id", Number(v))}
              >
                <SelectTrigger><SelectValue placeholder="Pick a user" /></SelectTrigger>
                <SelectContent>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>
                      {u.name}{u.department ? ` — ${u.department}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Repeat */}
          <div className="space-y-2 p-3 rounded-lg border bg-muted/40">
            <Label className="text-xs uppercase tracking-wide text-muted-foreground">Repeat</Label>
            <div className="flex gap-2">
              {REPEAT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => set("recurrence_type", opt.value as ScheduledEventPayload["recurrence_type"])}
                  className={`flex-1 py-1.5 text-sm rounded-md border font-medium transition-colors ${
                    form.recurrence_type === opt.value
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background hover:bg-accent"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {form.recurrence_type === "weekly" && (
              <div className="space-y-1.5 pt-1">
                <p className="text-xs text-muted-foreground">Pick which day(s) to repeat on:</p>
                <div className="flex gap-1.5 flex-wrap">
                  {DAYS.map((d) => {
                    const selected = (form.recurrence_days ?? []).includes(d.value)
                    return (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => {
                          const current = form.recurrence_days ?? []
                          set(
                            "recurrence_days",
                            selected
                              ? current.filter((x) => x !== d.value)
                              : [...current, d.value].sort()
                          )
                        }}
                        className={`px-2.5 py-1 text-xs rounded-md border font-medium transition-colors ${
                          selected
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background hover:bg-accent"
                        }`}
                      >
                        {d.label}
                      </button>
                    )
                  })}
                </div>
                {(form.recurrence_days ?? []).length === 0 && (
                  <p className="text-xs text-destructive">Please pick at least one day.</p>
                )}
              </div>
            )}
            {(form.recurrence_type === "daily" || form.recurrence_type === "weekdays" || form.recurrence_type === "weekly") && (
              <p className="text-xs text-muted-foreground">
                {form.recurrence_type === "daily" && "Repeats every day."}
                {form.recurrence_type === "weekdays" && "Repeats Mon – Fri."}
                {form.recurrence_type === "weekly" && (form.recurrence_days ?? []).length > 0 &&
                  `Repeats every ${(form.recurrence_days ?? []).map(d => DAYS.find(x => x.value === d)?.label).join(", ")}.`}
              </p>
            )}
          </div>

          {/* Active toggle */}
          <div className="flex items-center justify-between">
            <Label htmlFor="se-active" className="cursor-pointer">Active (show on My Day)</Label>
            <Switch id="se-active" checked={form.is_active} onCheckedChange={(v) => set("is_active", v)} />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {event ? "Save Changes" : "Create Event"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
