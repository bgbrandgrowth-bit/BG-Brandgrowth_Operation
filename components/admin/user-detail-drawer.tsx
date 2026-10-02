"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Loader2, Edit2, Save, X, User, Clock, FileText, Shield,
  Mail, Phone, MapPin, Calendar, Building2, Briefcase, AlertCircle,
  CheckCircle2, XCircle, RefreshCw
} from "lucide-react"
import { usersApi, rolesApi } from "@/lib/admin-api"
import { ContractTab } from "./contract-tab"

interface Department { id: number; name: string }
interface Position { id: number; name: string; level?: string }
interface Role { id: number; name: string; slug: string }

interface UserFull {
  id: number
  name: string
  email: string
  employee_id?: string
  phone?: string
  gender?: string
  address?: string
  national_id?: string
  emergency_contact_name?: string
  emergency_contact_phone?: string
  date_of_birth?: string
  avatar?: string
  position?: string
  position_id?: number
  position_label?: string
  department?: string
  department_id?: number
  department_label?: string
  is_active: boolean
  last_login_at?: string
  hire_date?: string
  work_type?: string
  work_hours_per_day?: number
  work_start_time?: string
  work_end_time?: string
  shift_type?: 'morning' | 'afternoon' | 'flexible' | 'custom' | null
  work_schedule?: Record<string, { start: string; end: string; enabled: boolean }> | null
  work_location?: string
  contract_type?: string
  contract_start_date?: string
  contract_end_date?: string
  salary?: number
  salary_currency?: string
  salary_period?: string
  notes?: string
  roles?: Array<{ id: number; name: string; slug: string }>
  created_at?: string
}

interface UserDetailDrawerProps {
  open: boolean
  onClose: () => void
  userId: number | null
  departments: Department[]
  positions: Position[]
  onSuccess: () => void
  defaultTab?: string
}

const WORK_TYPES = ['full-time', 'part-time', 'remote', 'hybrid', 'freelance']
const CONTRACT_TYPES = [
  { value: 'intern_weekly',    label: 'Intern (Weekly)' },
  { value: 'intern_probation', label: 'Intern Probation' },
  { value: 'staff_probation',  label: 'Staff Probation' },
  { value: 'staff_fulltime',   label: 'Full-time Staff' },
  { value: 'staff_parttime',   label: 'Part-time Staff' },
]
const GENDERS = ['male', 'female', 'other']

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const

const SHIFT_PRESETS = {
  morning:   { label: 'Morning',   sub: '8:00 AM – 5:00 PM', start: '08:00', end: '17:00', hours: 9 },
  afternoon: { label: 'Afternoon', sub: '1:00 PM – 8:00 PM', start: '13:00', end: '20:00', hours: 7 },
  flexible:  { label: 'Flexible',  sub: 'Per-day schedule',   start: null,    end: null,    hours: 0 },
  custom:    { label: 'Custom',    sub: 'Manual entry',       start: null,    end: null,    hours: null },
} as const

const DEFAULT_SCHEDULE: Record<string, { start: string; end: string; enabled: boolean }> = {
  monday:    { start: '09:00', end: '17:00', enabled: true  },
  tuesday:   { start: '09:00', end: '17:00', enabled: true  },
  wednesday: { start: '09:00', end: '17:00', enabled: true  },
  thursday:  { start: '09:00', end: '17:00', enabled: true  },
  friday:    { start: '09:00', end: '17:00', enabled: true  },
  saturday:  { start: '',      end: '',      enabled: false },
  sunday:    { start: '',      end: '',      enabled: false },
}

// ── Info row for view mode ────────────────────────────────────────────────────
function InfoRow({ icon, label, value, className = '' }: {
  icon?: React.ReactNode; label: string; value?: string | React.ReactNode | null; className?: string
}) {
  return (
    <div className={`flex items-start gap-3 py-2.5 ${className}`}>
      {icon && <span className="mt-0.5 flex-shrink-0 text-muted-foreground">{icon}</span>}
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">{label}</p>
        <div className="text-sm font-medium text-foreground">
          {value || <span className="text-muted-foreground font-normal italic">—</span>}
        </div>
      </div>
    </div>
  )
}

