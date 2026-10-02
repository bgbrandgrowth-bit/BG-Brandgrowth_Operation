"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Plus, Shield, Edit2, Trash2, Copy, Users, Lock,
  ChevronRight, Loader2, Save, Search, RefreshCw,
  CheckSquare2, Square,
} from "lucide-react"
import { useState, useEffect, useRef, useMemo, type ElementType } from "react"
import { rolesApi, permissionsApi } from "@/lib/admin-api"
import { PageSkeleton } from "@/components/ui/skeleton-loader"
import { ROLES_CACHE_TTL_MS, getRolesCache, setRolesCache } from "@/lib/admin-cache"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { RoleFormModal } from "@/components/admin/role-form-modal"
import { DeleteConfirmDialog } from "@/components/admin/delete-confirm-dialog"
import { cn } from "@/lib/utils"

// ─── Types ────────────────────────────────────────────────────────────────────

interface Permission {
  id: number
  name: string
  slug: string
  module: string
}

interface PermissionGroup {
  module: string
  name?: string
  permissions: Permission[]
}

interface Role {
  id: number
  name: string
  slug: string
  description?: string
  color?: string
  is_active: boolean
  users_count: number
  permissions_count: number
  permissions?: Permission[]
  department_id?: number | null
  department?: { id: number; name: string; slug: string } | null
}

// ─── Constants ────────────────────────────────────────────────────────────────

const SYSTEM_ROLES = ['admin', 'super_admin', 'manager', 'employee', 'client']

/**
 * Human-readable display names for each module / permission group.
 * Keys must match the `module` field returned by the backend.
 */
const MODULE_DISPLAY_NAMES: Record<string, string> = {
  admin:         'Admin & Settings',
  client_portal: 'Client Portal',
  crm:           'CRM',
  dashboard:     'Dashboard',
  'dev-ai':      'Dev / AI',
  finance:       'Finance',
  'it-support':  'IT Support',
  insights:      'Insights & Analytics',
  people:        'People / HR',
  reports:       'Reports',
  studio:        'Content Studio',
  training:      'Training',
  users:         'Users & Access',
  work:          'Work & Delivery',
}

/**
 * Visual accent colours per module (Tailwind utility suffix used in className).
 */
const MODULE_ACCENT: Record<string, string> = {
  admin:         'bg-slate-500',
  client_portal: 'bg-purple-500',
  crm:           'bg-sky-500',
  dashboard:     'bg-blue-500',
  'dev-ai':      'bg-indigo-500',
  finance:       'bg-emerald-600',
  'it-support':  'bg-orange-500',
  insights:      'bg-teal-500',
  people:        'bg-rose-500',
  reports:       'bg-amber-500',
  studio:        'bg-pink-500',
  training:      'bg-lime-600',
  users:         'bg-violet-500',
  work:          'bg-cyan-600',
}

/**
 * Preferred display order for the module groups themselves.
 * Lower number = shown first. Any module not listed is shown last alphabetically.
 */
const MODULE_ORDER: Record<string, number> = {
  dashboard:     1,
  users:         2,
  people:        3,
  crm:           4,
  work:          5,
  finance:       6,
  studio:        7,
  training:      8,
  reports:       9,
  insights:      10,
  'dev-ai':      11,
  'it-support':  12,
  client_portal: 13,
  admin:         14,
}

/**
 * Controls the display order of permissions within each module group.
 * Permissions are grouped by page/route so admins can reason about access clearly.
 * Any slug not listed gets sort index 999 (shown last).
 */
