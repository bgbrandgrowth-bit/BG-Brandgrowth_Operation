"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Plus, Shield, Edit2, Trash2, Copy, Users, Lock,
  ChevronRight, Loader2, Save, Search, RefreshCw,
  CheckSquare2, Square, AlertCircle, Check, X, RotateCcw,
  LayoutDashboard, UserCheck, Target, Briefcase, Wallet,
  Clapperboard, GraduationCap, BarChart3, PieChart, Code2,
  Globe, Settings, Filter, ArrowRight,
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

const VALID_MODULES = new Set([
  'dashboard', 'users', 'people', 'crm', 'work',
  'finance', 'training', 'reports', 'admin', 'client_portal'
])

const MODULE_DISPLAY_NAMES: Record<string, string> = {
  dashboard:     'Dashboard',
  users:         'Users & Access',
  people:        'Organization',
  crm:           'CRM',
  work:          'Work & Delivery',
  finance:       'Finance',
  training:      'Training',
  reports:       'Reports',
  admin:         'Admin & Settings',
  client_portal: 'Client Portal',
}

const MODULE_ICONS: Record<string, ElementType> = {
  dashboard:     LayoutDashboard,
  users:         Users,
  people:        UserCheck,
  crm:           Target,
  work:          Briefcase,
  finance:       Wallet,
  training:      GraduationCap,
  reports:       BarChart3,
  admin:         Settings,
  client_portal: Globe,
}