export function UserDetailDrawer({ open, onClose, userId, departments, positions, onSuccess, defaultTab = 'personal' }: UserDetailDrawerProps) {
  const [user, setUser] = useState<UserFull | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<Partial<UserFull>>({})
  const [allRoles, setAllRoles] = useState<Role[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [fetchError, setFetchError] = useState<string | null>(null)

  useEffect(() => {
    if (open && userId) {
      fetchUser()
      rolesApi.getAll().then(r => { if (r?.success) setAllRoles(r.data?.data ?? r.data ?? []) })
    }
    if (!open) { setEditing(false); setErrors({}); setFetchError(null); setUser(null) }
  }, [open, userId])

  const fetchUser = async () => {
    if (!userId) return
    setLoading(true)
    setFetchError(null)
    try {
      const res = await usersApi.getById(userId)
      if (res?.success) { setUser(res.data); setForm(res.data) }
      else setFetchError(res?.message ?? 'Failed to load user')
    } catch (e: any) {
      setFetchError(e?.message ?? 'Network error — could not load user')
    } finally {
      setLoading(false)
    }
  }

  const set = (key: keyof UserFull, value: any) => setForm(f => ({ ...f, [key]: value }))

  const applyShift = (type: string) => {
    const preset = SHIFT_PRESETS[type as keyof typeof SHIFT_PRESETS]
    setForm(f => ({
      ...f,
      shift_type: type as any,
      work_start_time: preset.start ?? f.work_start_time,
      work_end_time:   preset.end   ?? f.work_end_time,
      work_hours_per_day: preset.hours !== null ? preset.hours : (f.work_hours_per_day ?? 8),
      work_schedule: type === 'flexible' ? (f.work_schedule ?? DEFAULT_SCHEDULE) : f.work_schedule,
    }))
  }

  const setScheduleDay = (day: string, field: 'start' | 'end' | 'enabled', value: any) => {
    setForm(f => ({
      ...f,
      work_schedule: {
        ...(f.work_schedule ?? DEFAULT_SCHEDULE),
        [day]: { ...(f.work_schedule?.[day] ?? DEFAULT_SCHEDULE[day]), [field]: value },
      },
    }))
  }

  const handleSave = async () => {
    if (!userId) return
    setSaving(true)
    setErrors({})
    try {
      const payload: any = { ...form }
      if (Array.isArray(form.roles)) {
        payload.roles = form.roles.map((r: any) => typeof r === 'number' ? r : r.id)
      }
      delete payload.avatar; delete payload.position_label; delete payload.department_label
      const res = await usersApi.update(userId, payload)
      if (res?.success) {
        setUser(res.data); setForm(res.data); setEditing(false); onSuccess()
      } else {
        setErrors(res?.errors || { general: res?.message || 'Failed to save' })
      }
    } catch (e: any) {
      setErrors({ general: e.message })
    } finally {
      setSaving(false)
    }
  }

  const cancelEdit = () => { setForm(user || {}); setEditing(false); setErrors({}) }

  const selectedRoleIds: number[] = Array.isArray(form.roles)
    ? form.roles.map((r: any) => typeof r === 'number' ? r : r.id)
    : []

  const toggleRole = (roleId: number) => {
    const next = selectedRoleIds.includes(roleId)
      ? selectedRoleIds.filter(id => id !== roleId)
      : [...selectedRoleIds, roleId]
    set('roles', next.map(id => ({ id, name: '', slug: '' })))
  }

  const initials = user?.name?.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() ?? '?'

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[90vh] overflow-hidden flex flex-col p-0 gap-0" aria-describedby={undefined}>
        <DialogTitle className="sr-only">User Details</DialogTitle>

        {/* ══ HEADER ═══════════════════════════════════════════════════════ */}
        <div className="flex items-center gap-4 px-6 py-4 border-b bg-muted/30 flex-shrink-0">
          <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg shadow-sm flex-shrink-0">
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm leading-tight truncate">{user?.name || 'Loading…'}</p>
            <p className="text-xs text-muted-foreground truncate mt-0.5">
              {[user?.position_label || user?.position, user?.department_label || user?.department].filter(Boolean).join(' · ') || user?.email || ''}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {user && (
              <Badge
                variant={user.is_active ? 'default' : 'secondary'}
                className={`text-[11px] px-2 py-0.5 ${user.is_active ? 'bg-emerald-100 text-emerald-700 border border-emerald-200 hover:bg-emerald-100' : ''}`}
              >
                {user.is_active ? 'Active' : 'Inactive'}
              </Badge>
            )}
            {!loading && user && !editing && (
              <Button variant="outline" size="sm" className="text-xs" onClick={() => setEditing(true)}>
                <Edit2 className="h-3.5 w-3.5 mr-1.5" />Edit
              </Button>
            )}
            {editing && (
              <Button variant="ghost" size="sm" className="text-xs" onClick={cancelEdit} disabled={saving}>
                <X className="h-3.5 w-3.5 mr-1.5" />Cancel
              </Button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : fetchError ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-8 py-16">
            <AlertCircle className="h-8 w-8 text-destructive/70" />
            <p className="text-sm text-destructive font-medium">{fetchError}</p>
            <Button variant="outline" size="sm" onClick={fetchUser}>
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />Try again
            </Button>
          </div>
        ) : (
        <Tabs key={`${userId}-${defaultTab}`} defaultValue={defaultTab} className="flex flex-col flex-1 min-h-0 overflow-hidden">

          {/* ══ HORIZONTAL TAB BAR ═══════════════════════════════════════ */}
          <TabsList className="flex h-auto bg-transparent border-b rounded-none px-6 py-0 gap-0 justify-start flex-shrink-0">
            {[
              { value: 'personal',   icon: <User className="h-3.5 w-3.5" />,     label: 'Personal' },
              { value: 'employment', icon: <Briefcase className="h-3.5 w-3.5" />, label: 'Employment' },
              { value: 'worktime',   icon: <Clock className="h-3.5 w-3.5" />,     label: 'Work Time' },
              { value: 'contract',   icon: <FileText className="h-3.5 w-3.5" />,  label: 'Contract' },
              { value: 'access',     icon: <Shield className="h-3.5 w-3.5" />,    label: 'Access' },
            ].map(tab => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="flex items-center gap-1.5 px-4 py-3 text-sm rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-foreground data-[state=active]:shadow-none text-muted-foreground hover:text-foreground transition-colors bg-transparent"
              >
                {tab.icon}{tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* ══ SCROLLABLE CONTENT ═══════════════════════════════════════ */}
          <div className="flex-1 overflow-y-auto min-h-0">
            {errors.general && (
              <div className="mx-6 mt-4 flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-lg text-sm">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />{errors.general}
              </div>
            )}

            {/* ── PERSONAL ─────────────────────────────────────────── */}
            <TabsContent value="personal" className="m-0 p-6 pb-10">
              {editing ? (
                <div className="space-y-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Identity</p>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Full Name <span className="text-destructive">*</span></Label>
                        <Input value={form.name || ''} onChange={e => set('name', e.target.value)} />
                        {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Employee ID</Label>
                        <Input value={form.employee_id || ''} onChange={e => set('employee_id', e.target.value)} placeholder="EMP-001" />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Email <span className="text-destructive">*</span></Label>
                        <Input type="email" value={form.email || ''} onChange={e => set('email', e.target.value)} />
                        {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Phone</Label>
                        <Input value={form.phone || ''} onChange={e => set('phone', e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Gender</Label>
                        <Select value={form.gender || ''} onValueChange={v => set('gender', v)}>
                          <SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger>
                          <SelectContent>{GENDERS.map(g => <SelectItem key={g} value={g}>{g.charAt(0).toUpperCase() + g.slice(1)}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Date of Birth</Label>
                        <Input type="date" value={form.date_of_birth || ''} onChange={e => set('date_of_birth', e.target.value)} />
                      </div>
                      <div className="col-span-2 space-y-1.5">
                        <Label className="text-xs font-medium">Address</Label>
                        <Input value={form.address || ''} onChange={e => set('address', e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">National ID</Label>
                        <Input value={form.national_id || ''} onChange={e => set('national_id', e.target.value)} />
                      </div>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Emergency Contact</p>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Contact Name</Label>
                        <Input value={form.emergency_contact_name || ''} onChange={e => set('emergency_contact_name', e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Contact Phone</Label>
                        <Input value={form.emergency_contact_phone || ''} onChange={e => set('emergency_contact_phone', e.target.value)} />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl border bg-card divide-y">
                    <InfoRow icon={<Mail className="h-4 w-4" />} label="Email" value={user?.email} className="px-4" />
                    <InfoRow icon={<Phone className="h-4 w-4" />} label="Phone" value={user?.phone} className="px-4" />
                    <InfoRow icon={<User className="h-4 w-4" />} label="Gender" value={user?.gender ? user.gender.charAt(0).toUpperCase() + user.gender.slice(1) : null} className="px-4" />
                    <InfoRow icon={<Calendar className="h-4 w-4" />} label="Date of Birth" value={user?.date_of_birth} className="px-4" />
                    <InfoRow icon={<MapPin className="h-4 w-4" />} label="Address" value={user?.address} className="px-4" />
                  </div>
                  <div className="rounded-xl border bg-card divide-y">
                    <InfoRow label="Employee ID" value={user?.employee_id} className="px-4 pl-11" />
                    <InfoRow label="National ID" value={user?.national_id} className="px-4 pl-11" />
                  </div>
                  {(user?.emergency_contact_name || user?.emergency_contact_phone) && (
                    <div className="rounded-xl border bg-card divide-y">
                      <InfoRow label="Emergency Contact" value={user?.emergency_contact_name} className="px-4 pl-11" />
                      <InfoRow icon={<Phone className="h-4 w-4" />} label="Emergency Phone" value={user?.emergency_contact_phone} className="px-4" />
                    </div>
                  )}
                </div>
              )}
            </TabsContent>

            {/* ── EMPLOYMENT ───────────────────────────────────────── */}
            <TabsContent value="employment" className="m-0 p-6 pb-10">
              {editing ? (
                <div className="space-y-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Position &amp; Department</p>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Department</Label>
                        <Select value={form.department_id ? String(form.department_id) : '__none__'} onValueChange={v => {
                          set('department_id', v === '__none__' ? null : Number(v))
                          const dept = departments.find(d => d.id === Number(v))
                          if (dept) set('department', dept.name)
                        }}>
                          <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">None</SelectItem>
                            {departments.map(d => <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Position</Label>
                        <Select value={form.position_id ? String(form.position_id) : '__none__'} onValueChange={v => {
                          set('position_id', v === '__none__' ? null : Number(v))
                          const pos = positions.find(p => p.id === Number(v))
                          if (pos) set('position', pos.name)
                        }}>
                          <SelectTrigger><SelectValue placeholder="Select position" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">Custom / None</SelectItem>
                            {positions.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.name}{p.level && ` (${p.level})`}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="col-span-2 space-y-1.5">
                        <Label className="text-xs font-medium">Custom Position Title</Label>
                        <Input value={form.position || ''} onChange={e => set('position', e.target.value)} placeholder="e.g. Senior Designer" />
                      </div>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Employment Details</p>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Hire Date</Label>
                        <Input type="date" value={form.hire_date || ''} onChange={e => set('hire_date', e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Work Type</Label>
                        <Select value={form.work_type || 'full-time'} onValueChange={v => set('work_type', v)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>{WORK_TYPES.map(t => <SelectItem key={t} value={t}>{t.replace('-', ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Contract Type</Label>
                        <Select value={form.contract_type || ''} onValueChange={v => set('contract_type', v)}>
                          <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                          <SelectContent>{CONTRACT_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border bg-card p-4">
                      <div className="flex items-center gap-2 mb-1.5"><Building2 className="h-4 w-4 text-blue-500" /><p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Department</p></div>
                      <p className="text-sm font-semibold">{user?.department_label || user?.department || '—'}</p>
                    </div>
                    <div className="rounded-xl border bg-card p-4">
                      <div className="flex items-center gap-2 mb-1.5"><Briefcase className="h-4 w-4 text-purple-500" /><p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Position</p></div>
                      <p className="text-sm font-semibold">{user?.position_label || user?.position || '—'}</p>
                    </div>
                    <div className="rounded-xl border bg-card p-4">
                      <div className="flex items-center gap-2 mb-1.5"><Calendar className="h-4 w-4 text-emerald-500" /><p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Hire Date</p></div>
                      <p className="text-sm font-semibold">{user?.hire_date || '—'}</p>
                    </div>
                    <div className="rounded-xl border bg-card p-4">
                      <div className="flex items-center gap-2 mb-1.5"><Briefcase className="h-4 w-4 text-orange-500" /><p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Work Type</p></div>
                      <p className="text-sm font-semibold">{user?.work_type ? user.work_type.replace('-', ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()) : '—'}</p>
                    </div>
                  </div>
                  {user?.contract_type && (
                    <div className="rounded-xl border bg-card p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Contract Type</p>
                      <p className="text-sm font-semibold">{CONTRACT_TYPES.find(t => t.value === user.contract_type)?.label ?? user.contract_type}</p>
                    </div>
                  )}
                </div>
              )}
            </TabsContent>

            {/* ── WORK TIME ────────────────────────────────────────── */}
            <TabsContent value="worktime" className="m-0 p-6 pb-10 space-y-5">
              {editing ? (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Work Location</Label>
                      <Input value={form.work_location || ''} onChange={e => set('work_location', e.target.value)} placeholder="Office / Branch" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Hours / Day</Label>
                      <Input type="number" min={1} max={24} value={form.work_hours_per_day || ''} onChange={e => set('work_hours_per_day', Number(e.target.value))} disabled={(form.shift_type ?? 'custom') !== 'custom'} />
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs font-medium block mb-2">Shift Preset</Label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(Object.entries(SHIFT_PRESETS) as [string, typeof SHIFT_PRESETS[keyof typeof SHIFT_PRESETS]][]).map(([key, p]) => (
                        <button key={key} type="button" onClick={() => applyShift(key)}
                          className={`rounded-xl border px-3 py-2.5 text-left transition-all ${(form.shift_type ?? 'custom') === key ? 'border-primary bg-primary/8 ring-1 ring-primary' : 'bg-card hover:border-primary/40 hover:bg-muted/50'}`}>
                          <p className="text-sm font-semibold">{p.label}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{p.sub}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                  {form.shift_type === 'flexible' ? (
                    <div className="rounded-xl border overflow-hidden">
                      <table className="w-full text-sm">
                        <thead><tr className="bg-muted/40 border-b">
                          <th className="py-2 px-3 text-left text-xs font-semibold text-muted-foreground w-[110px]">Day</th>
                          <th className="py-2 px-3 text-xs font-semibold text-muted-foreground">From</th>
                          <th className="py-2 px-3 text-xs font-semibold text-muted-foreground">To</th>
                          <th className="py-2 px-3 text-center text-xs font-semibold text-muted-foreground w-[60px]">On</th>
                        </tr></thead>
                        <tbody>
                          {DAYS.map(day => {
                            const d = form.work_schedule?.[day] ?? DEFAULT_SCHEDULE[day]
                            return (
                              <tr key={day} className="border-b last:border-0 hover:bg-muted/20">
                                <td className="py-2.5 px-3 font-medium capitalize">{day}</td>
                                <td className="py-2.5 px-3">
                                  {!d.enabled ? <span className="text-xs italic text-muted-foreground">Day off</span>
                                    : <Input type="time" value={d.start || ''} onChange={e => setScheduleDay(day, 'start', e.target.value)} className="h-8 w-[110px]" />}
                                </td>
                                <td className="py-2.5 px-3">
                                  {d.enabled && <Input type="time" value={d.end || ''} onChange={e => setScheduleDay(day, 'end', e.target.value)} className="h-8 w-[110px]" />}
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <Switch checked={!!d.enabled} onCheckedChange={v => setScheduleDay(day, 'enabled', v)} />
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Start Time</Label>
                        <Input type="time" value={form.work_start_time || ''} onChange={e => set('work_start_time', e.target.value)} disabled={(form.shift_type ?? 'custom') !== 'custom'} />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">End Time</Label>
                        <Input type="time" value={form.work_end_time || ''} onChange={e => set('work_end_time', e.target.value)} disabled={(form.shift_type ?? 'custom') !== 'custom'} />
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { label: 'Work Location', value: user?.work_location || '—',      icon: <Building2 className="h-4 w-4 text-emerald-500" /> },
                      { label: 'Work Type',     value: user?.work_type ? user.work_type.replace('-', ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()) : '—', icon: <Briefcase className="h-4 w-4 text-purple-500" /> },
                      { label: 'Hours / Day',   value: user?.work_hours_per_day ? `${user.work_hours_per_day}h` : '8h (default)', icon: <Clock className="h-4 w-4 text-blue-500" /> },
                    ].map(c => (
                      <div key={c.label} className="rounded-xl border bg-card p-3.5">
                        <div className="flex items-center gap-2 mb-1.5">{c.icon}<p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{c.label}</p></div>
                        <p className="text-sm font-semibold">{c.value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl border bg-card p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Shift</p>
                      <p className="text-sm font-semibold capitalize">
                        {user?.shift_type ? (SHIFT_PRESETS[user.shift_type as keyof typeof SHIFT_PRESETS]?.label ?? user.shift_type) : 'Custom'}
                      </p>
                    </div>
                    <div className="rounded-xl border bg-card p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Start Time</p>
                      <p className="text-sm font-semibold">{user?.work_start_time || '—'}</p>
                    </div>
                    <div className="rounded-xl border bg-card p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">End Time</p>
                      <p className="text-sm font-semibold">{user?.work_end_time || '—'}</p>
                    </div>
                  </div>
                  {user?.shift_type === 'flexible' && user.work_schedule && (
                    <div className="rounded-xl border overflow-hidden">
                      <table className="w-full text-sm">
                        <thead><tr className="bg-muted/40 border-b">
                          <th className="py-2 px-4 text-left text-xs font-semibold text-muted-foreground">Day</th>
                          <th className="py-2 px-4 text-left text-xs font-semibold text-muted-foreground">From</th>
                          <th className="py-2 px-4 text-left text-xs font-semibold text-muted-foreground">To</th>
                        </tr></thead>
                        <tbody>
                          {DAYS.map(day => {
                            const d = user.work_schedule?.[day] ?? DEFAULT_SCHEDULE[day]
                            return (
                              <tr key={day} className="border-b last:border-0">
                                <td className="py-2.5 px-4 font-medium capitalize">{day}</td>
                                <td className="py-2.5 px-4">{d.enabled ? d.start || '—' : <span className="text-xs italic text-muted-foreground">Day off</span>}</td>
                                <td className="py-2.5 px-4">{d.enabled ? d.end || '—' : ''}</td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <div className="flex items-center gap-2 px-4 py-3 bg-muted/50 rounded-xl text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
                    <span>
                      <span className="font-semibold text-foreground">Summary: </span>
                      {user?.shift_type === 'flexible'
                        ? `Flexible · ${DAYS.filter(d => user.work_schedule?.[d]?.enabled ?? DEFAULT_SCHEDULE[d].enabled).length} working days`
                        : `${user?.work_type || 'full-time'} · ${user?.work_hours_per_day || 8}h/day${user?.work_start_time && user?.work_end_time ? ` · ${user.work_start_time} – ${user.work_end_time}` : ''}${user?.work_location ? ` · ${user.work_location}` : ''}`
                      }
                    </span>
                  </div>
                </>
              )}
            </TabsContent>

            {/* ── CONTRACT ─────────────────────────────────────────── */}
            <TabsContent value="contract" className="m-0 p-6 pb-10">
              {user && <ContractTab userId={user.id} editing={editing} />}
            </TabsContent>

            {/* ── ACCESS ───────────────────────────────────────────── */}
            <TabsContent value="access" className="m-0 p-6 pb-10">
              {editing ? (
                <div className="space-y-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Account</p>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between px-4 py-3 border rounded-xl bg-card">
                        <div>
                          <p className="text-sm font-medium">Active Account</p>
                          <p className="text-xs text-muted-foreground">Allow login and system access</p>
                        </div>
                        <Switch checked={!!form.is_active} onCheckedChange={v => set('is_active', v)} />
                      </div>
                      <div className="space-y-1.5 max-w-sm">
                        <Label className="text-xs font-medium">New Password <span className="font-normal text-muted-foreground">(leave blank to keep)</span></Label>
                        <Input type="password" placeholder="••••••••" onChange={e => set('password' as any, e.target.value)} />
                      </div>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Roles</p>
                    <div className="space-y-2">
                      {allRoles.length === 0 && <p className="text-sm text-muted-foreground italic py-4 text-center">No roles found</p>}
                      {allRoles.map(role => {
                        const assigned = selectedRoleIds.includes(role.id)
                        return (
                          <div key={role.id} className={`flex items-center justify-between px-4 py-3 rounded-xl border transition-colors ${assigned ? 'border-primary/30 bg-primary/5' : 'bg-card hover:bg-muted/40'}`}>
                            <div className="flex items-center gap-3">
                              <div className={`h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0 ${assigned ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'}`}>
                                <Shield className="h-3.5 w-3.5" />
                              </div>
                              <div>
                                <p className="text-sm font-semibold">{role.name}</p>
                                <p className="text-xs text-muted-foreground">{role.slug}</p>
                              </div>
                            </div>
                            <Switch checked={assigned} onCheckedChange={() => toggleRole(role.id)} />
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex items-center justify-between px-4 py-3 border rounded-xl bg-card">
                    <div>
                      <p className="text-sm font-medium">Account Status</p>
                      <p className="text-xs text-muted-foreground">{user?.is_active ? 'Active — can log in and access the system' : 'Inactive — login is disabled'}</p>
                    </div>
                    <Badge variant={user?.is_active ? 'default' : 'secondary'} className={`text-xs ${user?.is_active ? 'bg-emerald-100 text-emerald-700 border border-emerald-200 hover:bg-emerald-100' : ''}`}>
                      {user?.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Assigned Roles</p>
                    <div className="space-y-2">
                      {allRoles.length === 0 && <p className="text-sm text-muted-foreground italic py-4 text-center">No roles found</p>}
                      {allRoles.map(role => {
                        const assigned = selectedRoleIds.includes(role.id)
                        return (
                          <div key={role.id} className={`flex items-center justify-between px-4 py-3.5 rounded-xl border transition-colors ${assigned ? 'border-primary/30 bg-primary/5' : 'bg-card hover:bg-muted/40'}`}>
                            <div className="flex items-center gap-3">
                              <div className={`h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0 ${assigned ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'}`}>
                                <Shield className="h-4 w-4" />
                              </div>
                              <div>
                                <p className="text-sm font-semibold">{role.name}</p>
                                <p className="text-xs text-muted-foreground">{role.slug}</p>
                              </div>
                            </div>
                            {assigned ? (
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                                <CheckCircle2 className="h-3.5 w-3.5" />Assigned
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground bg-muted/60 border px-2.5 py-1 rounded-full">
                                <XCircle className="h-3.5 w-3.5" />Not Assigned
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>
          </div>

          {/* ══ FOOTER ═══════════════════════════════════════════════════ */}
          {editing && (
            <div className="flex-shrink-0 border-t px-6 py-3.5 flex items-center justify-between bg-muted/20">
              <p className="text-xs text-muted-foreground">Unsaved changes</p>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={cancelEdit} disabled={saving}>
                  <X className="h-3.5 w-3.5 mr-1.5" />Cancel
                </Button>
                <Button size="sm" onClick={handleSave} disabled={saving}>
                  {saving ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1.5" />}
                  Save Changes
                </Button>
              </div>
            </div>
          )}
        </Tabs>
        )}
      </DialogContent>
    </Dialog>
  )
}
