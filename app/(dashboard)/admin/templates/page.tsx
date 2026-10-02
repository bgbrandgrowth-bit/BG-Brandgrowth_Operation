"use client"

import { useEffect, useRef, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import {
  Plus, Search, Pencil, Trash2, RefreshCw, FileText,
  Building2, Globe, CheckCircle2, XCircle, ListTodo,
  CalendarDays, Clock, Users, MapPin, BarChart3,
  Repeat2
} from "lucide-react"
import { taskTemplatesApi, departmentsApi, scheduledEventsApi, usersApi } from "@/lib/admin-api"
import { getPageCache, setPageCache, PAGE_KEYS } from "@/lib/page-cache"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import type { ScheduledEventItem } from "@/components/work/scheduled-event-form-modal"
import { TaskTemplateFormModal } from "@/components/work/task-template-form-modal"
import { ScheduledEventFormModal } from "@/components/work/scheduled-event-form-modal"
import { DeleteConfirmDialog } from "@/components/admin/delete-confirm-dialog"
import { Switch } from "@/components/ui/switch"

interface Department { id: number; name: string }
interface UserOption  { id: number; name: string; department?: string }

interface RsvpUser {
  id: number
  name: string
  email: string
  response: 'accepted' | 'declined' | 'pending'
  responded_at?: string | null
}

interface RsvpSummary {
  accepted: number
  declined: number
  pending: number
  total: number
}

interface TemplateTask {
  title: string
  priority?: "high" | "medium" | "low"
  estimated_time?: number
  description?: string
}

interface Template {
  id: number
  name: string
  description?: string
  department_id?: number | null
  department?: { id: number; name: string } | null
  creator?: { id: number; name: string } | null
  tasks: TemplateTask[]
  task_count: number
  is_active: boolean
  created_at: string
}

const priorityColors: Record<string, string> = {
  high: "text-red-600",
  medium: "text-yellow-600",
  low: "text-green-600",
}

const eventTypeColors: Record<string, string> = {
  meeting:      "bg-blue-100 text-blue-700 border-blue-200",
  review:       "bg-purple-100 text-purple-700 border-purple-200",
  planning:     "bg-orange-100 text-orange-700 border-orange-200",
  training:     "bg-green-100 text-green-700 border-green-200",
  announcement: "bg-yellow-100 text-yellow-700 border-yellow-200",
  other:        "bg-gray-100 text-gray-700 border-gray-200",
}

const targetIcon: Record<string, React.ReactNode> = {
  all:        <Globe className="h-3 w-3" />,
  department: <Building2 className="h-3 w-3" />,
  user:       <Users className="h-3 w-3" />,
}

export default function TaskTemplatesPage() {
  const [tab, setTab] = useState<"templates" | "events">("templates")

  // ── Stale-while-revalidate: initialize from page cache ───────────────────
  const _initCache = getPageCache<{ templates: Template[]; events: ScheduledEventItem[]; departments: Department[]; users: UserOption[] }>(PAGE_KEYS.TEMPLATES)

  // ── Templates state
  const [templates, setTemplates] = useState<Template[]>(_initCache?.templates ?? [])
  const [expandedTplId, setExpandedTplId] = useState<number | null>(null)
  const [tplSearch, setTplSearch] = useState("")
  const [tplFormOpen, setTplFormOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null)
  const [deletingTemplate, setDeletingTemplate] = useState<Template | null>(null)
  const [tplDeleteOpen, setTplDeleteOpen] = useState(false)

  // ── Events state
  const [events, setEvents] = useState<ScheduledEventItem[]>(_initCache?.events ?? [])
  const [evtSearch, setEvtSearch] = useState("")
  const [evtFormOpen, setEvtFormOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<ScheduledEventItem | null>(null)
  const [deletingEvent, setDeletingEvent] = useState<ScheduledEventItem | null>(null)
  const [evtDeleteOpen, setEvtDeleteOpen] = useState(false)

  // ── Shared
  const [departments, setDepartments] = useState<Department[]>(_initCache?.departments ?? [])
  const [users, setUsers] = useState<UserOption[]>(_initCache?.users ?? [])
  const [loading, setLoading] = useState(!_initCache)
  const loadingRef = useRef(false)

  // ── RSVP modal
  const [rsvpOpen, setRsvpOpen] = useState(false)
  const [rsvpEvent, setRsvpEvent] = useState<ScheduledEventItem | null>(null)
  const [rsvpList, setRsvpList] = useState<RsvpUser[]>([])
  const [rsvpSummary, setRsvpSummary] = useState<RsvpSummary | null>(null)
  const [rsvpLoading, setRsvpLoading] = useState(false)

  useEffect(() => { loadAll(!!_initCache) }, [])

  const loadAll = async (background = false) => {
    if (loadingRef.current) return
    loadingRef.current = true
    if (!background) setLoading(true)
    try {
      const [tplRes, deptRes, evtRes, userRes] = await Promise.allSettled([
        taskTemplatesApi.getAll(),
        departmentsApi.getAll(),
        scheduledEventsApi.getAll(),
        usersApi.getAll({ per_page: 200 }),
      ])

      const nextTpl = tplRes.status === "fulfilled" && tplRes.value?.success
        ? (tplRes.value.data ?? [])
        : templates

      const nextEvt = evtRes.status === "fulfilled" && evtRes.value?.success
        ? (evtRes.value.data ?? [])
        : events

      const nextDept = deptRes.status === "fulfilled" && deptRes.value?.success
        ? (Array.isArray(deptRes.value.data) ? deptRes.value.data : (deptRes.value.data?.data ?? []))
        : departments

      const nextUsers = userRes.status === "fulfilled" && userRes.value?.success
        ? (Array.isArray(userRes.value.data) ? userRes.value.data : (userRes.value.data?.data ?? [])).map((u: any) => ({ id: u.id, name: u.name, department: u.department }))
        : users

      setTemplates(nextTpl)
      setEvents(nextEvt)
      setDepartments(nextDept)
      setUsers(nextUsers)
      setPageCache(PAGE_KEYS.TEMPLATES, { templates: nextTpl, events: nextEvt, departments: nextDept, users: nextUsers })
    } catch (e) {
      console.error("Failed to load:", e)
    } finally {
      if (!background) setLoading(false)
      loadingRef.current = false
    }
  }

  useAutoRefresh(loadAll, 30_000)

  const handleToggleTemplate = async (t: Template) => {
    try {
      await taskTemplatesApi.update(t.id, { is_active: !t.is_active })
      setTemplates(templates.map((x) => x.id === t.id ? { ...x, is_active: !x.is_active } : x))
    } catch (e) { console.error(e) }
  }
  const handleDeleteTemplate = async () => {
    if (!deletingTemplate) return
    await taskTemplatesApi.delete(deletingTemplate.id)
    await loadAll()
  }
  const handleToggleEvent = async (ev: ScheduledEventItem) => {
    try {
      await scheduledEventsApi.update(ev.id, { is_active: !ev.is_active })
      setEvents(events.map((x) => x.id === ev.id ? { ...x, is_active: !x.is_active } : x))
    } catch (e) { console.error(e) }
  }
  const handleDeleteEvent = async () => {
    if (!deletingEvent) return
    await scheduledEventsApi.delete(deletingEvent.id)
    await loadAll()
  }

  const handleViewRsvps = async (ev: ScheduledEventItem) => {
    setRsvpEvent(ev)
    setRsvpList([])
    setRsvpSummary(null)
    setRsvpOpen(true)
    setRsvpLoading(true)
    try {
      const res = await scheduledEventsApi.getRsvps(ev.id)
      if (res?.success) {
        setRsvpList(res.data ?? [])
        setRsvpSummary(res.summary ?? null)
      }
    } catch (e) {
      console.error(e)
    } finally {
      setRsvpLoading(false)
    }
  }

  const filteredTemplates = templates.filter((t) =>
    t.name.toLowerCase().includes(tplSearch.toLowerCase()) ||
    (t.department?.name ?? "").toLowerCase().includes(tplSearch.toLowerCase())
  )
  const filteredEvents = events.filter((e) =>
    e.title.toLowerCase().includes(evtSearch.toLowerCase()) ||
    (e.department?.name ?? "").toLowerCase().includes(evtSearch.toLowerCase()) ||
    (e.target_user?.name ?? "").toLowerCase().includes(evtSearch.toLowerCase())
  )
  const todayStr = new Date().toISOString().slice(0, 10)
  const isRecurring = (e: ScheduledEventItem) => e.recurrence_type && e.recurrence_type !== 'none'
  const upcomingEvents = filteredEvents.filter((e) => e.event_date >= todayStr || isRecurring(e))
  const pastEvents    = filteredEvents.filter((e) => e.event_date < todayStr && !isRecurring(e))

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Page Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-border/40">
        <div>
          <h1 className="text-sm md:text-base font-bold text-foreground leading-tight">Task Templates &amp; Event Schedules</h1>
          <p className="text-[11px] text-muted-foreground">Configure standard task blueprints, checklist workflows, and broadcast event schedules</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => loadAll()} className="h-7 px-2.5 text-xs gap-1.5">
          <RefreshCw className="h-3 w-3" />Refresh
        </Button>
      </div>

      <div className="space-y-3">
        <Tabs defaultValue={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList className="h-8 p-0.5 mb-3 bg-muted/40">
            <TabsTrigger value="templates" className="h-7 text-xs px-2.5 gap-1.5">
              <ListTodo className="h-3.5 w-3.5" />
              Daily To-Do Templates
              <Badge variant="secondary" className="ml-1 text-[10px] px-1 py-0">{templates.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="events" className="h-7 text-xs px-2.5 gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              Today's Schedule
              <Badge variant="secondary" className="ml-1 text-[10px] px-1 py-0">{events.length}</Badge>
            </TabsTrigger>
          </TabsList>

          {/* ── TEMPLATES TAB ── */}
          <TabsContent value="templates" className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border bg-card/80 px-3 py-2 border-l-2 border-l-primary shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Total Templates</p>
                <p className="text-sm font-bold text-foreground leading-none mt-1">{templates.length}</p>
              </div>
              <div className="rounded-lg border bg-card/80 px-3 py-2 border-l-2 border-l-emerald-500 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Active</p>
                <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 leading-none mt-1">{templates.filter(t => t.is_active).length}</p>
              </div>
              <div className="rounded-lg border bg-card/80 px-3 py-2 border-l-2 border-l-blue-500 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Departments</p>
                <p className="text-sm font-bold text-blue-600 dark:text-blue-400 leading-none mt-1">
                  {new Set(templates.filter(t => t.department_id).map(t => t.department_id)).size}
                </p>
              </div>
            </div>

              <div className="flex items-center gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Search templates…" value={tplSearch} onChange={(e) => setTplSearch(e.target.value)} />
                </div>
                <Button onClick={() => { setEditingTemplate(null); setTplFormOpen(true) }}>
                  <Plus className="h-4 w-4 mr-1.5" />New Template
                </Button>
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-16 text-muted-foreground">
                  <RefreshCw className="h-5 w-5 animate-spin mr-3" />Loading…
                </div>
              ) : filteredTemplates.length === 0 ? (
                <Card><CardContent className="py-14 text-center">
                  <ListTodo className="h-10 w-10 mx-auto mb-3 text-muted-foreground/30" />
                  <p className="font-medium">No templates found</p>
                  <Button className="mt-4" onClick={() => { setEditingTemplate(null); setTplFormOpen(true) }}>
                    <Plus className="h-4 w-4 mr-2" />Create Template
                  </Button>
                </CardContent></Card>
              ) : (
                <div className="space-y-3">
                  {filteredTemplates.map((t) => {
                    const isExpanded = expandedTplId === t.id
                    return (
                      <Card key={t.id} className={`transition-shadow hover:shadow-sm ${!t.is_active ? "opacity-60" : ""}`}>
                        <CardContent className="pt-4 pb-3">
                          <div className="flex items-start gap-4">
                            <div className={`p-2 rounded-lg flex-shrink-0 ${t.is_active ? "bg-primary/10" : "bg-muted"}`}>
                              <ListTodo className={`h-5 w-5 ${t.is_active ? "text-primary" : "text-muted-foreground"}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold">{t.name}</span>
                                <Badge variant="secondary" className="text-xs">{t.task_count} task{t.task_count !== 1 ? "s" : ""}</Badge>
                                {t.department ? (
                                  <Badge variant="outline" className="text-xs gap-1"><Building2 className="h-2.5 w-2.5" />{t.department.name}</Badge>
                                ) : (
                                  <Badge variant="outline" className="text-xs text-blue-600 border-blue-200 gap-1"><Globe className="h-2.5 w-2.5" />Public</Badge>
                                )}
                                {t.is_active ? (
                                  <Badge variant="success" className="text-xs gap-1"><CheckCircle2 className="h-2.5 w-2.5" />Active</Badge>
                                ) : (
                                  <Badge variant="secondary" className="text-xs gap-1"><XCircle className="h-2.5 w-2.5" />Inactive</Badge>
                                )}
                              </div>
                              {t.description && <p className="text-sm text-muted-foreground mt-0.5 truncate">{t.description}</p>}
                              <p className="text-xs text-muted-foreground mt-1">
                                By {t.creator?.name ?? "—"} · {t.created_at ? new Date(t.created_at).toLocaleDateString() : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <Button variant="ghost" size="sm" className="h-7 text-xs"
                                onClick={() => setExpandedTplId(isExpanded ? null : t.id)}>
                                {isExpanded ? "Hide" : "Preview"}
                              </Button>
                              <Switch checked={t.is_active} onCheckedChange={() => handleToggleTemplate(t)} />
                              <Button size="icon" variant="ghost" className="h-8 w-8"
                                onClick={() => { setEditingTemplate(t); setTplFormOpen(true) }}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button size="icon" variant="ghost" className="h-8 w-8 text-red-500 hover:text-red-700"
                                onClick={() => { setDeletingTemplate(t); setTplDeleteOpen(true) }}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                          {isExpanded && (
                            <div className="mt-3 border-t pt-3 space-y-1.5">
                              {t.tasks.map((task, i) => (
                                <div key={i} className="flex items-center gap-2 text-sm">
                                  <span className="w-4 h-4 rounded-full border-2 border-muted-foreground/30 flex-shrink-0" />
                                  <span className="flex-1">{task.title}</span>
                                  {task.priority && <span className={`text-xs font-medium ${priorityColors[task.priority] ?? ""}`}>{task.priority}</span>}
                                  {task.estimated_time && <span className="text-xs text-muted-foreground">{task.estimated_time}h</span>}
                                </div>
                              ))}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              )}
            </TabsContent>

            {/* ── EVENTS TAB ──────────────────────────────────────────── */}
            <TabsContent value="events" className="space-y-5">
              <div className="grid grid-cols-3 gap-4">
                <Card className="border-l-4 border-l-primary"><CardContent className="pt-4 pb-3">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Events</p>
                  <p className="text-base md:text-lg font-bold leading-tight">{events.length}</p>
                </CardContent></Card>
                <Card className="border-l-4 border-l-green-500"><CardContent className="pt-4 pb-3">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Upcoming</p>
                  <p className="text-base md:text-lg font-bold leading-tight text-green-600">{events.filter(e => (e.event_date >= todayStr || (e.recurrence_type && e.recurrence_type !== 'none')) && e.is_active).length}</p>
                </CardContent></Card>
                <Card className="border-l-4 border-l-blue-500"><CardContent className="pt-4 pb-3">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Today</p>
                  <p className="text-base md:text-lg font-bold leading-tight text-blue-600">{events.filter(e => {
                      if (!e.is_active) return false
                      if (e.event_date === todayStr) return true
                      if (e.recurrence_type === 'daily') return true
                      if (e.recurrence_type === 'weekdays') return [1,2,3,4,5].includes(new Date().getDay())
                      if (e.recurrence_type === 'weekly') return (e.recurrence_days ?? []).includes(new Date().getDay())
                      return false
                    }).length}</p>
                </CardContent></Card>
              </div>

              <div className="flex items-center gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Search events…" value={evtSearch} onChange={(e) => setEvtSearch(e.target.value)} />
                </div>
                <Button onClick={() => { setEditingEvent(null); setEvtFormOpen(true) }}>
                  <Plus className="h-4 w-4 mr-1.5" />New Event
                </Button>
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-16 text-muted-foreground">
                  <RefreshCw className="h-5 w-5 animate-spin mr-3" />Loading…
                </div>
              ) : filteredEvents.length === 0 ? (
                <Card><CardContent className="py-14 text-center">
                  <CalendarDays className="h-10 w-10 mx-auto mb-3 text-muted-foreground/30" />
                  <p className="font-medium">No scheduled events</p>
                  <p className="text-sm text-muted-foreground mt-1">Create an event to broadcast to your team's My Day.</p>
                  <Button className="mt-4" onClick={() => { setEditingEvent(null); setEvtFormOpen(true) }}>
                    <Plus className="h-4 w-4 mr-2" />Create Event
                  </Button>
                </CardContent></Card>
              ) : (
                <div className="space-y-5">
                  {upcomingEvents.length > 0 && (
                    <section>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Upcoming ({upcomingEvents.length})</p>
                      <div className="space-y-2">
                        {upcomingEvents.map((ev) => <EventCard key={ev.id} ev={ev}
                          onEdit={() => { setEditingEvent(ev); setEvtFormOpen(true) }}
                          onDelete={() => { setDeletingEvent(ev); setEvtDeleteOpen(true) }}
                          onToggle={() => handleToggleEvent(ev)}
                          onViewRsvps={() => handleViewRsvps(ev)} />)}
                      </div>
                    </section>
                  )}
                  {pastEvents.length > 0 && (
                    <section className="opacity-60">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Past ({pastEvents.length})</p>
                      <div className="space-y-2">
                        {pastEvents.map((ev) => <EventCard key={ev.id} ev={ev}
                          onEdit={() => { setEditingEvent(ev); setEvtFormOpen(true) }}
                          onDelete={() => { setDeletingEvent(ev); setEvtDeleteOpen(true) }}
                          onToggle={() => handleToggleEvent(ev)}
                          onViewRsvps={() => handleViewRsvps(ev)} />)}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </TabsContent>


          </Tabs>
        </div>

      <TaskTemplateFormModal open={tplFormOpen} onClose={() => setTplFormOpen(false)}
        template={editingTemplate} departments={departments} onSuccess={loadAll} />
      <DeleteConfirmDialog open={tplDeleteOpen}
        onClose={() => { setTplDeleteOpen(false); setDeletingTemplate(null) }}
        onConfirm={handleDeleteTemplate} title="Delete Template"
        description="This template will be permanently deleted." itemName={deletingTemplate?.name} />

      <ScheduledEventFormModal open={evtFormOpen} onClose={() => setEvtFormOpen(false)}
        event={editingEvent} departments={departments} users={users} onSuccess={loadAll} />
      <DeleteConfirmDialog open={evtDeleteOpen}
        onClose={() => { setEvtDeleteOpen(false); setDeletingEvent(null) }}
        onConfirm={handleDeleteEvent} title="Delete Event"
        description="This event will be removed from all users' My Day schedules." itemName={deletingEvent?.title} />

      {/* RSVP Responses Dialog */}
      <Dialog open={rsvpOpen} onOpenChange={setRsvpOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Attendance Responses
            </DialogTitle>
            {rsvpEvent && (
              <p className="text-xs text-muted-foreground">{rsvpEvent.title} &middot; {rsvpEvent.event_date}</p>
            )}
          </DialogHeader>

          {/* Summary pills */}
          {rsvpSummary && (
            <div className="flex gap-2 flex-wrap">
              <span className="flex items-center gap-1.5 rounded-full bg-green-100 dark:bg-green-900/30 px-3 py-1 text-xs font-semibold text-green-700 dark:text-green-300">
                <CheckCircle2 className="h-3.5 w-3.5" />{rsvpSummary.accepted} accepted
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-red-100 dark:bg-red-900/30 px-3 py-1 text-xs font-semibold text-red-600 dark:text-red-400">
                <XCircle className="h-3.5 w-3.5" />{rsvpSummary.declined} declined
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-orange-100 dark:bg-orange-900/30 px-3 py-1 text-xs font-semibold text-orange-600 dark:text-orange-400">
                <Clock className="h-3.5 w-3.5" />{rsvpSummary.pending} pending
              </span>
            </div>
          )}

          {/* User list */}
          <div className="max-h-80 overflow-y-auto space-y-1.5 mt-1">
            {rsvpLoading ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <RefreshCw className="h-4 w-4 animate-spin mr-2" />Loading responses…
              </div>
            ) : rsvpList.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No users found for this event
              </div>
            ) : (
              rsvpList.map((u) => {
                const cfg = {
                  accepted:    { cls: 'bg-green-50 border-green-200 dark:bg-green-950/30 dark:border-green-800', text: 'text-green-700 dark:text-green-400', icon: <CheckCircle2 className="h-4 w-4" />, label: 'Accepted' },
                  declined:    { cls: 'bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800', text: 'text-red-600 dark:text-red-400', icon: <XCircle className="h-4 w-4" />, label: 'Declined' },
                  pending:     { cls: 'bg-orange-50 border-orange-200 dark:bg-orange-950/30 dark:border-orange-800', text: 'text-orange-600 dark:text-orange-400', icon: <Clock className="h-4 w-4" />, label: 'Pending' },
                }[u.response] ?? { cls: '', text: '', icon: null, label: u.response }
                return (
                  <div key={u.id} className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${cfg.cls}`}>
                    <div className={`flex-shrink-0 ${cfg.text}`}>{cfg.icon}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{u.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className={`text-xs font-semibold ${cfg.text}`}>{cfg.label}</span>
                      {u.responded_at && (
                        <p className="text-[10px] text-muted-foreground">
                          {new Date(u.responded_at).toLocaleDateString('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </p>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

    </div>
  )
}

// ─── EventCard ────────────────────────────────────────────────────────────────

function EventCard({
  ev, onEdit, onDelete, onToggle, onViewRsvps,
}: {
  ev: ScheduledEventItem
  onEdit: () => void
  onDelete: () => void
  onToggle: () => void
  onViewRsvps: () => void
}) {
  const isToday = ev.event_date === new Date().toISOString().slice(0, 10)
  const totalRsvps = (ev.rsvp_accepted ?? 0) + (ev.rsvp_declined ?? 0) + (ev.rsvp_pending ?? 0)
  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
  const recurrenceLabel =
    ev.recurrence_type === "daily" ? "Repeats daily" :
    ev.recurrence_type === "weekdays" ? "Repeats Mon\u2013Fri" :
    ev.recurrence_type === "weekly" && (ev.recurrence_days ?? []).length > 0
      ? `Repeats ${(ev.recurrence_days ?? []).map(d => DAY_NAMES[d]).join(", ")}` :
    null
  const isRecurring = ev.recurrence_type && ev.recurrence_type !== "none"
  return (
    <Card className={`transition-shadow hover:shadow-sm ${!ev.is_active ? "opacity-60" : ""}`}>
      <CardContent className="pt-3 pb-3">
        <div className="flex items-start gap-3">
          <div className={`flex-shrink-0 w-12 h-12 rounded-lg flex flex-col items-center justify-center border ${
            isToday ? "bg-primary text-primary-foreground border-primary" :
            isRecurring ? "bg-blue-50 border-blue-200 dark:bg-blue-950/30 dark:border-blue-800" :
            "bg-muted border-border"
          }`}>
            {isRecurring ? (
              <>
                <Repeat2 className={`h-4 w-4 ${isToday ? "" : "text-blue-500 dark:text-blue-400"}`} />
                <span className="text-[9px] font-medium leading-none mt-0.5">
                  {new Date(ev.event_date + "T00:00:00").toLocaleDateString("en", { month: "short", day: "numeric" })}
                </span>
              </>
            ) : (
              <>
                <span className="text-[10px] font-medium leading-none uppercase">
                  {new Date(ev.event_date + "T00:00:00").toLocaleDateString("en", { month: "short" })}
                </span>
                <span className="text-lg font-bold leading-none">
                  {new Date(ev.event_date + "T00:00:00").getDate()}
                </span>
              </>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold truncate">{ev.title}</span>
              <span className={`text-[11px] px-1.5 py-0.5 rounded border font-medium capitalize ${
                eventTypeColors[ev.type] ?? eventTypeColors.other
              }`}>{ev.type}</span>
              <Badge variant="outline" className="text-xs gap-1 capitalize">
                {targetIcon[ev.target_type]}
                {ev.target_type === "all" ? "Everyone" :
                 ev.target_type === "department" ? (ev.department?.name ?? "—") :
                 (ev.target_user?.name ?? "—")}
              </Badge>
              {!ev.is_active && <Badge variant="secondary" className="text-xs">Inactive</Badge>}
              {recurrenceLabel && (
                <Badge variant="outline" className="text-xs gap-1 text-blue-600 border-blue-200">
                  <Repeat2 className="h-2.5 w-2.5" />{recurrenceLabel}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {ev.start_time?.slice(0, 5)}{ev.end_time ? ` – ${ev.end_time.slice(0, 5)}` : ""}
              </span>
              {ev.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{ev.location}</span>}
              {ev.description && <span className="truncate max-w-[240px] italic">{ev.description}</span>}
            </div>

            {/* RSVP Summary */}
            <div className="flex items-center gap-2 mt-2 pt-2 border-t flex-wrap">
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Responses:</span>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-green-600 dark:text-green-400">
                <CheckCircle2 className="h-3 w-3" />{ev.rsvp_accepted ?? 0} accepted
              </span>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-red-500 dark:text-red-400">
                <XCircle className="h-3 w-3" />{ev.rsvp_declined ?? 0} declined
              </span>
              {(ev.rsvp_pending ?? 0) > 0 && (
                <span className="flex items-center gap-1 text-[11px] font-semibold text-orange-500 dark:text-orange-400">
                  <Clock className="h-3 w-3" />{ev.rsvp_pending} pending
                </span>
              )}
              <button
                onClick={onViewRsvps}
                className="ml-auto text-[11px] underline text-primary hover:opacity-70 transition-opacity"
              >
                {totalRsvps > 0 ? `View all (${totalRsvps})` : "View responses"}
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Switch checked={ev.is_active} onCheckedChange={onToggle} />
            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={onEdit}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button size="icon" variant="ghost" className="h-8 w-8 text-red-500 hover:text-red-700" onClick={onDelete}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