const PERM_SORT_ORDER: Record<string, number> = {
  // ── Dashboard ─────────────────────────────────────────────────────
  'dashboard.view':            10,
  // ── Users ─────────────────────────────────────────────────────────
  'users.view':                10,
  'users.create':              11,
  'users.edit':                12,
  'users.delete':              13,
  'users.roles':               14,
  'users.department':          15,
  // ── People / HR ───────────────────────────────────────────────────
  'attendance.view':           10,
  'attendance.manage':         11,
  'leave.view':                20,
  'leave.create':              21,
  'leave.approve':             22,
  'holidays.manage':           30,
  'people.reports.view':       40,
  'people.reports.export':     41,
  // ── CRM ───────────────────────────────────────────────────────────
  'crm.clients.view':          10,
  'crm.clients.manage':        11,
  'crm.leads.view':            20,
  'crm.leads.manage':          21,
  'crm.contracts.view':        30,
  'crm.contracts.manage':      31,
  'crm.billing.view':          40,
  'crm.billing.manage':        41,
  'crm.commission.view':       50,
  'crm.commission.manage':     51,
  // ── Work / Delivery ───────────────────────────────────────────────
  'work.myday':                  5,
  'work.contracts.view':        10,
  'work.contracts.manage':      11,
  'work.milestones.view':       12,
  'work.milestones.manage':     13,
  'work.inbox.view':            14,
  'work.inbox.manage':          15,
  'work.tasks.view':            20,
  'work.tasks.create':          21,
  'work.tasks.manage':          22,
  'work.tasks.delete':          23,
  'work.deliver.view':          30,
  'work.deliver.manage':        31,
  'work.approve':               40,
  'work.strategy.view':         50,
  'work.strategy.manage':       51,
  'work.projects.view':         60,
  'work.projects.create':       61,
  'work.projects.manage':       62,
  'work.recycle-bin':           70,
  'work.comments':              80,
  'work.timelogs':              81,
  'work.attachments':           82,
  // ── Finance ───────────────────────────────────────────────────────
  'finance.dashboard.view':    10,
  'finance.income.view':       20,
  'finance.expense.view':      30,
  'finance.receivables.view':  40,
  'finance.payables.view':     50,
  'finance.categories.manage': 60,
  'finance.reports.view':      70,
  // ── Finance (write actions) ────────────────────────────────────────
  'finance.income.create':     25,
  'finance.income.edit':       26,
  'finance.income.delete':     27,
  'finance.expense.create':    35,
  'finance.expense.edit':      36,
  'finance.expense.delete':    37,
  'finance.payables.edit':     55,
  'finance.reports.generate':  75,
  'finance.reports.finalize':  76,
  'finance.reports.approve':   77,
  // ── Studio ────────────────────────────────────────────────────────
  'studio.view':              10,
  'studio.create':            11,
  'studio.manage':            12,
  'studio.publish':           13,
  'studio.delete':            14,
  'studio.script-lab':        20,
  'studio.calendar.manage':   30,
  'studio.assets.manage':     40,
  'studio.productions.view':  50,
  'studio.productions.manage':51,
  'studio.analytics.view':    60,
  // ── Training ──────────────────────────────────────────────────────
  'training.view':               10,
  'training.manage':             11,
  'training.enroll':             20,
  'training.knowledge.share':    30,
  'training.consulting.view':    40,
  'training.consulting.manage':  41,
  // ── Reports ───────────────────────────────────────────────────────
  'reports.view':             10,
  'reports.export':           11,
  // ── Insights ──────────────────────────────────────────────────────
  'insights.view':            10,
  // ── Dev-AI ────────────────────────────────────────────────────────
  'dev-ai.view':              10,
  'dev-ai.projects.view':     20,
  'dev-ai.projects.manage':   21,
  'dev-ai.tasks.view':        30,
  'dev-ai.tasks.manage':      31,
  'dev-ai.lab':               40,
  'dev-ai.research':          41,
  // ── IT Support ────────────────────────────────────────────────────
  'it-support.view':          10,
  'it-support.manage':        11,
  // ── Admin ─────────────────────────────────────────────────────────
  'admin.settings.view':         10,
  'admin.settings.manage':       11,
  'admin.audit.view':            20,
  'admin.hr-dashboard.view':     25,
  'admin.contracts.view':        30,
  'admin.contracts.manage':      31,
  'admin.services.view':         40,
  'admin.services.manage':       41,
  'admin.credit.view':           42,
  'admin.credit.manage':         43,
  'admin.templates.view':        50,
  'admin.templates.manage':      51,
  'admin.reminders.view':        60,
  'admin.reminders.manage':      61,
  'admin.notifications.view':    70,
  'admin.notifications.manage':  71,
  'admin.knowledge.view':        80,
  'admin.knowledge.manage':      81,
  // ── Client Portal ─────────────────────────────────────────────────
  'portal.dashboard.view':    10,
  'portal.contracts.view':    20,
  'portal.documents.download':21,
  'portal.invoices.view':     30,
  'portal.projects.view':     40,
  'portal.reports.view':      50,
  'portal.support.create':    60,
  'portal.notifications.view':70,
}

