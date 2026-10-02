"use client"

import { useState, useEffect, useCallback } from "react"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Loader2, CheckCircle, XCircle, Download,
  User, Briefcase, Clock, ShieldCheck,
  Phone, Mail, MapPin, Fingerprint,
  AlertCircle, Calendar, Building2,
} from "lucide-react"
import { usersApi, rolesApi, positionsApi } from "@/lib/admin-api"
import { useAuth } from "@/contexts/auth-context"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface UserForm {
  id?: number
  name: string; email: string; password: string; employee_id: string; phone: string
  gender: string; date_of_birth: string; address: string; national_id: string
  emergency_contact_name: string; emergency_contact_phone: string
  department_id: string; department_label?: string
  position_id: string;  position_label?: string
  hire_date: string; work_type: string; contract_type: string
  contract_start_date: string; contract_end_date: string
  work_location: string; work_hours_per_day: string; shift_type: string
  work_start_time: string; work_end_time: string; late_allowance_minutes: string
  work_schedule: Record<string, { start: string; end: string; enabled: boolean }>
  salary: string; salary_currency: string; salary_period: string
  notes: string; is_active: boolean; roles: number[]
  last_login_at?: string; created_at?: string
}
interface Department { id: number; name: string }
interface Position   { id: number; name: string; department_id?: number }
interface Role       { id: number; name: string; slug?: string; department_id?: number | null }