const MODULE_ACCENT: Record<string, { bg: string; text: string; dot: string }> = {
  dashboard:     { bg: 'bg-blue-500/10 dark:bg-blue-500/20',     text: 'text-blue-600 dark:text-blue-400',     dot: 'bg-blue-500' },
  users:         { bg: 'bg-indigo-500/10 dark:bg-indigo-500/20', text: 'text-indigo-600 dark:text-indigo-400', dot: 'bg-indigo-500' },
  people:        { bg: 'bg-violet-500/10 dark:bg-violet-500/20', text: 'text-violet-600 dark:text-violet-400', dot: 'bg-violet-500' },
  crm:           { bg: 'bg-sky-500/10 dark:bg-sky-500/20',       text: 'text-sky-600 dark:text-sky-400',       dot: 'bg-sky-500' },
  work:          { bg: 'bg-cyan-500/10 dark:bg-cyan-500/20',     text: 'text-cyan-600 dark:text-cyan-400',     dot: 'bg-cyan-600' },
  finance:       { bg: 'bg-emerald-500/10 dark:bg-emerald-500/20', text: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-600' },
  training:      { bg: 'bg-blue-600/10 dark:bg-blue-600/20',     text: 'text-blue-700 dark:text-blue-400',     dot: 'bg-blue-600' },
  reports:       { bg: 'bg-amber-500/10 dark:bg-amber-500/20',   text: 'text-amber-600 dark:text-amber-400',   dot: 'bg-amber-500' },
  admin:         { bg: 'bg-slate-500/10 dark:bg-slate-500/20',   text: 'text-slate-600 dark:text-slate-400',   dot: 'bg-slate-500' },
  client_portal: { bg: 'bg-purple-500/10 dark:bg-purple-500/20', text: 'text-purple-600 dark:text-purple-400', dot: 'bg-purple-500' },
}

const MODULE_ORDER: Record<string, number> = {
  dashboard:     1,
  users:         2,
  people:        3,
  crm:           4,
  work:          5,
  finance:       6,
  training:      7,
  reports:       8,
  admin:         9,
  client_portal: 10,
}

const PERM_SORT_ORDER: Record<string, number> = {
  // Dashboard
  'dashboard.view':            10,
  // Users
  'users.view':                10,
  'users.create':              11,
  'users.edit':                12,
  'users.delete':              13,
  'users.roles':               14,
  'users.department':          15,
  // Organization / People
  'attendance.view':           10,
  'attendance.manage':         11,
  'leave.view':                20,
  'leave.create':              21,
  'leave.approve':             22,
  'holidays.manage':           30,
  'people.reports.view':       40,
  'people.reports.export':     41,
  // CRM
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
  // Work
  'work.myday':                5,
  'work.contracts.view':       10,
  'work.contracts.manage':     11,
  'work.milestones.view':      12,
  'work.milestones.manage':    13,
  'work.inbox.view':           14,
  'work.inbox.manage':         15,
  'work.projects.view':        20,
  'work.projects.create':      21,
  'work.projects.manage':      22,
  'work.tasks.view':           30,
  'work.tasks.create':         31,
  'work.tasks.manage':         32,
  'work.tasks.delete':         33,
  'work.deliver.view':         40,
  'work.deliver.manage':       41,
  'work.comments':             50,
  'work.timelogs':             51,
  'work.attachments':          52,
  // Finance
  'finance.dashboard.view':    10,
  'finance.income.view':       20,
  'finance.income.create':     21,
  'finance.income.edit':       22,
  'finance.income.delete':     23,
  'finance.expense.view':      30,
  'finance.expense.create':    31,
  'finance.expense.edit':      32,
  'finance.expense.delete':    33,
  'finance.receivables.view':  40,
  'finance.payables.view':     50,
  'finance.payables.edit':     51,
  'finance.categories.manage': 60,
  'finance.reports.view':      70,
  'finance.reports.generate':  71,
  'finance.reports.finalize':  72,
  'finance.reports.approve':   73,
  // Training
  'training.view':             10,
  'training.manage':           11,
  'training.enroll':           20,
  'training.knowledge.share':  30,
  'training.consulting.view':  40,
  'training.consulting.manage': 41,
  // Reports
  'reports.view':              10,
  'reports.export':            20,
  'reports.team.view':         30,
  'reports.ops.view':          40,
  'reports.director.view':     50,
  'reports.approve':           60,
  // Admin
  'admin.settings.view':       10,
  'admin.settings.manage':     11,
  'admin.audit.view':          20,
  'admin.contracts.view':      30,
  'admin.contracts.manage':    31,
  'admin.services.view':       40,
  'admin.services.manage':     41,
  'admin.credit.view':         42,
  'admin.credit.manage':       43,
  'admin.templates.view':      50,
  'admin.templates.manage':    51,
  'admin.reminders.view':      60,
  'admin.reminders.manage':    61,
  'admin.notifications.view':  70,
  'admin.notifications.manage': 71,
  'admin.knowledge.view':      80,
  'admin.knowledge.manage':    81,
  'work.recycle-bin':          90,
  'admin.roles.view':          100,
  'admin.roles.create':        101,
  'admin.roles.update':        102,
  'admin.roles.delete':        103,
  'admin.roles.assign-permissions': 104,
  'admin.roles.duplicate':     105,
  'admin.permissions.create':  110,
  'admin.permissions.update':  111,
  'admin.permissions.delete':  112,
  'admin.permissions.sync':    113,
  // Client Portal
  'portal.dashboard.view':     10,
  'portal.contracts.view':     20,
  'portal.documents.download': 30,
  'portal.invoices.view':      40,
  'portal.projects.view':      50,
  'portal.reports.view':       60,
  'portal.support.create':     70,
  'portal.notifications.view': 80,
}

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

function StatCard({ icon: Icon, label, value, sub, accent }: {
  icon: ElementType; label: string; value: string | number; sub?: string; accent: string
}) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-border/60 bg-card/90 px-3.5 py-2.5 flex items-center gap-3 shadow-xs">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${accent}`}>
        <Icon className="w-4 h-4 text-white" />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">{label}</p>
        <p className="text-base font-bold leading-none mt-1 text-foreground">{value}</p>
        {sub && <p className="text-[10.5px] text-muted-foreground/75 leading-none mt-0.5 truncate">{sub}</p>}
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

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

  // Module filter tab in permission editor
  const [activeModuleTab, setActiveModuleTab] = useState<string>("all")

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

      // Auto-select initial role if none selected, or re-sync current selection
      setSelectedRole(prev => {
        if (!prev) {
          const defaultRole = nextRoles[0] ?? null
          if (defaultRole) {
            const ids = new Set((defaultRole.permissions ?? []).map(p => p.id))
            setEditPerms(ids)
            setSavedPerms(ids)
          }
          return defaultRole
        }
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

  const hasChanges = useMemo(() => {
    if (editPerms.size !== savedPerms.size) return true
    for (const id of editPerms) { if (!savedPerms.has(id)) return true }
    return false
  }, [editPerms, savedPerms])

  const selectRole = (role: Role) => {
    if (selectedRole?.id === role.id) return
    if (hasChanges) {
      const proceed = window.confirm("You have unsaved permission changes for the current role. Discard and switch?")
      if (!proceed) return
    }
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

  const handleResetPerms = () => {
    setEditPerms(new Set(savedPerms))
    setSaveError(null)
    setSaveSuccess(false)
  }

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
      (r.description ?? '').toLowerCase().includes(q) ||
      (r.department?.name ?? '').toLowerCase().includes(q)
    )
  }, [roles, roleSearch])

  const sortPerms = (perms: Permission[]) =>
    [...perms].sort((a, b) => {
      const ao = ALL_SORT_ORDER[a.slug] ?? 999
      const bo = ALL_SORT_ORDER[b.slug] ?? 999
      if (ao !== bo) return ao - bo
      return a.name.localeCompare(b.name)
    })

  const cleanPermName = (name: string) => name.replace(/\s*\[.*?\]\s*/g, '').trim()

  const allProcessedGroups = useMemo(() => {
    return permissionGroups
      .filter(g => VALID_MODULES.has(g.module))
      .map(g => ({
        ...g,
        displayName: MODULE_DISPLAY_NAMES[g.module] ?? g.name ?? g.module,
        accent: MODULE_ACCENT[g.module] ?? { bg: 'bg-slate-500/10', text: 'text-slate-600', dot: 'bg-slate-500' },
        icon: MODULE_ICONS[g.module] ?? Shield,
        permissions: sortPerms(g.permissions),
      }))
      .sort((a, b) => {
        const ao = MODULE_ORDER[a.module] ?? 99
        const bo = MODULE_ORDER[b.module] ?? 99
        if (ao !== bo) return ao - bo
        return a.displayName.localeCompare(b.displayName)
      })
  }, [permissionGroups])

  const filteredGroups = useMemo(() => {
    const q = matrixSearch.trim().toLowerCase()
    return allProcessedGroups
      .filter(g => activeModuleTab === "all" || g.module === activeModuleTab)
      .map(g => ({
        ...g,
        permissions: q
          ? g.permissions.filter(p =>
              p.slug.toLowerCase().includes(q) ||
              cleanPermName(p.name).toLowerCase().includes(q)
            )
          : g.permissions,
      }))
      .filter(g => g.permissions.length > 0)
  }, [allProcessedGroups, activeModuleTab, matrixSearch])

  const totalUsers = roles.reduce((s, r) => s + r.users_count, 0)
  const totalPerms = useMemo(() => {
    return allProcessedGroups.reduce((s, g) => s + g.permissions.length, 0)
  }, [allProcessedGroups])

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
    <div className="w-full p-3 md:p-4 space-y-3 select-none">
      {/* ── Page Header ── */}
      <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-border/50 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <Shield className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-bold tracking-tight text-foreground leading-none">
                Roles &amp; Permissions
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse inline-block" />
                RBAC Security
              </span>
            </div>
            <p className="text-[10.5px] text-muted-foreground mt-0.5 leading-tight">
              Configure system roles, granular module permissions & departmental access control
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => loadData()}
            className="h-7 px-2.5 text-[11px] gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className="h-3 w-3" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button
            onClick={() => { setEditingRole(null); setRoleModalOpen(true) }}
            size="sm"
            className="h-7 px-3 text-[11px] gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Role
          </Button>
        </div>
      </div>

      {/* ── Stat Metrics ── */}
      <div className="grid gap-2 grid-cols-2 md:grid-cols-4">
        <StatCard icon={Shield}       label="Configured Roles"   value={roles.length}            sub="Access levels"         accent="bg-indigo-600"  />
        <StatCard icon={Users}        label="Assigned Users"     value={totalUsers}              sub="Active memberships"   accent="bg-emerald-600" />
        <StatCard icon={Lock}         label="Permission Modules" value={permissionGroups.length} sub="Functional areas"     accent="bg-purple-600"  />
        <StatCard icon={CheckSquare2} label="Total Permissions"  value={totalPerms}              sub="Granular rights"      accent="bg-blue-600"    />
      </div>

      {/* ── Main Two-Column Layout (Responsive) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] xl:grid-cols-[330px_1fr] gap-3 items-start">

        {/* ── LEFT: Role Selector List (Sticky & scrollable) ── */}
        <div className="flex flex-col gap-2 lg:sticky lg:top-14 lg:max-h-[calc(100vh-140px)] lg:overflow-hidden bg-card/70 border border-border/60 rounded-xl p-2.5 shadow-xs">
          <div className="flex items-center justify-between pb-1 px-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Roles ({filteredRoles.length})
            </span>
            <span className="text-[10px] text-muted-foreground/60">
              Click to configure
            </span>
          </div>

          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/50" />
            <input
              type="text"
              value={roleSearch}
              onChange={e => setRoleSearch(e.target.value)}
              placeholder="Search roles or dept..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-border/50 bg-background/80 focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
          </div>

          <div className="space-y-1.5 overflow-y-auto custom-scrollbar flex-1 max-h-[580px] pr-0.5">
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
                    'w-full text-left rounded-xl border p-2.5 transition-all duration-150 group cursor-pointer focus-visible:outline-none relative overflow-hidden',
                    isSelected
                      ? 'bg-primary/5 border-primary/50 shadow-xs ring-1 ring-primary/40'
                      : 'bg-card border-border/40 hover:border-border hover:bg-muted/30'
                  )}
                >
                  {/* Left accent indicator */}
                  {isSelected && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-primary" />
                  )}

                  <div className="flex items-start gap-2.5 pl-0.5">
                    <div className={cn('h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 shadow-2xs', clr.iconBg)}>
                      <Shield className={cn('h-4 w-4', clr.iconText)} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={cn("text-[13px] font-bold leading-tight", isSelected ? "text-primary" : "text-foreground")}>
                          {role.name}
                        </span>
                        {sys && (
                          <span className="text-[9px] bg-muted/80 text-muted-foreground rounded px-1.5 py-0 font-mono font-medium border border-border/50">
                            system
                          </span>
                        )}
                        {role.department && (
                          <span className="text-[9px] bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-full px-1.5 py-0 font-medium">
                            {role.department.name}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 mt-1 text-[11px] text-muted-foreground/75">
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3 text-muted-foreground/50" />
                          <strong className="text-foreground font-semibold">{role.users_count}</strong> users
                        </span>
                        <span>·</span>
                        <span>
                          <strong className="text-foreground font-semibold">{role.permissions_count}</strong> perms
                        </span>
                      </div>
                    </div>

                    {/* Quick actions icons */}
                    <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-muted-foreground hover:text-foreground rounded-md"
                        title="Edit Role Details"
                        onClick={e => { e.stopPropagation(); setEditingRole(role); setRoleModalOpen(true) }}
                      >
                        <Edit2 className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-muted-foreground hover:text-foreground rounded-md"
                        title="Duplicate Role"
                        disabled={duplicatingId === role.id}
                        onClick={e => { e.stopPropagation(); handleDuplicate(role) }}
                      >
                        {duplicatingId === role.id
                          ? <Loader2 className="h-3 w-3 animate-spin" />
                          : <Copy className="h-3 w-3" />}
                      </Button>
                      {!sys && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-muted-foreground hover:text-destructive rounded-md"
                          title="Delete Role"
                          onClick={e => { e.stopPropagation(); setDeletingRole(role); setDeleteRoleOpen(true) }}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}

            {filteredRoles.length === 0 && (
              <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
                No roles match your search
              </div>
            )}
          </div>
        </div>

        {/* ── RIGHT: Permission Configuration Matrix ── */}
        <div className="flex flex-col gap-3 min-w-0">
          {selectedRole ? (
            <Card className="border-border/60 bg-card/90 shadow-sm overflow-hidden flex flex-col">

              {/* ── Header: Role Profile & Save Controls ── */}
              <CardHeader className="border-b border-border/50 bg-muted/25 py-3 px-4 md:px-5">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={cn('h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm', getRoleColor(selectedRole.slug).iconBg)}>
                      <Shield className="h-4.5 w-4.5 text-white" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-sm md:text-base font-bold text-foreground leading-tight">
                          {selectedRole.name}
                        </h2>
                        <Badge variant="outline" className="text-[10px] px-2 py-0 font-mono">
                          {selectedRole.slug}
                        </Badge>
                        {selectedRole.department && (
                          <Badge variant="secondary" className="text-[10px] px-2 py-0 font-medium">
                            {selectedRole.department.name}
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                        {selectedRole.description || "Assign module permissions and access privileges"}
                      </p>
                    </div>
                  </div>

                  {/* Actions & Status */}
                  <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                    {hasChanges && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 bg-amber-500/10 border border-amber-500/20 rounded-md px-2 py-1 font-medium">
                        <AlertCircle className="w-3 h-3 text-amber-500 animate-pulse" />
                        Unsaved changes
                      </span>
                    )}

                    {saveSuccess && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-green-600 bg-green-500/10 border border-green-500/20 rounded-md px-2 py-1 font-medium">
                        <Check className="w-3 h-3 text-green-500" />
                        Saved successfully!
                      </span>
                    )}

                    {hasChanges && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleResetPerms}
                        disabled={savingPerms}
                        className="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                      >
                        <RotateCcw className="h-3 w-3 mr-1" />
                        Reset
                      </Button>
                    )}

                    <Button
                      size="sm"
                      disabled={!hasChanges || savingPerms}
                      onClick={handleSavePerms}
                      className={cn(
                        "h-7 px-3 text-xs font-semibold shadow-xs transition-all",
                        hasChanges ? "bg-primary text-primary-foreground ring-2 ring-primary/30" : "opacity-60"
                      )}
                    >
                      {savingPerms ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="h-3.5 w-3.5 mr-1.5" />
                          Save Permissions
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {saveError && (
                  <div className="mt-2.5 p-2 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{saveError}</span>
                  </div>
                )}
              </CardHeader>

              {/* ── Sub-Bar: Search & Module Filter Tabs ── */}
              <div className="border-b border-border/40 bg-card px-4 md:px-5 py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  {/* Search permissions */}
                  <div className="relative flex-1 min-w-[200px] max-w-md">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/50" />
                    <input
                      type="text"
                      value={matrixSearch}
                      onChange={e => setMatrixSearch(e.target.value)}
                      placeholder="Search permissions by name or slug..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-border/50 bg-background focus:outline-none focus:ring-1 focus:ring-primary/50"
                    />
                  </div>

                  {/* Summary & bulk actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="secondary" className="text-[11px] font-semibold px-2 py-0.5">
                      {editPerms.size} / {totalPerms} Active
                    </Badge>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-[11px] text-primary hover:text-primary/80"
                      onClick={() => {
                        setEditPerms(new Set(allProcessedGroups.flatMap(g => g.permissions.map(p => p.id))))
                        setSaveError(null)
                      }}
                    >
                      Select All
                    </Button>
                    {editPerms.size > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[11px] text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          setEditPerms(new Set())
                          setSaveError(null)
                        }}
                      >
                        Clear All
                      </Button>
                    )}
                  </div>
                </div>

                {/* Module Quick Filter Horizontal Pills */}
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-1 pb-0.5">
                  <button
                    onClick={() => setActiveModuleTab("all")}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-all shrink-0",
                      activeModuleTab === "all"
                        ? "bg-primary text-primary-foreground font-semibold shadow-2xs"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                    )}
                  >
                    <span>All Modules</span>
                    <span className={cn(
                      "text-[9.5px] px-1 py-0 rounded font-semibold",
                      activeModuleTab === "all" ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                    )}>
                      {allProcessedGroups.length}
                    </span>
                  </button>

                  {allProcessedGroups.map(group => {
                    const ids = group.permissions.map(p => p.id)
                    const activeCount = ids.filter(id => editPerms.has(id)).length
                    const isTabActive = activeModuleTab === group.module
                    const Icon = group.icon

                    return (
                      <button
                        key={group.module}
                        onClick={() => setActiveModuleTab(group.module)}
                        className={cn(
                          "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-all shrink-0",
                          isTabActive
                            ? "bg-primary text-primary-foreground font-semibold shadow-2xs"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                        )}
                      >
                        <Icon className={cn("w-3 h-3 shrink-0", isTabActive ? "text-primary-foreground" : "text-muted-foreground/60")} />
                        <span>{group.displayName}</span>
                        <span className={cn(
                          "text-[9.5px] px-1 py-0 rounded font-semibold",
                          isTabActive
                            ? "bg-white/20 text-white"
                            : activeCount > 0
                              ? "bg-primary/10 text-primary font-bold"
                              : "bg-muted text-muted-foreground/60"
                        )}>
                          {activeCount > 0 ? `${activeCount}/${ids.length}` : ids.length}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* ── Content: Categorized Module Groups ── */}
              <CardContent className="p-4 md:p-5 space-y-3.5 max-h-[calc(100vh-320px)] overflow-y-auto custom-scrollbar">
                {filteredGroups.map(group => {
                  const ids = group.permissions.map(p => p.id)
                  const checkedCount = ids.filter(id => editPerms.has(id)).length
                  const allChecked   = checkedCount === ids.length
                  const someChecked  = checkedCount > 0 && !allChecked
                  const Icon = group.icon

                  return (
                    <div
                      key={group.module}
                      className="rounded-xl border border-border/50 bg-card overflow-hidden shadow-2xs"
                    >
                      {/* Module group bar — click to toggle entire module */}
                      <div className="flex items-center justify-between px-3.5 py-2 bg-muted/30 border-b border-border/40 gap-2">
                        <button
                          type="button"
                          className="flex items-center gap-2.5 text-left flex-1 hover:opacity-80 transition-opacity"
                          onClick={() => toggleModule(group)}
                        >
                          <div className={cn(
                            "w-5 h-5 rounded flex items-center justify-center transition-colors",
                            allChecked
                              ? "bg-primary text-primary-foreground"
                              : someChecked
                                ? "bg-primary/20 text-primary border border-primary/40"
                                : "border border-muted-foreground/30 bg-background"
                          )}>
                            {allChecked ? (
                              <Check className="h-3 w-3 stroke-[3]" />
                            ) : someChecked ? (
                              <span className="w-2 h-0.5 bg-primary rounded-full" />
                            ) : null}
                          </div>

                          <div className="flex items-center gap-2">
                            <Icon className={cn("w-3.5 h-3.5", group.accent.text)} />
                            <span className="text-xs font-bold text-foreground">
                              {group.displayName}
                            </span>
                          </div>
                        </button>

                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "text-[10px] px-1.5 py-0.5 rounded font-bold tabular-nums",
                            checkedCount > 0
                              ? "bg-primary/10 text-primary border border-primary/20"
                              : "text-muted-foreground/60"
                          )}>
                            {checkedCount} / {ids.length} granted
                          </span>
                        </div>
                      </div>

                      {/* Permissions Checkbox Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-px bg-border/20">
                        {group.permissions.map(perm => {
                          const isChecked = editPerms.has(perm.id)
                          return (
                            <label
                              key={perm.id}
                              className={cn(
                                "flex items-start gap-2.5 px-3 py-2 cursor-pointer transition-colors duration-150",
                                isChecked
                                  ? "bg-primary/[0.03] hover:bg-primary/[0.06]"
                                  : "bg-card hover:bg-muted/30"
                              )}
                            >
                              <Checkbox
                                id={`perm-${perm.id}`}
                                checked={isChecked}
                                onCheckedChange={() => togglePerm(perm.id)}
                                className="mt-0.5 data-[state=checked]:bg-primary"
                              />
                              <div className="min-w-0 flex-1">
                                <p className={cn(
                                  "text-[11.5px] font-medium leading-snug line-clamp-1",
                                  isChecked ? "text-foreground font-semibold" : "text-muted-foreground/80"
                                )}>
                                  {cleanPermName(perm.name)}
                                </p>
                                <p className="text-[9.5px] text-muted-foreground/50 font-mono leading-none mt-0.5 truncate">
                                  {perm.slug}
                                </p>
                              </div>
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}

                {filteredGroups.length === 0 && (
                  <div className="text-center py-12 rounded-xl border border-dashed border-border/60 bg-muted/10 text-xs text-muted-foreground">
                    <Filter className="w-6 h-6 mx-auto mb-2 text-muted-foreground/40" />
                    No permissions match your search or filter
                  </div>
                )}
              </CardContent>

              {/* ── Sticky Bottom Action Bar (When unsaved changes exist) ── */}
              {hasChanges && (
                <div className="border-t border-border/60 bg-background/95 backdrop-blur-sm p-3 px-5 flex items-center justify-between gap-3 shadow-md">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                    <span className="text-xs font-semibold text-foreground">
                      You have modified permissions for <strong>{selectedRole.name}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleResetPerms}
                      disabled={savingPerms}
                      className="h-7 px-3 text-xs"
                    >
                      Discard
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSavePerms}
                      disabled={savingPerms}
                      className="h-7 px-3.5 text-xs font-semibold bg-primary hover:bg-primary/90 shadow-sm"
                    >
                      {savingPerms ? (
                        <>
                          <Loader2 className="h-3 w-3 mr-1.5 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="h-3 w-3 mr-1.5" />
                          Save Changes
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          ) : (
            <div className="rounded-2xl border border-dashed border-border/70 bg-card/50 flex flex-col items-center justify-center py-24 gap-3 text-muted-foreground shadow-2xs">
              <Shield className="h-12 w-12 text-primary/30" />
              <p className="text-sm font-semibold text-foreground">Select a role to configure permissions</p>
              <p className="text-xs text-muted-foreground">Choose any role from the sidebar to inspect its access matrix</p>
            </div>
          )}
        </div>

      </div>

      <RoleFormModal
        open={roleModalOpen}
        onClose={() => { setRoleModalOpen(false); setEditingRole(null) }}
        role={editingRole}
        permissionGroups={allProcessedGroups}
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