// Single lookup combining all sort orders
const ALL_SORT_ORDER: Record<string, number> = { ...PERM_SORT_ORDER }

const ROLE_COLORS: Record<string, { bg: string; text: string; ring: string; dot: string; iconBg: string; iconText: string }> = {
  admin:              { bg: 'bg-red-50 dark:bg-red-950/30',       text: 'text-red-700 dark:text-red-400',       ring: 'ring-red-200 dark:ring-red-800',       dot: 'bg-red-500',    iconBg: 'bg-red-500',    iconText: 'text-white' },
  super_admin:        { bg: 'bg-red-50 dark:bg-red-950/30',       text: 'text-red-700 dark:text-red-400',       ring: 'ring-red-200 dark:ring-red-800',       dot: 'bg-red-500',    iconBg: 'bg-red-600',    iconText: 'text-white' },
  manager:            { bg: 'bg-orange-50 dark:bg-orange-950/30', text: 'text-orange-700 dark:text-orange-400', ring: 'ring-orange-200 dark:ring-orange-800', dot: 'bg-orange-500', iconBg: 'bg-orange-500', iconText: 'text-white' },
  employee:           { bg: 'bg-blue-50 dark:bg-blue-950/30',     text: 'text-blue-700 dark:text-blue-400',     ring: 'ring-blue-200 dark:ring-blue-800',     dot: 'bg-blue-500',   iconBg: 'bg-blue-500',   iconText: 'text-white' },
  client:             { bg: 'bg-purple-50 dark:bg-purple-950/30', text: 'text-purple-700 dark:text-purple-400', ring: 'ring-purple-200 dark:ring-purple-800', dot: 'bg-purple-500', iconBg: 'bg-purple-500', iconText: 'text-white' },
  crm_staff:          { bg: 'bg-sky-50 dark:bg-sky-950/30',       text: 'text-sky-700 dark:text-sky-400',       ring: 'ring-sky-200 dark:ring-sky-800',       dot: 'bg-sky-400',    iconBg: 'bg-sky-400',    iconText: 'text-white' },
  crm_manager:        { bg: 'bg-sky-100 dark:bg-sky-900/40',      text: 'text-sky-800 dark:text-sky-300',       ring: 'ring-sky-300 dark:ring-sky-700',       dot: 'bg-sky-600',    iconBg: 'bg-sky-600',    iconText: 'text-white' },
  production_staff:   { bg: 'bg-green-50 dark:bg-green-950/30',   text: 'text-green-700 dark:text-green-400',   ring: 'ring-green-200 dark:ring-green-800',   dot: 'bg-green-500',  iconBg: 'bg-green-500',  iconText: 'text-white' },
  production_manager: { bg: 'bg-green-100 dark:bg-green-900/40',  text: 'text-green-800 dark:text-green-300',   ring: 'ring-green-300 dark:ring-green-700',   dot: 'bg-green-700',  iconBg: 'bg-green-700',  iconText: 'text-white' },
}
const defaultColor = { bg: 'bg-slate-50 dark:bg-slate-900/30', text: 'text-slate-700 dark:text-slate-400', ring: 'ring-slate-200 dark:ring-slate-700', dot: 'bg-slate-500', iconBg: 'bg-slate-500', iconText: 'text-white' }
function getRoleColor(slug: string) { return ROLE_COLORS[slug?.toLowerCase()] ?? defaultColor }