export interface UserFormModalProps {
  open: boolean; onClose: () => void
  mode: "view" | "add" | "edit"
  userId?: number | null; user?: UserForm | null
  defaultDepartmentId?: number
  departments?: Department[]; roles?: Role[]
  onSuccess: () => void
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const DAYS    = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const DAY_KEYS = ["monday","tuesday","wednesday","thursday","friday","saturday","sunday"]

const defaultSchedule = (): Record<string, { start:string; end:string; enabled:boolean }> =>
  Object.fromEntries(DAY_KEYS.map((d,i) => [d,{ start:"08:00", end:"17:00", enabled: i < 5 }]))

const emptyForm = (): UserForm => ({
  name:"", email:"", password:"", employee_id:"", phone:"",
  gender:"", date_of_birth:"", address:"", national_id:"",
  emergency_contact_name:"", emergency_contact_phone:"",
  department_id:"", position_id:"", hire_date:"", work_type:"full-time",
  contract_type:"staff_fulltime", contract_start_date:"", contract_end_date:"",
  work_location:"", work_hours_per_day:"8", shift_type:"morning",
  work_start_time:"08:00", work_end_time:"17:00", late_allowance_minutes:"10",
  work_schedule: defaultSchedule(),
  salary:"", salary_currency:"KHR", salary_period:"monthly",
  notes:"", is_active:true, roles:[],
})

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
function initials(name:string) {
  return name.split(" ").slice(0,2).map(p=>p[0]??"").join("").toUpperCase()
}

function fmtDate(v?:string|null) {
  if (!v) return null
  try { return new Date(v).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"}) }
  catch { return v }
}

function Val({ v }: { v?: string|null }) {
  if (!v) return <span className="text-muted-foreground text-sm">—</span>
  return <span className="text-sm font-semibold text-foreground break-words">{v}</span>
}

function Field({ icon: Icon, label, children }: {
  icon?: React.ElementType; label: string; children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border/60 bg-muted/30 px-3.5 py-3">
      <p className="text-[11px] uppercase tracking-widest text-muted-foreground font-semibold flex items-center gap-1.5">
        {Icon && <Icon className="h-3 w-3 flex-shrink-0" />}{label}
      </p>
      <div>{children}</div>
    </div>
  )
}

function Section({ icon: Icon, title, children, className="" }: {
  icon: React.ElementType; title: string; children: React.ReactNode; className?: string
}) {
  return (
    <div className={`mb-7 ${className}`}>
      <div className="flex items-center gap-2.5 mb-4">
        <div className="flex items-center justify-center h-7 w-7 rounded-lg bg-primary/10">
          <Icon className="h-4 w-4 text-primary" />
        </div>
        <h3 className="text-sm font-bold text-foreground tracking-tight">{title}</h3>
        <div className="flex-1 h-px bg-border ml-1" />
      </div>
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Export to print-ready HTML
// ---------------------------------------------------------------------------
function exportUser(form: UserForm, departments: Department[], allRoles: Role[], includeSalary: boolean) {
  const deptName = departments.find(d => String(d.id) === form.department_id)?.name ?? form.department_label ?? "—"
  const roleNames = allRoles.filter(r => form.roles.includes(r.id)).map(r => r.name).join(", ") || "—"

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Employee Profile — ${form.name}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:system-ui,sans-serif;background:#fff;color:#111;padding:32px;font-size:13px}
  h1{font-size:22px;font-weight:700;margin-bottom:2px}
  .subtitle{font-size:13px;color:#555}
  .header{display:flex;align-items:center;gap:20px;border-bottom:2px solid #111;padding-bottom:18px;margin-bottom:24px}
  .avatar{width:64px;height:64px;border-radius:50%;background:#e0e7ff;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800;color:#4f46e5;flex-shrink:0}
  .badge{display:inline-flex;align-items:center;padding:2px 10px;border-radius:99px;font-size:11px;font-weight:600;border:1px solid}
  .badge-active{background:#d1fae5;color:#065f46;border-color:#6ee7b7}
  .badge-inactive{background:#f3f4f6;color:#6b7280;border-color:#d1d5db}
  .section{margin-bottom:22px}
  .section-header{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#6b7280;border-bottom:1px solid #e5e7eb;padding-bottom:5px;margin-bottom:12px}
  .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px 20px}
  .grid-2{display:grid;grid-template-columns:repeat(2,1fr);gap:12px 20px}
  .field-label{font-size:11px;color:#9ca3af;margin-bottom:1px;text-transform:uppercase;letter-spacing:.04em}
  .field-value{font-size:13px;font-weight:500;color:#111}
  .days{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
  .day{padding:2px 10px;border-radius:99px;font-size:11px;font-weight:600;border:1px solid}
  .day-on{background:#ede9fe;color:#5b21b6;border-color:#c4b5fd}
  .day-off{background:#f9fafb;color:#9ca3af;border-color:#e5e7eb}
  table{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px}
  th,td{padding:6px 10px;border:1px solid #e5e7eb;text-align:left}
  th{background:#f9fafb;font-weight:600;color:#6b7280;text-transform:uppercase;font-size:11px}
  .footer{margin-top:32px;border-top:1px solid #e5e7eb;padding-top:12px;display:flex;justify-content:space-between;font-size:11px;color:#9ca3af}
  @media print{body{padding:16px}}
</style>
</head>
<body>
<div class="header">
  <div class="avatar">${initials(form.name||"?")}</div>
  <div style="flex:1">
    <h1>${form.name||"—"}</h1>
    <p class="subtitle">${form.position_label||"—"} · ${deptName}</p>
    <p class="subtitle">${form.email||""} ${form.phone ? "· "+form.phone : ""}</p>
  </div>
  <div style="text-align:right">
    <span class="badge ${form.is_active ? "badge-active" : "badge-inactive"}">${form.is_active ? "Active" : "Inactive"}</span>
    <p class="subtitle" style="margin-top:6px">ID: ${form.employee_id||"—"}</p>
  </div>
</div>
<div class="section">
  <div class="section-header">Personal Information</div>
  <div class="grid">
    <div><div class="field-label">Full Name</div><div class="field-value">${form.name||"—"}</div></div>
    <div><div class="field-label">Email</div><div class="field-value">${form.email||"—"}</div></div>
    <div><div class="field-label">Phone</div><div class="field-value">${form.phone||"—"}</div></div>
    <div><div class="field-label">Gender</div><div class="field-value">${form.gender||"—"}</div></div>
    <div><div class="field-label">Date of Birth</div><div class="field-value">${fmtDate(form.date_of_birth)||"—"}</div></div>
    <div><div class="field-label">National ID</div><div class="field-value">${form.national_id||"—"}</div></div>
    <div><div class="field-label">Address</div><div class="field-value">${form.address||"—"}</div></div>
    <div><div class="field-label">Emergency Contact</div><div class="field-value">${form.emergency_contact_name||"—"}</div></div>
    <div><div class="field-label">Emergency Phone</div><div class="field-value">${form.emergency_contact_phone||"—"}</div></div>
  </div>
</div>
<div class="section">
  <div class="section-header">Employment &amp; Compensation</div>
  <div class="grid">
    <div><div class="field-label">Department</div><div class="field-value">${deptName}</div></div>
    <div><div class="field-label">Position</div><div class="field-value">${form.position_label||"—"}</div></div>
    <div><div class="field-label">Hire Date</div><div class="field-value">${fmtDate(form.hire_date)||"—"}</div></div>
    <div><div class="field-label">Work Type</div><div class="field-value">${form.work_type||"—"}</div></div>
    <div><div class="field-label">Contract Type</div><div class="field-value">${form.contract_type||"—"}</div></div>
    <div><div class="field-label">Contract Period</div><div class="field-value">${fmtDate(form.contract_start_date)||"—"} → ${fmtDate(form.contract_end_date)||"open"}</div></div>
    ${includeSalary ? `<div><div class="field-label">Salary</div><div class="field-value">${form.salary ? Number(form.salary).toLocaleString()+" "+form.salary_currency+" / "+form.salary_period : "—"}</div></div>` : ""}
    <div><div class="field-label">Work Location</div><div class="field-value">${form.work_location||"—"}</div></div>
    ${form.notes ? '<div style="grid-column:span 2"><div class="field-label">Notes</div><div class="field-value">'+form.notes+'</div></div>' : ""}
  </div>
</div>
<div class="section">
  <div class="section-header">Work Schedule</div>
  <div class="grid-2" style="margin-bottom:10px">
    <div><div class="field-label">Shift</div><div class="field-value">${form.shift_type||"—"} (${form.work_start_time||"—"} – ${form.work_end_time||"—"})</div></div>
    <div><div class="field-label">Hours/Day</div><div class="field-value">${form.work_hours_per_day||"—"} hrs</div></div>
    <div><div class="field-label">Late Grace</div><div class="field-value">${form.late_allowance_minutes||"0"} min</div></div>
  </div>
  <div class="days">${DAY_KEYS.map((k,i)=>`<span class="day ${form.work_schedule?.[k]?.enabled?"day-on":"day-off"}">${DAYS[i]}</span>`).join("")}</div>
  <table>
    <thead><tr><th>Day</th><th>Start</th><th>End</th></tr></thead>
    <tbody>${DAY_KEYS.map((k,i)=>{const d=form.work_schedule?.[k];return d?.enabled?`<tr><td>${DAYS[i]}</td><td>${d.start}</td><td>${d.end}</td></tr>`:""}).join("")}</tbody>
  </table>
</div>
<div class="section">
  <div class="section-header">Access &amp; Roles</div>
  <div class="grid-2">
    <div><div class="field-label">Status</div><div class="field-value">${form.is_active?"Active":"Inactive"}</div></div>
    <div><div class="field-label">Roles</div><div class="field-value">${roleNames}</div></div>
    ${form.last_login_at ? '<div><div class="field-label">Last Login</div><div class="field-value">'+fmtDate(form.last_login_at)+'</div></div>' : ""}
    ${form.created_at    ? '<div><div class="field-label">Member Since</div><div class="field-value">'+fmtDate(form.created_at)+'</div></div>' : ""}
  </div>
</div>
<div class="footer">
  <span>Employee Profile — Confidential</span>
  <span>Generated ${new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"})}</span>
</div>
<script>window.onload=()=>window.print()</script>
</body>
</html>`

  const win = window.open("", "_blank", "width=900,height=700")
  if (win) { win.document.write(html); win.document.close() }
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------
export function UserFormModal({
  open, onClose, mode, userId, user,
  defaultDepartmentId, departments = [], roles = [], onSuccess,
}: UserFormModalProps) {
  const { hasAnyRole, hasAnyPermission } = useAuth()

  const isView = mode === "view"
  const isAdd  = mode === "add"
  const isEdit = mode === "edit"

  const [form, setForm]           = useState<UserForm>(emptyForm())
  const [errors, setErrors]       = useState<Record<string,string>>({})
  const [saving, setSaving]       = useState(false)
  const [fetchLoading, setFetchLoading] = useState(false)
  const [allRoles, setAllRoles]   = useState<Role[]>(roles)
  const [positions, setPositions] = useState<Position[]>([])
  const [filterDeptId, setFilterDeptId] = useState("")

  // Roles filtered to selected department:
  // - Dept-scoped roles only shown when dept matches the user's selected dept
  // - Global roles (no department) always shown
  // - Admin/super_admin roles only visible to admins and super_admins
  const canAssignPrivilegedRoles = hasAnyRole(["admin", "super_admin"])
  const visibleRoles        = allRoles.filter(r =>
    canAssignPrivilegedRoles || !["admin", "super_admin"].includes(r.slug ?? "")
  )
  const selectedDeptId    = form.department_id ? Number(form.department_id) : null
  const deptScopedRoles   = visibleRoles.filter(r => r.department_id && r.department_id === selectedDeptId)
  const globalRoles       = visibleRoles.filter(r => !r.department_id)
  const availableRoles    = selectedDeptId ? [...deptScopedRoles, ...globalRoles] : globalRoles

  useEffect(() => { if (roles.length) setAllRoles(roles) }, [roles])

  useEffect(() => {
    if (!open) return
    if (isAdd) {
      setForm({ ...emptyForm(), department_id: defaultDepartmentId ? String(defaultDepartmentId) : "" })
      setErrors({})
      loadLists()
      return
    }
    const id = userId ?? user?.id
    if (id) {
      setForm(emptyForm())
      setErrors({})
      loadUser(id)
      loadLists()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, userId])

  const loadLists = useCallback(async () => {
    try {
      const [rolesRes, posRes] = await Promise.all([rolesApi.getAll(), positionsApi.getAll()])
      if (rolesRes?.success) setAllRoles(rolesRes.data?.data ?? rolesRes.data ?? [])
      if (posRes?.success)  setPositions(posRes.data ?? [])
    } catch {}
  }, [])

  const loadUser = useCallback(async (id: number) => {
    setFetchLoading(true)
    try {
      const res = await usersApi.getById(id)
      if (res?.success && res.data) {
        const u = res.data
        setForm({
          id: u.id,
          name: u.name ?? "", email: u.email ?? "", password: "",
          employee_id: u.employee_id ?? "", phone: u.phone ?? "",
          gender: u.gender ?? "", date_of_birth: u.date_of_birth ?? "",
          address: u.address ?? "", national_id: u.national_id ?? "",
          emergency_contact_name:  u.emergency_contact_name  ?? "",
          emergency_contact_phone: u.emergency_contact_phone ?? "",
          department_id:    u.department_id != null ? String(u.department_id) : "",
          department_label: u.department ?? "",
          position_id:      u.position_id != null ? String(u.position_id) : "",
          position_label:   u.position ?? "",
          hire_date:              u.hire_date              ?? "",
          work_type:              u.work_type              ?? "full-time",
          contract_type:          u.contract_type          ?? "staff_fulltime",
          contract_start_date:    u.contract_start_date    ?? "",
          contract_end_date:      u.contract_end_date      ?? "",
          work_location:          u.work_location          ?? "",
          work_hours_per_day:     u.work_hours_per_day != null ? String(u.work_hours_per_day) : "8",
          shift_type:             u.shift_type             ?? "morning",
          work_start_time:        u.work_start_time        ?? "08:00",
          work_end_time:          u.work_end_time          ?? "17:00",
          late_allowance_minutes: u.late_allowance_minutes != null ? String(u.late_allowance_minutes) : "10",
          work_schedule:          (u.work_schedule && typeof u.work_schedule === 'object' && !Array.isArray(u.work_schedule))
                                    ? Object.fromEntries(DAY_KEYS.map(k => [k, {
                                        start:   u.work_schedule[k]?.start   ?? "08:00",
                                        end:     u.work_schedule[k]?.end     ?? "17:00",
                                        enabled: u.work_schedule[k]?.enabled ?? false,
                                      }]))
                                    : defaultSchedule(),
          salary:                 "",
          salary_currency:        "KHR",
          salary_period:          "monthly",
          notes:                  u.notes                  ?? "",
          is_active:              u.is_active              ?? true,
          roles:                  (u.roles ?? []).map((r:any) => r.id ?? r),
          last_login_at:          u.last_login_at,
          created_at:             u.created_at,
        })
        setFilterDeptId(u.department_id != null ? String(u.department_id) : "")
        setErrors({})
      }
    } catch {}
    finally { setFetchLoading(false) }
  }, [])

  const filteredPositions = filterDeptId
    ? positions.filter(p => !p.department_id || String(p.department_id) === filterDeptId)
    : positions

  // Admin-class accounts don't need department or check-in schedule
  const isAdminRole = allRoles.some(r =>
    form.roles.includes(r.id) &&
    (r.slug === "admin" || r.slug === "super_admin")
  )

  function set<K extends keyof UserForm>(key:K, value:UserForm[K]) {
    setForm(f => ({ ...f, [key]: value }))
    setErrors(e => { const n={...e}; delete n[key as string]; return n })
  }

  function validate(): boolean {
    const e: Record<string,string> = {}
    if (!form.name.trim())  e.name  = "Name is required"
    if (!form.email.trim()) e.email = "Email is required"
    if (isAdd && !form.password.trim()) e.password = "Password is required"
    if (!form.date_of_birth) e.date_of_birth = "Date of birth is required"
    if (form.roles.length === 0) e.roles = "At least one role is required"
    setErrors(e); return Object.keys(e).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); if (!validate()) return
    setSaving(true)
    try {
      const payload: Record<string,unknown> = {
        name: form.name, email: form.email,
        employee_id: form.employee_id || undefined, phone: form.phone || undefined,
        gender: form.gender || undefined, date_of_birth: form.date_of_birth || undefined,
        address: form.address || undefined, national_id: form.national_id || undefined,
        emergency_contact_name:  form.emergency_contact_name  || undefined,
        emergency_contact_phone: form.emergency_contact_phone || undefined,
        department_id: form.department_id ? Number(form.department_id) : null,
        position_id:   form.position_id   ? Number(form.position_id)   : null,
        hire_date: form.hire_date || undefined, work_type: form.work_type || undefined,
        contract_type: form.contract_type || undefined,
        contract_start_date: form.contract_start_date || undefined,
        contract_end_date:   form.contract_end_date   || undefined,
        work_location: form.work_location || undefined,
        work_hours_per_day: form.work_hours_per_day ? Number(form.work_hours_per_day) : undefined,
        shift_type: form.shift_type || undefined,
        work_start_time: form.work_start_time || undefined,
        work_end_time:   form.work_end_time   || undefined,
        late_allowance_minutes: form.late_allowance_minutes !== "" ? Number(form.late_allowance_minutes) : 0,
        work_schedule: form.work_schedule,
        notes: form.notes || undefined, is_active: form.is_active, roles: form.roles,
      }
      if (form.password) payload.password = form.password
      const resolvedId = userId ?? form.id
      const res = isAdd ? await usersApi.create(payload as any) : await usersApi.update(resolvedId!, payload as any)
      if (res?.success) {
        onSuccess()
      } else {
        const msg = res?.message || "An error occurred"
        if (res?.errors) {
          const mapped: Record<string,string> = {}
          Object.entries(res.errors).forEach(([k,v]) => { mapped[k] = Array.isArray(v) ? (v[0] as string) : String(v) })
          setErrors(mapped)
        } else {
          setErrors({ general: msg })
        }
      }
    } catch (err:any) {
      setErrors({ general: err?.message || "Network error" })
    } finally { setSaving(false) }
  }

  const avatarCls = isView ? "bg-emerald-100 text-emerald-700"
    : isEdit ? "bg-amber-100 text-amber-700"
    : "bg-sky-100 text-sky-700"

  const deptName = departments.find(d => String(d.id) === form.department_id)?.name ?? form.department_label ?? ""

  // ---------------------------------------------------------------------------
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="max-w-6xl w-[95vw] h-[92vh] flex flex-col gap-0 p-0 overflow-hidden rounded-xl">
        <DialogTitle className="sr-only">
          {mode === "view" ? "View User" : mode === "add" ? "Add User" : "Edit User"}
        </DialogTitle>

        {/* Profile Header */}
        <div className="flex-shrink-0 bg-gradient-to-r from-muted/60 to-muted/20 border-b px-6 py-5">
          <div className="flex items-center gap-4">
            <div className={`h-14 w-14 rounded-full flex items-center justify-center text-lg font-bold flex-shrink-0 ring-4 ring-background shadow-sm ${avatarCls}`}>
              {fetchLoading
                ? <Loader2 className="h-5 w-5 animate-spin" />
                : initials(form.name || (isAdd ? "N U" : "?"))
              }
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-bold leading-tight truncate">
                {form.name || (isAdd ? "New Employee" : "—")}
              </h2>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                {form.position_label && <span className="text-xs text-muted-foreground">{form.position_label}</span>}
                {deptName && (
                  <>
                    <span className="text-xs text-muted-foreground">·</span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1"><Building2 className="h-3 w-3" />{deptName}</span>
                  </>
                )}
                {form.employee_id && (
                  <>
                    <span className="text-xs text-muted-foreground">·</span>
                    <span className="text-xs text-muted-foreground font-mono">{form.employee_id}</span>
                  </>
                )}
              </div>
              {form.email && (
                <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                  <Mail className="h-3 w-3" />{form.email}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Badge variant={form.is_active ? "default" : "secondary"}
                className={form.is_active ? "text-xs bg-emerald-100 text-emerald-700 border border-emerald-200 hover:bg-emerald-100" : "text-xs"}>
                {form.is_active ? "Active" : "Inactive"}
              </Badge>
              {isView && !fetchLoading && (
                <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs"
                  onClick={() => exportUser(form, departments, allRoles, false)}>
                  <Download className="h-3.5 w-3.5" /> Export PDF
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Body */}
        {fetchLoading ? (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : isView ? (
          <div className="flex-1 overflow-y-auto px-7 py-6">

            <Section icon={User} title="Personal Information">
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                <Field label="Full Name"><Val v={form.name} /></Field>
                <Field label="Email"><Val v={form.email} /></Field>
                <Field icon={Phone} label="Phone"><Val v={form.phone} /></Field>
                <Field label="Gender"><Val v={form.gender} /></Field>
                <Field icon={Calendar} label="Date of Birth"><Val v={fmtDate(form.date_of_birth)} /></Field>
                <Field icon={Fingerprint} label="National ID"><Val v={form.national_id} /></Field>
                <Field icon={MapPin} label="Address"><Val v={form.address} /></Field>
                <Field label="Emergency Contact"><Val v={form.emergency_contact_name} /></Field>
                <Field icon={Phone} label="Emergency Phone"><Val v={form.emergency_contact_phone} /></Field>
              </div>
            </Section>

            <Section icon={Briefcase} title="Employment & Compensation">
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                <Field icon={Building2} label="Department"><Val v={deptName} /></Field>
                <Field label="Position"><Val v={form.position_label} /></Field>
                <Field icon={Calendar} label="Hire Date"><Val v={fmtDate(form.hire_date)} /></Field>
                <Field label="Work Type"><Val v={form.work_type} /></Field>
                <Field label="Contract Type"><Val v={form.contract_type} /></Field>
                <Field label="Contract Start"><Val v={fmtDate(form.contract_start_date)} /></Field>
                <Field label="Contract End"><Val v={fmtDate(form.contract_end_date)} /></Field>
                {form.notes && <Field icon={AlertCircle} label="Notes"><Val v={form.notes} /></Field>}
              </div>
            </Section>

            <Section icon={Clock} title="Work Schedule">
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 mb-4">
                <Field label="Work Location"><Val v={form.work_location} /></Field>
                <Field label="Hours / Day"><Val v={form.work_hours_per_day ? `${form.work_hours_per_day} hrs` : undefined} /></Field>
                <Field label="Shift"><Val v={form.shift_type} /></Field>
                <Field label="Start Time"><Val v={form.work_start_time} /></Field>
                <Field label="End Time"><Val v={form.work_end_time} /></Field>
                <Field label="Late Grace"><Val v={form.late_allowance_minutes ? `${form.late_allowance_minutes} min` : "0 min"} /></Field>
              </div>
              <div className="flex gap-2 mb-4">
                {DAY_KEYS.map((key,i) => {
                  const on = form.work_schedule?.[key]?.enabled ?? false
                  return (
                    <span key={key} className={`px-3 py-1 rounded-full text-xs font-semibold border ${on ? "bg-primary/10 text-primary border-primary/30" : "bg-muted text-muted-foreground border-border"}`}>
                      {DAYS[i]}
                    </span>
                  )
                })}
              </div>
              {Object.values(form.work_schedule ?? {}).some(d => d.enabled) && (
                <div className="rounded-lg border overflow-hidden">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-muted/50 border-b">
                        <th className="px-3 py-2 text-left font-semibold text-muted-foreground uppercase tracking-wide text-[11px]">Day</th>
                        <th className="px-3 py-2 text-left font-semibold text-muted-foreground uppercase tracking-wide text-[11px]">Start</th>
                        <th className="px-3 py-2 text-left font-semibold text-muted-foreground uppercase tracking-wide text-[11px]">End</th>
                      </tr>
                    </thead>
                    <tbody>
                      {DAY_KEYS.map((key,i) => {
                        const d = form.work_schedule?.[key]
                        if (!d?.enabled) return null
                        return (
                          <tr key={key} className="border-t">
                            <td className="px-3 py-2 font-medium">{DAYS[i]}</td>
                            <td className="px-3 py-2 text-muted-foreground">{d.start}</td>
                            <td className="px-3 py-2 text-muted-foreground">{d.end}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>

            <Section icon={ShieldCheck} title="Access & Security">
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 mb-4">
                <Field label="Account Status">
                  <Badge variant={form.is_active ? "default" : "secondary"} className={`text-xs ${form.is_active ? "bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-100" : ""}`}>
                    {form.is_active ? "Active" : "Inactive"}
                  </Badge>
                </Field>
                {form.last_login_at && <Field icon={Calendar} label="Last Login"><Val v={fmtDate(form.last_login_at)} /></Field>}
                {form.created_at    && <Field icon={Calendar} label="Member Since"><Val v={fmtDate(form.created_at)} /></Field>}
              </div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium mb-2">Assigned Roles</p>
              {form.roles.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">No roles assigned</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {allRoles.filter(r => form.roles.includes(r.id)).map(r => (
                    <Badge key={r.id} variant="outline" className="text-xs gap-1">
                      <CheckCircle className="h-3 w-3 text-emerald-500" />{r.name}
                    </Badge>
                  ))}
                </div>
              )}
            </Section>
          </div>

        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            {errors.general && (
              <div className="mx-6 mt-3 flex-shrink-0 px-3 py-2 rounded-md bg-destructive/10 text-destructive text-xs flex items-center gap-2">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />{errors.general}
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-7 py-6">

              <Section icon={User} title="Personal Information">
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-4">
                  <div className="space-y-1">
                    <Label htmlFor="uf-name" className="text-xs">Full Name <span className="text-destructive">*</span></Label>
                    <Input id="uf-name" value={form.name} onChange={e=>set("name",e.target.value)} placeholder="Jane Smith" className="h-8 text-sm" />
                    {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-email" className="text-xs">Email <span className="text-destructive">*</span></Label>
                    <Input id="uf-email" type="email" value={form.email} onChange={e=>set("email",e.target.value)} placeholder="jane@company.com" className="h-8 text-sm" />
                    {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-employee-id" className="text-xs">Employee ID</Label>
                    <Input id="uf-employee-id" value={form.employee_id} onChange={e=>set("employee_id",e.target.value)} placeholder="EMP-001" className="h-8 text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-phone" className="text-xs">Phone</Label>
                    <Input id="uf-phone" value={form.phone} onChange={e=>set("phone",e.target.value)} placeholder="+855 12 345 678" className="h-8 text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-gender" className="text-xs">Gender</Label>
                    <Select value={form.gender||"none"} onValueChange={v=>set("gender",v==="none"?"":v)}>
                      <SelectTrigger id="uf-gender" className="h-8 text-sm"><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">— not specified —</SelectItem>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-dob" className="text-xs">Date of Birth <span className="text-destructive">*</span></Label>
                    <Input id="uf-dob" type="date" value={form.date_of_birth} onChange={e=>set("date_of_birth",e.target.value)} className="h-8 text-sm" />
                    {errors.date_of_birth && <p className="text-xs text-destructive">{errors.date_of_birth}</p>}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-national-id" className="text-xs">National ID</Label>
                    <Input id="uf-national-id" value={form.national_id} onChange={e=>set("national_id",e.target.value)} className="h-8 text-sm" />
                  </div>
                  <div className="space-y-1 col-span-full">
                    <Label htmlFor="uf-address" className="text-xs">Address</Label>
                    <Input id="uf-address" value={form.address} onChange={e=>set("address",e.target.value)} className="h-8 text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-ec-name" className="text-xs">Emergency Contact</Label>
                    <Input id="uf-ec-name" value={form.emergency_contact_name} onChange={e=>set("emergency_contact_name",e.target.value)} placeholder="Name" className="h-8 text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-ec-phone" className="text-xs">Emergency Phone</Label>
                    <Input id="uf-ec-phone" value={form.emergency_contact_phone} onChange={e=>set("emergency_contact_phone",e.target.value)} placeholder="+855 12 345 678" className="h-8 text-sm" />
                  </div>
                </div>
              </Section>

              <Section icon={Briefcase} title="Employment & Compensation">
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-4">
                  {!isAdminRole && (
                  <div className="space-y-1">
                    <Label htmlFor="uf-department" className="text-xs">Department</Label>
                    <Select value={form.department_id||"none"} onValueChange={v=>{ const val=v==="none"?"":v; set("department_id",val); setFilterDeptId(val); set("position_id","") }}>
                      <SelectTrigger id="uf-department" className="h-8 text-sm"><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">— none —</SelectItem>
                        {departments.map(d=><SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  )}
                  <div className="space-y-1">
                    <Label htmlFor="uf-position" className="text-xs">Position</Label>
                    <Select value={form.position_id||"none"} onValueChange={v=>set("position_id",v==="none"?"":v)}>
                      <SelectTrigger id="uf-position" className="h-8 text-sm"><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">— none —</SelectItem>
                        {filteredPositions.map(p=><SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-hire-date" className="text-xs">Hire Date</Label>
                    <Input id="uf-hire-date" type="date" value={form.hire_date} onChange={e=>set("hire_date",e.target.value)} className="h-8 text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-work-type" className="text-xs">Work Type</Label>
                    <Select value={form.work_type||"full-time"} onValueChange={v=>set("work_type",v)}>
                      <SelectTrigger id="uf-work-type" className="h-8 text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="full-time">Full-time</SelectItem>
                        <SelectItem value="part-time">Part-time</SelectItem>
                        <SelectItem value="remote">Remote</SelectItem>
                        <SelectItem value="hybrid">Hybrid</SelectItem>
                        <SelectItem value="freelance">Freelance</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-contract-type" className="text-xs">Contract Type</Label>
                    <Select value={form.contract_type||"staff_fulltime"} onValueChange={v=>set("contract_type",v)}>
                      <SelectTrigger id="uf-contract-type" className="h-8 text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="staff_fulltime">Full-time Staff</SelectItem>
                        <SelectItem value="staff_parttime">Part-time Staff</SelectItem>
                        <SelectItem value="staff_probation">Staff Probation</SelectItem>
                        <SelectItem value="intern_probation">Intern Probation</SelectItem>
                        <SelectItem value="intern_weekly">Intern (Weekly)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-cs-date" className="text-xs">Contract Start</Label>
                    <Input id="uf-cs-date" type="date" value={form.contract_start_date} onChange={e=>set("contract_start_date",e.target.value)} className="h-8 text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-ce-date" className="text-xs">Contract End</Label>
                    <Input id="uf-ce-date" type="date" value={form.contract_end_date} onChange={e=>set("contract_end_date",e.target.value)} className="h-8 text-sm" />
                  </div>
                  {false && (
                    <>
                      <div className="space-y-1">
                        <Label htmlFor="uf-salary" className="text-xs">Salary</Label>
                        <Input id="uf-salary" type="number" value={form.salary} onChange={e=>set("salary",e.target.value)} placeholder="0" className="h-8 text-sm" />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="uf-currency" className="text-xs">Currency</Label>
                        <Select value={form.salary_currency||"KHR"} onValueChange={v=>set("salary_currency",v)}>
                          <SelectTrigger id="uf-currency" className="h-8 text-sm"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="KHR">KHR — Riel</SelectItem>
                            <SelectItem value="USD">USD — Dollar</SelectItem>
                            <SelectItem value="THB">THB — Baht</SelectItem>
                            <SelectItem value="EUR">EUR — Euro</SelectItem>
                            <SelectItem value="GBP">GBP — Pound</SelectItem>
                            <SelectItem value="CNY">CNY — Yuan</SelectItem>
                            <SelectItem value="SGD">SGD — SGD</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="uf-pay-period" className="text-xs">Pay Period</Label>
                        <Select value={form.salary_period||"monthly"} onValueChange={v=>set("salary_period",v)}>
                          <SelectTrigger id="uf-pay-period" className="h-8 text-sm"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="hourly">Hourly</SelectItem>
                            <SelectItem value="daily">Daily</SelectItem>
                            <SelectItem value="monthly">Monthly</SelectItem>
                            <SelectItem value="annual">Annual</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </>
                  )}
                  <div className="space-y-1 col-span-full">
                    <Label htmlFor="uf-notes" className="text-xs">Notes</Label>
                    <Input id="uf-notes" value={form.notes} onChange={e=>set("notes",e.target.value)} placeholder="Optional notes" className="h-8 text-sm" />
                  </div>
                </div>
              </Section>

              {!isAdminRole && <Section icon={Clock} title="Work Schedule">
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-4 mb-4">
                  <div className="space-y-1">
                    <Label htmlFor="uf-work-location" className="text-xs">Work Location</Label>
                    <Input id="uf-work-location" value={form.work_location} onChange={e=>set("work_location",e.target.value)} placeholder="e.g. HQ, Tower A" className="h-8 text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-hours-day" className="text-xs">Hours / Day</Label>
                    <Input id="uf-hours-day" type="number" min={1} max={24} value={form.work_hours_per_day} onChange={e=>set("work_hours_per_day",e.target.value)} className="h-8 text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-shift-type" className="text-xs">Shift Type</Label>
                    <Select value={form.shift_type||"morning"} onValueChange={v=>{ set("shift_type",v); if(v==="morning"){set("work_start_time","08:00");set("work_end_time","17:00")} if(v==="afternoon"){set("work_start_time","13:00");set("work_end_time","22:00")} if(v==="flexible"){set("work_start_time","07:00");set("work_end_time","19:00")} }}>
                      <SelectTrigger id="uf-shift-type" className="h-8 text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="morning">Morning</SelectItem>
                        <SelectItem value="afternoon">Afternoon</SelectItem>
                        <SelectItem value="flexible">Flexible</SelectItem>
                        <SelectItem value="custom">Custom</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-start-time" className="text-xs">Start Time</Label>
                    <Input id="uf-start-time" type="time" value={form.work_start_time} onChange={e=>set("work_start_time",e.target.value)} className="h-8 text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-end-time" className="text-xs">End Time</Label>
                    <Input id="uf-end-time" type="time" value={form.work_end_time} onChange={e=>set("work_end_time",e.target.value)} className="h-8 text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uf-late-mins" className="text-xs">Late Grace (min)</Label>
                    <Input id="uf-late-mins" type="number" min={0} max={120} step={5}
                      value={form.late_allowance_minutes}
                      onChange={e=>set("late_allowance_minutes",e.target.value)}
                      className="h-8 text-sm" placeholder="0" />
                  </div>
                </div>
                <div className="flex gap-2 flex-wrap mb-3">
                  {DAY_KEYS.map((key,i) => {
                    const en = form.work_schedule?.[key]?.enabled ?? false
                    return (
                      <button key={key} type="button"
                        onClick={() => {
                          const cur = form.work_schedule?.[key] ?? { start: form.work_start_time, end: form.work_end_time, enabled: false }
                          set("work_schedule", { ...form.work_schedule, [key]: { ...cur, enabled: !cur.enabled } })
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${en ? "bg-primary/10 text-primary border-primary/30 shadow-sm" : "bg-muted text-muted-foreground border-border hover:bg-muted/70"}`}
                      >{DAYS[i]}</button>
                    )
                  })}
                </div>
                <div className="rounded-lg border overflow-hidden">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-muted/50 border-b">
                        <th className="px-3 py-2 text-left font-semibold text-muted-foreground uppercase tracking-wide text-[11px]">Day</th>
                        <th className="px-3 py-2 text-left font-semibold text-muted-foreground uppercase tracking-wide text-[11px]">Start</th>
                        <th className="px-3 py-2 text-left font-semibold text-muted-foreground uppercase tracking-wide text-[11px]">End</th>
                        <th className="px-3 py-2 text-center font-semibold text-muted-foreground uppercase tracking-wide text-[11px]">Active</th>
                      </tr>
                    </thead>
                    <tbody>
                      {DAY_KEYS.map((key,i) => {
                        const day = form.work_schedule?.[key] ?? { start:"08:00", end:"17:00", enabled:false }
                        return (
                          <tr key={key} className="border-t">
                            <td className="px-3 py-1.5 font-medium">{DAYS[i]}</td>
                            <td className="px-3 py-1">
                              <Input type="time" value={day.start ?? ""} className="h-7 text-xs w-24"
                                onChange={e=>set("work_schedule",{...form.work_schedule,[key]:{...day,start:e.target.value}})} />
                            </td>
                            <td className="px-3 py-1">
                              <Input type="time" value={day.end ?? ""} className="h-7 text-xs w-24"
                                onChange={e=>set("work_schedule",{...form.work_schedule,[key]:{...day,end:e.target.value}})} />
                            </td>
                            <td className="px-3 py-1 text-center">
                              <Switch checked={day.enabled} onCheckedChange={v=>set("work_schedule",{...form.work_schedule,[key]:{...day,enabled:v}})} />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </Section>}

              <Section icon={ShieldCheck} title="Access & Security" className="mb-2">
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-4 mb-4">
                  {isAdd && (
                    <div className="space-y-1">
                      <Label htmlFor="uf-password" className="text-xs">Password <span className="text-destructive">*</span></Label>
                      <Input id="uf-password" type="password" value={form.password} onChange={e=>set("password",e.target.value)} placeholder="Min. 8 characters" className="h-8 text-sm" />
                      {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
                    </div>
                  )}
                  {isEdit && (
                    <div className="space-y-1">
                      <Label htmlFor="uf-password" className="text-xs">New Password <span className="text-muted-foreground text-[10px]">(optional)</span></Label>
                      <Input id="uf-password" type="password" value={form.password} onChange={e=>set("password",e.target.value)} placeholder="Leave blank to keep" className="h-8 text-sm" />
                    </div>
                  )}
                  <div className={`flex items-center justify-between rounded-lg border px-3 py-2 col-span-2`}>
                    <div>
                      <p className="text-sm font-medium">Account Active</p>
                      <p className="text-xs text-muted-foreground">User can log in when enabled</p>
                    </div>
                    <Switch checked={form.is_active} onCheckedChange={v=>set("is_active",v)} />
                  </div>
                </div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium mb-2">Roles</p>
                {!form.department_id && (
                  <p className="text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2 mb-3">
                    Select a department above to see department-specific roles. Global roles are always available.
                  </p>
                )}
                {deptScopedRoles.length > 0 && (
                  <p className="text-[10px] uppercase tracking-widest text-blue-600 dark:text-blue-400 font-semibold mb-1.5">{departments.find(d => d.id === selectedDeptId)?.name ?? "Department"} Roles</p>
                )}
                <div className="grid grid-cols-3 gap-2">
                  {deptScopedRoles.map(role => {
                    const checked = form.roles.includes(role.id)
                    return (
                      <label key={role.id}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 cursor-pointer transition-all ${checked ? "border-blue-400/50 bg-blue-50/50 dark:bg-blue-950/20" : "hover:bg-muted/50"}`}>
                        <input type="checkbox" checked={checked}
                          onChange={() => set("roles", checked ? form.roles.filter(id=>id!==role.id) : [...form.roles, role.id])}
                          className="rounded border-border" />
                        {checked
                          ? <CheckCircle className="h-3.5 w-3.5 text-blue-500 flex-shrink-0" />
                          : <XCircle    className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />}
                        <span className="text-sm font-medium">{role.name}</span>
                      </label>
                    )
                  })}
                </div>
                {deptScopedRoles.length > 0 && globalRoles.length > 0 && (
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-1.5 mt-3">Global Roles</p>
                )}
                <div className={`grid grid-cols-3 gap-2 ${deptScopedRoles.length > 0 ? "mt-1" : ""}`}>
                  {globalRoles.map(role => {
                    const checked = form.roles.includes(role.id)
                    return (
                      <label key={role.id}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 cursor-pointer transition-all ${checked ? "border-primary/40 bg-primary/5" : "hover:bg-muted/50"}`}>
                        <input type="checkbox" checked={checked}
                          onChange={() => set("roles", checked ? form.roles.filter(id=>id!==role.id) : [...form.roles, role.id])}
                          className="rounded border-border" />
                        {checked
                          ? <CheckCircle className="h-3.5 w-3.5 text-emerald-500 flex-shrink-0" />
                          : <XCircle    className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />}
                        <span className="text-sm font-medium">{role.name}</span>
                      </label>
                    )
                  })}
                </div>
                {errors.roles && <p className="mt-2 text-xs text-destructive">{errors.roles}</p>}
              </Section>

            </div>

            <div className="px-6 py-4 border-t flex-shrink-0 flex items-center justify-between bg-background">
              <p className="text-xs text-muted-foreground">
                {isAdd ? "Fields marked * are required" : `Editing: ${form.name || "user"}`}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" type="button" onClick={onClose} disabled={saving}>Cancel</Button>
                <Button type="submit" disabled={saving} className="min-w-[120px]">
                  {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
                  {isAdd ? "Create Employee" : "Save Changes"}
                </Button>
              </div>
            </div>
          </form>
        )}

        {isView && !fetchLoading && (
          <div className="px-6 py-4 border-t flex-shrink-0 flex justify-between items-center bg-background">
            <p className="text-xs text-muted-foreground">
              {form.created_at ? `Member since ${fmtDate(form.created_at)}` : ""}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => exportUser(form, departments, allRoles, false)} className="gap-1.5">
                <Download className="h-4 w-4" /> Export PDF
              </Button>
              <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
            </div>
          </div>
        )}

      </DialogContent>
    </Dialog>
  )
}