// ─── Compact stat card ────────────────────────────────────────────────────────

function StatCard({ icon: Icon, label, value, sub, accent }: {
  icon: ElementType; label: string; value: string | number; sub?: string; accent: string
}) {
  return (
    <div className="relative overflow-hidden rounded-lg border bg-card/80 px-3 py-2 flex items-center gap-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${accent}`}>
        <Icon className="w-3.5 h-3.5 text-white" />
      </div>
      <div className="min-w-0">
        <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">{label}</p>
        <p className="text-sm font-bold leading-none mt-1">{value}</p>
        {sub && <p className="text-[10px] text-muted-foreground/75 leading-none mt-0.5 truncate">{sub}</p>}
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function RolesPage() {
  const initialCache = getRolesCache()
  const [roles, setRoles] = useState<Role[]>(() => initialCache?.roles ?? [])
  const [permissionGroups, setPermissionGroups] = useState<PermissionGroup[]>(() => initialCache?.permissionGroups ?? [])
  const [loading, setLoading] = useState(() => !initialCache)
  const [roleModalOpen, setRoleModalOpen] = useState(false)
  const [editingRole, setEditingRole] = useState<Role | null>(null)
  const [deleteRoleOpen, setDeleteRoleOpen] = useState(false)
  const [deletingRole, setDeletingRole] = useState<Role | null>(null)
  const loadingRef = useRef(false)

  // Permission editor state
  const [selectedRole, setSelectedRole] = useState<Role | null>(null)
  const [editPerms, setEditPerms] = useState<Set<number>>(new Set())
  const [savedPerms, setSavedPerms] = useState<Set<number>>(new Set())
  const [savingPerms, setSavingPerms] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState(false)

  // Search state
  const [roleSearch, setRoleSearch] = useState("")
  const [matrixSearch, setMatrixSearch] = useState("")
  const [duplicatingId, setDuplicatingId] = useState<number | null>(null)

  // ── Load data ───────────────────────────────────────────────────────────────

  useEffect(() => {
    const cache = getRolesCache()
    const cacheFresh = cache && (Date.now() - cache.timestamp) <= ROLES_CACHE_TTL_MS
    if (cacheFresh) {
      setLoading(false)
      loadData(true)
      return
    }
    loadData(false)
  }, [])

  const loadData = async (background = false) => {
    if (loadingRef.current) return
    loadingRef.current = true
    if (!background) setLoading(true)

    try {
      const [rolesRes, permissionsRes] = await Promise.all([
        rolesApi.getAll(),
        permissionsApi.getGrouped(),
      ])

      let nextRoles: Role[] = roles
      let nextPermissionGroups: PermissionGroup[] = permissionGroups

      if (rolesRes?.success) {
        nextRoles = rolesRes.data?.data ?? rolesRes.data ?? []
      }
      if (permissionsRes?.success && permissionsRes.data) {
        nextPermissionGroups = permissionsRes.data
      }

      setRoles(nextRoles)
      setPermissionGroups(nextPermissionGroups)
      setRolesCache({ roles: nextRoles, permissionGroups: nextPermissionGroups, timestamp: Date.now() })

      // Re-sync selection if a role is selected
      setSelectedRole(prev => {
        if (!prev) return null
        const updated = nextRoles.find(r => r.id === prev.id) ?? null
        if (updated) {
          const ids = new Set((updated.permissions ?? []).map(p => p.id))
          setEditPerms(ids)
          setSavedPerms(ids)
        }
        return updated
      })
    } catch (err) {
      console.error('Failed to load roles/permissions:', err)
    } finally {
      if (!background) setLoading(false)
      else setLoading(prev => prev ? false : prev)
      loadingRef.current = false
    }
  }

  useAutoRefresh(loadData, 60_000)

  // ── Role selection ─────────────────────────────────────────────────────────

  const selectRole = (role: Role) => {
    setSelectedRole(role)
    const ids = new Set((role.permissions ?? []).map(p => p.id))
    setEditPerms(new Set(ids))
    setSavedPerms(new Set(ids))
    setSaveError(null)
    setSaveSuccess(false)
    setMatrixSearch("")
  }

  // ── Permission toggling ────────────────────────────────────────────────────

  const togglePerm = (id: number) => {
    setEditPerms(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
    setSaveError(null)
    setSaveSuccess(false)
  }

  const toggleModule = (group: PermissionGroup) => {
    const ids = group.permissions.map(p => p.id)
    const allChecked = ids.every(id => editPerms.has(id))
    setEditPerms(prev => {
      const next = new Set(prev)
      if (allChecked) { ids.forEach(id => next.delete(id)) }
      else            { ids.forEach(id => next.add(id)) }
      return next
    })
    setSaveError(null)
    setSaveSuccess(false)
  }

  const hasChanges = useMemo(() => {
    if (editPerms.size !== savedPerms.size) return true
    for (const id of editPerms) { if (!savedPerms.has(id)) return true }
    return false
  }, [editPerms, savedPerms])

  // ── Save permissions ───────────────────────────────────────────────────────

  const handleSavePerms = async () => {
    if (!selectedRole) return
    setSavingPerms(true)
    setSaveError(null)
    setSaveSuccess(false)
    try {
      const result = await rolesApi.assignPermissions(selectedRole.id, [...editPerms])
      if (result?.success) {
        setSavedPerms(new Set(editPerms))
        setSaveSuccess(true)
        setTimeout(() => setSaveSuccess(false), 2500)
        await loadData(true)
      } else {
        setSaveError(result?.message ?? 'Failed to save permissions.')
      }
    } catch (err: any) {
      setSaveError(err?.message ?? 'Failed to save permissions.')
    } finally {
      setSavingPerms(false)
    }
  }

  // ── Duplicate ──────────────────────────────────────────────────────────────

  const handleDuplicate = async (role: Role) => {
    setDuplicatingId(role.id)
    try {
      const result = await rolesApi.duplicate(role.id)
      if (result?.success) await loadData(true)
    } catch (err) {
      console.error('Failed to duplicate role:', err)
    } finally {
      setDuplicatingId(null)
    }
  }

  // ── CRUD helpers ───────────────────────────────────────────────────────────

  const isSystemRole = (role: Role) => SYSTEM_ROLES.includes(role.slug)

  const confirmDeleteRole = async () => {
    if (!deletingRole) return
    const result = await rolesApi.delete(deletingRole.id)
    if (result?.success) {
      if (selectedRole?.id === deletingRole.id) setSelectedRole(null)
      await loadData()
      setDeleteRoleOpen(false)
      setDeletingRole(null)
    } else {
      throw new Error(result?.message ?? 'Cannot delete this role.')
    }
  }

  // ── Filtered lists ─────────────────────────────────────────────────────────

  const filteredRoles = useMemo(() => {
    if (!roleSearch.trim()) return roles
    const q = roleSearch.toLowerCase()
    return roles.filter(r =>
      r.name.toLowerCase().includes(q) ||
      r.slug.toLowerCase().includes(q) ||
      (r.description ?? '').toLowerCase().includes(q)
    )
  }, [roles, roleSearch])

  const sortPerms = (perms: Permission[]) =>
    [...perms].sort((a, b) => {
      const ao = ALL_SORT_ORDER[a.slug] ?? 999
      const bo = ALL_SORT_ORDER[b.slug] ?? 999
      if (ao !== bo) return ao - bo
      return a.name.localeCompare(b.name)
    })

  /** Strip URL hint annotations like "[/work/contracts]" from permission display names */
  const cleanPermName = (name: string) => name.replace(/\s*\[.*?\]\s*/g, '').trim()

  const filteredGroups = useMemo(() => {
    const q = matrixSearch.trim().toLowerCase()
    return permissionGroups
      .map(g => ({
        ...g,
        displayName: MODULE_DISPLAY_NAMES[g.module] ?? g.name ?? g.module,
        accent: MODULE_ACCENT[g.module] ?? 'bg-slate-500',
        permissions: sortPerms(
          q
            ? g.permissions.filter(p =>
                p.slug.toLowerCase().includes(q) ||
                cleanPermName(p.name).toLowerCase().includes(q)
              )
            : g.permissions
        ),
      }))
      .filter(g => g.permissions.length > 0)
      .sort((a, b) => {
        const ao = MODULE_ORDER[a.module] ?? 99
        const bo = MODULE_ORDER[b.module] ?? 99
        if (ao !== bo) return ao - bo
        return a.displayName.localeCompare(b.displayName)
      })
  }, [permissionGroups, matrixSearch])

  const totalUsers  = roles.reduce((s, r) => s + r.users_count, 0)
  const customRoles = roles.filter(r => !['admin', 'manager', 'employee', 'client', 'super_admin'].includes(r.slug)).length
  const totalPerms  = permissionGroups.reduce((s, g) => s + g.permissions.length, 0)

  // ── Render ─────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="w-full p-3 md:p-4 space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-border/40">
          <div>
            <h1 className="text-sm md:text-base font-bold text-foreground">Roles &amp; Access Control</h1>
            <p className="text-[11px] text-muted-foreground">Manage RBAC roles and module permissions</p>
          </div>
        </div>
        <PageSkeleton />
      </div>
    )
  }

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Page Header ── */}
      <div className="flex items-center justify-between gap-2 flex-wrap pb-2 border-b border-border/40">
        <div>
          <h1 className="text-sm md:text-base font-bold text-foreground leading-tight">Roles &amp; Access Control</h1>
          <p className="text-[11px] text-muted-foreground">Configure roles, access policies, and permission matrix</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => loadData()} className="h-7 px-2.5 text-xs gap-1.5">
            <RefreshCw className="h-3 w-3" />Refresh
          </Button>
          <Button onClick={() => { setEditingRole(null); setRoleModalOpen(true) }} size="sm" className="h-7 px-2.5 text-xs gap-1.5">
            <Plus className="h-3 w-3" />Create Role
          </Button>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid gap-2 grid-cols-2 md:grid-cols-4">
        <StatCard icon={Shield}       label="Total Roles"        value={roles.length}            sub="Configured access levels" accent="bg-blue-600"    />
        <StatCard icon={Users}        label="Total Users"        value={totalUsers}              sub="Assigned to roles"        accent="bg-emerald-600" />
        <StatCard icon={Lock}         label="Permission Groups"  value={permissionGroups.length} sub="Module categories"        accent="bg-purple-600"  />
        <StatCard icon={CheckSquare2} label="Total Permissions"  value={totalPerms}              sub="Available permissions"    accent="bg-amber-600"   />
      </div>

      {/* ── Main layout ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-3.5 items-start">

        {/* LEFT: Role list */}
        <div className="flex flex-col gap-2.5">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={roleSearch}
                onChange={e => setRoleSearch(e.target.value)}
                placeholder="Search roles..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border bg-card focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>

            <div className="space-y-2">
              {filteredRoles.map(role => {
                const clr = getRoleColor(role.slug)
                const isSelected = selectedRole?.id === role.id
                const sys = isSystemRole(role)

                return (
                  <div
                    key={role.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => selectRole(role)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        selectRole(role)
                      }
                    }}
                    className={cn(
                      'w-full text-left rounded-xl border bg-card p-3 transition-all hover:shadow-md group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                      isSelected ? 'ring-2 ring-primary border-primary/30 shadow-md' : 'hover:border-primary/30'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn('h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0', clr.iconBg)}>
                        <Shield className={cn('h-5 w-5', clr.iconText)} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold">{role.name}</span>
                          {sys && <span className="text-[10px] bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono">system</span>}
                          {role.department && (
                            <span className="text-[10px] bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 rounded-full px-1.5 py-0.5 font-medium">{role.department.name}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                          <span>{role.users_count} users</span>
                          <span>·</span>
                          <span>{role.permissions_count} perms</span>
                        </div>
                      </div>
                      <ChevronRight className={cn('h-4 w-4 text-muted-foreground transition-transform', isSelected && 'rotate-90 text-primary')} />
                    </div>

                    {/* Action buttons on hover */}
                    <div className="flex items-center gap-1 mt-2 overflow-hidden max-h-0 group-hover:max-h-10 transition-all duration-150">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs"
                        onClick={e => { e.stopPropagation(); setEditingRole(role); setRoleModalOpen(true) }}
                      >
                        <Edit2 className="h-3 w-3 mr-1" />Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs"
                        disabled={duplicatingId === role.id}
                        onClick={e => { e.stopPropagation(); handleDuplicate(role) }}
                      >
                        {duplicatingId === role.id
                          ? <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                          : <Copy className="h-3 w-3 mr-1" />}
                        Copy
                      </Button>
                      {!sys && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-xs text-destructive hover:text-destructive"
                          onClick={e => { e.stopPropagation(); setDeletingRole(role); setDeleteRoleOpen(true) }}
                        >
                          <Trash2 className="h-3 w-3 mr-1" />Delete
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}

              {filteredRoles.length === 0 && (
                <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
                  No roles match your search
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Permission editor */}
          <div>
            {selectedRole ? (
              <Card className="overflow-hidden">
                {/* Panel header */}
                <CardHeader className="border-b bg-muted/30 py-4 px-5">
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={cn('h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0', getRoleColor(selectedRole.slug).iconBg)}>
                        <Shield className="h-4 w-4 text-white" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold leading-none">{selectedRole.name}</h3>
                        {selectedRole.description && (
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">{selectedRole.description}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                      {hasChanges && (
                        <span className="text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-400 border border-amber-200 dark:border-amber-800 rounded-full px-2.5 py-0.5 font-medium">
                          Unsaved changes
                        </span>
                      )}
                      {saveSuccess && (
                        <span className="text-xs text-green-600 bg-green-50 dark:bg-green-950/30 dark:text-green-400 border border-green-200 dark:border-green-800 rounded-full px-2.5 py-0.5 font-medium">
                          Saved ✓
                        </span>
                      )}
                      <Button size="sm" disabled={!hasChanges || savingPerms} onClick={handleSavePerms}>
                        {savingPerms
                          ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                          : <Save className="h-4 w-4 mr-1.5" />}
                        Save Permissions
                      </Button>
                    </div>
                  </div>
                  {saveError && <p className="mt-2 text-sm text-destructive">{saveError}</p>}
                </CardHeader>

                <CardContent className="p-5">
                  {/* Permission search */}
                  <div className="relative mb-4">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      type="text"
                      value={matrixSearch}
                      onChange={e => setMatrixSearch(e.target.value)}
                      placeholder="Search permissions..."
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>

                  {/* Summary + bulk actions */}
                  <div className="flex items-center gap-3 mb-5">
                    <Badge variant="secondary" className="text-xs">
                      {editPerms.size} / {totalPerms} selected
                    </Badge>
                    <button className="text-xs text-primary hover:underline"
                      onClick={() => { setEditPerms(new Set(permissionGroups.flatMap(g => g.permissions.map(p => p.id)))); setSaveError(null) }}>
                      Select all
                    </button>
                    {editPerms.size > 0 && (
                      <button className="text-xs text-destructive hover:underline"
                        onClick={() => { setEditPerms(new Set()); setSaveError(null) }}>
                        Clear all
                      </button>
                    )}
                  </div>

                  {/* Module groups */}
                  <div className="space-y-4">
                    {filteredGroups.map(group => {
                      const ids = group.permissions.map(p => p.id)
                      const checkedCount = ids.filter(id => editPerms.has(id)).length
                      const allChecked   = checkedCount === ids.length
                      const someChecked  = checkedCount > 0 && !allChecked

                      return (
                        <div key={group.module} className="rounded-xl border bg-muted/20 overflow-hidden">
                          {/* Module header — click to toggle all */}
                          <button
                            className="w-full flex items-center gap-3 px-4 py-2.5 bg-muted/40 hover:bg-muted/60 transition-colors"
                            onClick={() => toggleModule(group)}
                          >
                            {allChecked
                              ? <CheckSquare2 className="h-4 w-4 text-primary flex-shrink-0" />
                              : someChecked
                                ? <Square className="h-4 w-4 text-primary/60 flex-shrink-0" />
                                : <Square className="h-4 w-4 text-muted-foreground flex-shrink-0" />}
                            <div className={cn('w-2 h-2 rounded-full flex-shrink-0', (group as any).accent ?? 'bg-slate-500')} />
                            <span className="text-sm font-semibold flex-1 text-left">
                              {(group as any).displayName ?? group.name ?? group.module}
                            </span>
                            <span className="text-xs text-muted-foreground tabular-nums">{checkedCount} / {ids.length}</span>
                          </button>

                          {/* Permissions grid */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-border/30">
                            {group.permissions.map(perm => (
                              <label
                                key={perm.id}
                                className="flex items-center gap-2.5 px-4 py-2.5 bg-card hover:bg-muted/40 cursor-pointer transition-colors"
                              >
                                <Checkbox
                                  id={`perm-${perm.id}`}
                                  checked={editPerms.has(perm.id)}
                                  onCheckedChange={() => togglePerm(perm.id)}
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-medium truncate">{cleanPermName(perm.name)}</p>
                                  <p className="text-[10px] text-muted-foreground font-mono truncate">{perm.slug}</p>
                                </div>
                              </label>
                            ))}
                          </div>
                        </div>
                      )
                    })}

                    {filteredGroups.length === 0 && (
                      <div className="text-center py-10 text-sm text-muted-foreground">
                        No permissions match your search
                      </div>
                    )}
                  </div>

                  {/* Bottom save */}
                  {hasChanges && (
                    <div className="mt-6 flex justify-end">
                      <Button disabled={savingPerms} onClick={handleSavePerms}>
                        {savingPerms
                          ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                          : <Save className="h-4 w-4 mr-1.5" />}
                        Save Permissions
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <div className="rounded-2xl border border-dashed bg-muted/20 flex flex-col items-center justify-center py-24 gap-3 text-muted-foreground">
                <Shield className="h-12 w-12 opacity-20" />
                <p className="text-sm font-medium">Select a role to edit its permissions</p>
                <p className="text-xs">Click any role on the left to get started</p>
              </div>
            )}
          </div>

        </div>

      <RoleFormModal
        open={roleModalOpen}
        onClose={() => { setRoleModalOpen(false); setEditingRole(null) }}
        role={editingRole}
        permissionGroups={permissionGroups}
        onSuccess={loadData}
      />

      <DeleteConfirmDialog
        open={deleteRoleOpen}
        onClose={() => { setDeleteRoleOpen(false); setDeletingRole(null) }}
        onConfirm={confirmDeleteRole}
        title="Delete Role"
        description="Are you sure you want to delete this role? This action cannot be undone."
        itemName={deletingRole?.name}
      />
    </div>
  )
}
