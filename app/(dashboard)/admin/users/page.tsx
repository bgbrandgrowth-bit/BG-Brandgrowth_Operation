"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import {
  Plus, Search, Edit2, Trash2, Download, Users, Building2, SlidersHorizontal,
  Briefcase, ChevronLeft, ChevronRight, Eye, UserCheck, UserX, X, Bot, Loader2,
} from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatDate } from "@/lib/utils"
import { useState, useEffect, useRef, type ElementType } from "react"
import { useSearchParams } from "next/navigation"
import { usersApi, rolesApi, departmentsApi, positionsApi } from "@/lib/admin-api"
import { PageSkeleton } from "@/components/ui/skeleton-loader"
import { USERS_CACHE_TTL_MS, getUsersCache, setUsersCache, setUsersFetchInFlight } from "@/lib/admin-cache"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { UserFormModal } from "@/components/admin/user-form-modal"
import { ClientFormModal } from "@/components/admin/client-form-modal"
import { DeleteConfirmDialog } from "@/components/admin/delete-confirm-dialog"
import { BulkActionsDialog } from "@/components/admin/bulk-actions-dialog"
import { DepartmentFormModal } from "@/components/admin/department-form-modal"
import { PositionFormModal } from "@/components/admin/position-form-modal"
import { useAuth } from "@/contexts/auth-context"

// ─── Types ────────────────────────────────────────────────────────────────────

interface User {
  id: number
  name: string
  email: string
  employee_id?: string
  phone?: string
  avatar: string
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
  contract_type?: string
  salary?: number | null
  salary_currency?: string | null
  salary_period?: string | null
  roles?: Array<{ id: number; name: string; slug: string }>
}

interface Stats {
  total: number
  active: number
  inactive: number
  online?: number
}

interface Role {
  id: number
  name: string
  slug: string
  users_count: number
  permissions_count: number
}

interface Department {
  id: number
  name: string
  slug?: string
  description?: string
  manager_id?: number
  manager?: { id: number; name: string }
  color?: string
  code?: string
  is_active?: boolean
  users_count?: number
}

interface Position {
  id: number
  name: string
  slug?: string
  description?: string
  department_id?: number
  department?: { id: number; name: string }
  level?: string
  is_active?: boolean
  users_count?: number
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const WORK_TYPE_COLORS: Record<string, string> = {
  "full-time": "bg-blue-100 text-blue-700",
  "part-time": "bg-yellow-100 text-yellow-700",
  remote: "bg-green-100 text-green-700",
  hybrid: "bg-purple-100 text-purple-700",
  freelance: "bg-orange-100 text-orange-700",
}

const CONTRACT_TYPE_COLORS: Record<string, string> = {
  staff_fulltime:   "bg-emerald-100 text-emerald-700",
  staff_parttime:   "bg-sky-100 text-sky-700",
  intern_weekly:    "bg-violet-100 text-violet-700",
  intern_probation: "bg-indigo-100 text-indigo-700",
  staff_probation:  "bg-rose-100 text-rose-700",
}

const CONTRACT_TYPE_LABELS: Record<string, string> = {
  staff_fulltime:   "Full-time Staff",
  staff_parttime:   "Part-time Staff",
  staff_probation:  "Staff Probation",
  intern_probation: "Intern Probation",
  intern_weekly:    "Intern (Weekly)",
}

const LEVEL_BADGE: Record<string, string> = {
  junior: "bg-slate-100 text-slate-600",
  mid: "bg-blue-100 text-blue-600",
  senior: "bg-purple-100 text-purple-600",
  lead: "bg-indigo-100 text-indigo-700",
  manager: "bg-emerald-100 text-emerald-700",
  director: "bg-amber-100 text-amber-700",
}

// ─── Compact stat card ──────────────────────────────────────────────────────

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

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function UsersPage() {
  const initialCache = getUsersCache()
  const searchParams = useSearchParams()
  const { user: authUser, hasAnyPermission, hasAnyRole } = useAuth()

  const canCreateUsers = hasAnyPermission(["users.create", "users.edit"])
  const canEditUsers = hasAnyPermission(["users.edit"])
  const canDeleteUsers = hasAnyPermission(["users.delete"])
  const canBulkManageUsers = canEditUsers || canDeleteUsers || hasAnyPermission(["users.roles"])
  const canEditUserRecord = (targetUserId: number) => canEditUsers || authUser?.id === targetUserId
  const canDeleteUserRecord = (targetUserId: number) => canDeleteUsers && authUser?.id !== targetUserId
  // ── Data state ────────────────────────────────────────────────────────────
  const [users, setUsers] = useState<User[]>(() => initialCache?.users ?? [])
  const [stats, setStats] = useState<Stats | null>(() => initialCache?.stats ?? null)
  const [roles, setRoles] = useState<Role[]>(() => initialCache?.roles ?? [])
  const [departments, setDepartments] = useState<Department[]>(() => initialCache?.departments ?? [])
  const [positions, setPositions] = useState<Position[]>(() => (initialCache as any)?.positions ?? [])
  const [loading, setLoading] = useState(() => !initialCache || Date.now() - (initialCache?.timestamp ?? 0) > USERS_CACHE_TTL_MS)
  const [error, setError] = useState<string | null>(null)
  const loadingRef = useRef(false)
  const pendingRefreshRef = useRef(false)

  // ── Filter state ──────────────────────────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [departmentFilter, setDepartmentFilter] = useState("all")
  const [scopedDeptId, setScopedDeptId] = useState<number | null>(null)  // non-null = department-scoped access
  const [roleFilter, setRoleFilter] = useState("all")
  const [workTypeFilter, setWorkTypeFilter] = useState("all")
  const [showFilters, setShowFilters] = useState(false)
  const [perPage, setPerPage] = useState(25)
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedUsers, setSelectedUsers] = useState<number[]>([])
  const [deptSearch, setDeptSearch] = useState("")
  const [clientSearch, setClientSearch] = useState("")
  const [systemSearch, setSystemSearch] = useState("")

  // ── Modal state ───────────────────────────────────────────────────────────
  const [userModalOpen, setUserModalOpen]       = useState(false)
  const [userModalMode, setUserModalMode]       = useState<'view' | 'add' | 'edit'>('add')
  const [userModalUserId, setUserModalUserId]   = useState<number | null>(null)
  const [deleteUserOpen, setDeleteUserOpen] = useState(false)
  const [deletingUser, setDeletingUser] = useState<User | null>(null)
  const [bulkActionsOpen, setBulkActionsOpen] = useState(false)

  const [deptModalOpen, setDeptModalOpen] = useState(false)
  const [editingDept, setEditingDept] = useState<Department | null>(null)
  const [deleteDeptOpen, setDeleteDeptOpen] = useState(false)
  const [deletingDept, setDeletingDept] = useState<Department | null>(null)

  const [posModalOpen, setPosModalOpen] = useState(false)
  const [editingPos, setEditingPos] = useState<Position | null>(null)
  const [defaultPosDeptId, setDefaultPosDeptId] = useState<number | undefined>(undefined)
  const [deletePosOpen, setDeletePosOpen] = useState(false)
  const [deletingPos, setDeletingPos] = useState<Position | null>(null)

  // ── Client modal state ─────────────────────────────────────────────────
  const [clientModalOpen, setClientModalOpen]   = useState(false)
  const [clientModalMode, setClientModalMode]   = useState<'add' | 'view' | 'edit'>('add')
  const [clientModalUserId, setClientModalUserId] = useState<number | null>(null)



  // ── Auto-open view modal from URL params (?user=id) ───────────────────────
  useEffect(() => {
    const userIdParam = searchParams.get('user')
    if (userIdParam) {
      const id = Number(userIdParam)
      if (id) {
        setUserModalUserId(id)
        setUserModalMode('view')
        setUserModalOpen(true)
      }
    }
  }, [searchParams])

  // ── Load data ─────────────────────────────────────────────────────────────
  useEffect(() => {
    // Reset any stale in-flight flag from a previous component instance
    // (happens when user navigates away and back while a fetch was in progress)
    setUsersFetchInFlight(false)

    const cache = getUsersCache()
    const fresh = cache && Date.now() - cache.timestamp <= USERS_CACHE_TTL_MS
    if (fresh) {
      setLoading(false)
      // Background refresh to keep data current
      if (!loadingRef.current) loadData(true)
      return
    }
    // No cache or stale cache: always do a foreground load so the skeleton
    // is always dismissed (background=true loads skip setLoading in finally)
    if (!loadingRef.current) loadData(false)

    // Cleanup: release the in-flight flag if this component unmounts mid-fetch
    return () => {
      setUsersFetchInFlight(false)
    }
  }, [])

  const loadData = async (background = false) => {
    if (loadingRef.current) {
      // Queue a background refresh to run after the current load finishes
      if (background) pendingRefreshRef.current = true
      return
    }
    loadingRef.current = true
    setUsersFetchInFlight(true)
    if (!background) setLoading(true)
    setError(null)
    try {
      const [usersRes, statsRes, rolesRes, deptsRes, posRes] = await Promise.all([
        usersApi.getAll({ per_page: 200, include_all: true }),
        usersApi.getStats(),
        rolesApi.getAll(),
        departmentsApi.getAll(),
        positionsApi.getAll(),
      ])

      const nextUsers = usersRes?.success && usersRes.data?.data ? usersRes.data.data : users
      const nextStats = statsRes?.success ? statsRes.data : stats

      // Detect department-scoped manager
      const deptScope: number | null = usersRes?.scoped_department_id ?? null
      setScopedDeptId(deptScope)
      if (deptScope !== null) setDepartmentFilter(String(deptScope))
      const nextRoles = rolesRes?.success ? (rolesRes.data?.data ?? rolesRes.data ?? []) : roles
      const nextDepts = deptsRes?.success
        ? (Array.isArray(deptsRes.data) ? deptsRes.data : deptsRes.data?.data ?? [])
        : departments
      const nextPos = posRes?.success ? (posRes.data ?? []) : positions

      setUsers(nextUsers)
      setStats(nextStats)
      setRoles(nextRoles)
      setDepartments(nextDepts)
      setPositions(nextPos)
      setUsersCache({
        users: nextUsers,
        stats: nextStats,
        roles: nextRoles,
        departments: nextDepts,
        positions: nextPos,
        timestamp: Date.now(),
      } as any)
    } catch (e: any) {
      if (!background) setError(e.message || "Failed to load data")
    } finally {
      if (!background) setLoading(false)
      // Safety net: if loading is still true after a background load, dismiss it
      else setLoading(prev => prev ? false : prev)
      loadingRef.current = false
      setUsersFetchInFlight(false)
      // Execute any queued refresh that arrived while we were loading
      if (pendingRefreshRef.current) {
        pendingRefreshRef.current = false
        loadData(true)
      }
    }
  }

  useAutoRefresh(loadData, 60_000)

  // ── User filtering / pagination ────────────────────────────────────────────
  // Staff users only — clients and admin accounts shown in their own tabs
  const isSystemOrAdmin = (u: User) =>
    u.roles?.some((r) => r.slug === 'client' || r.slug === 'admin' || r.slug === 'super_admin')

  const staffUsers = users.filter((u) => !isSystemOrAdmin(u))

  // Client accounts — users with the 'client' role
  const clientUsers = users
    .filter((u) => u.roles?.some((r) => r.slug === 'client'))

  // System accounts — users with admin-class roles
  const systemUsers = users
    .filter((u) => u.roles?.some((r) =>
      r.slug === 'admin' || r.slug === 'super_admin'
    ))

  const filteredUsers = staffUsers.filter((u) => {
    const s = searchQuery.toLowerCase()
    const matchSearch =
      !s ||
      u.name.toLowerCase().includes(s) ||
      u.email.toLowerCase().includes(s) ||
      (u.employee_id || "").toLowerCase().includes(s) ||
      (u.position || "").toLowerCase().includes(s)
    const matchStatus =
      statusFilter === "all" || (statusFilter === "active" ? u.is_active : !u.is_active)
    const matchDept =
      departmentFilter === "all" ||
      u.department === departmentFilter ||
      String(u.department_id) === departmentFilter
    const matchRole =
      roleFilter === "all" || u.roles?.some((r) => r.slug === roleFilter)
    const matchWork =
      workTypeFilter === "all" || u.work_type === workTypeFilter
    return matchSearch && matchStatus && matchDept && matchRole && matchWork
  })

  const totalPages = Math.ceil(filteredUsers.length / perPage)
  const paginated = filteredUsers.slice((currentPage - 1) * perPage, currentPage * perPage)

  // ── User actions ──────────────────────────────────────────────────────────
  const openUserDetail = (userId: number) => {
    setUserModalUserId(userId)
    setUserModalMode('view')
    setUserModalOpen(true)
  }

  const handleToggleActive = async (user: User) => {
    try {
      await usersApi.update(user.id, { is_active: !user.is_active })
      setUsersCache(null)
      loadData(true)
    } catch {}
  }

  const confirmDeleteUser = async () => {
    if (!deletingUser) return
    const res = await usersApi.delete(deletingUser.id)
    if (res?.success) {
      setUsersCache(null)
      loadData(true)
      setDeleteUserOpen(false)
      setDeletingUser(null)
    } else {
      throw new Error(res?.message ?? 'Cannot delete this user.')
    }
  }

  const handleExportCsv = async () => {
    try { await usersApi.exportCsv({ search: searchQuery || undefined }) } catch {}
  }

  const toggleSelectAll = () => {
    if (!canBulkManageUsers) return
    setSelectedUsers(
      selectedUsers.length === paginated.length ? [] : paginated.map((u) => u.id)
    )
  }

  // ── Department actions ────────────────────────────────────────────────────
  const confirmDeleteDept = async () => {
    if (!deletingDept) return
    const res = await departmentsApi.delete(deletingDept.id)
    if (res?.success) {
      setUsersCache(null); loadData(true); setDeleteDeptOpen(false); setDeletingDept(null)
    } else {
      throw new Error(res?.message ?? 'Cannot delete this department.')
    }
  }

  // ── Position actions ──────────────────────────────────────────────────────
  const confirmDeletePos = async () => {
    if (!deletingPos) return
    const res = await positionsApi.delete(deletingPos.id)
    if (res?.success) {
      setUsersCache(null); loadData(true); setDeletePosOpen(false); setDeletingPos(null)
    } else {
      throw new Error(res?.message ?? 'Cannot delete this position.')
    }
  }

  // ── Filtered depts / positions ────────────────────────────────────────────
  const filteredDepts = departments.filter(
    (d) =>
      !deptSearch ||
      d.name.toLowerCase().includes(deptSearch.toLowerCase()) ||
      (d.code || "").toLowerCase().includes(deptSearch.toLowerCase())
  )

  // ─────────────────────────────────────────────────────────────────────────

  if (loading)
    return (
      <main className="main-content">
        <header className="border-b bg-card px-4 md:px-6 py-2.5">
          <h1 className="text-base font-bold">People Management</h1>
          <p className="text-xs text-muted-foreground">Users · Departments · Positions</p>
        </header>
        <div className="p-3 md:p-5">
          <PageSkeleton />
        </div>
      </main>
    )

  return (
    <div className="w-full p-3 md:p-4 space-y-3">

      {/* ── Page Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-border/40">
        <div>
          <h1 className="text-sm md:text-base font-bold text-foreground leading-tight">People & Access Directory</h1>
          <p className="text-[11px] text-muted-foreground">Manage organization users, roles, teams, and departments</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleExportCsv} className="h-7 px-2.5 text-xs gap-1.5">
            <Download className="h-3 w-3" />
            <span className="hidden sm:inline">Export CSV</span>
          </Button>
          {canCreateUsers && (
            <Button size="sm" onClick={() => { setUserModalUserId(null); setUserModalMode('add'); setUserModalOpen(true) }} className="h-7 px-2.5 text-xs gap-1.5">
              <Plus className="h-3 w-3" />
              <span>Add User</span>
            </Button>
          )}
        </div>
      </div>

      {/* ── Stats Row ── */}
      <div className="grid gap-2 grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users}     label="Total Users"   value={stats?.total ?? 0}    sub={`${stats?.active ?? 0} active · ${stats?.inactive ?? 0} inactive`} accent="bg-blue-600"    />
        <StatCard icon={UserCheck} label="Active"        value={stats?.active ?? 0}   sub="Currently active"                      accent="bg-emerald-600" />
        <StatCard icon={UserX}     label="Inactive"      value={stats?.inactive ?? 0} sub="Deactivated accounts"                   accent="bg-rose-500"    />
        <StatCard icon={Building2} label="Departments"   value={departments.length}   sub={`${positions.length} position${positions.length !== 1 ? 's' : ''}`} accent="bg-purple-600"  />
      </div>

      {/* ── Tabs ── */}
      <Tabs defaultValue="users" className="space-y-3">
        <TabsList className="h-8 p-0.5 bg-muted/40">
          <TabsTrigger value="users" className="h-7 text-xs px-2.5">
            <Users className="h-3.5 w-3.5 mr-1" />
            Users ({staffUsers.length})
          </TabsTrigger>
          <TabsTrigger value="departments" className="h-7 text-xs px-2.5">
            <Building2 className="h-3.5 w-3.5 mr-1" />
                Departments ({departments.length})
              </TabsTrigger>
              <TabsTrigger value="clients">
                <UserCheck className="h-3.5 w-3.5 mr-1.5" />
                Clients ({clientUsers.length})
              </TabsTrigger>
              <TabsTrigger value="system">
                <Bot className="h-3.5 w-3.5 mr-1.5" />
                System ({systemUsers.length})
              </TabsTrigger>
            </TabsList>

            {/* ════ USERS TAB ════════════════════════════════════════════ */}
            <TabsContent value="users" className="space-y-4">

              {/* Filter Bar */}
              {/* Search + Filter toggle */}
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search name, email, ID, position…"
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1) }}
                    className="w-full rounded-md border bg-background py-2 pl-9 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <Button
                  variant={showFilters || [statusFilter, departmentFilter, roleFilter, workTypeFilter].some(v => v !== "all") ? "default" : "outline"}
                  className="gap-2 shrink-0"
                  onClick={() => setShowFilters(v => !v)}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  Filters
                  {[statusFilter, departmentFilter, roleFilter, workTypeFilter].filter(v => v !== "all").length > 0 && (
                    <span className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white/20 text-[10px] font-bold">
                      {[statusFilter, departmentFilter, roleFilter, workTypeFilter].filter(v => v !== "all").length}
                    </span>
                  )}
                </Button>
              </div>

              {/* Collapsible filter panel */}
              {showFilters && (
                <Card className="border-dashed">
                  <CardContent className="p-3">
                    <div className="flex flex-wrap gap-2 items-center">
                      <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setCurrentPage(1) }}>
                        <SelectTrigger className="w-[130px]">
                          <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Status</SelectItem>
                          <SelectItem value="active">Active</SelectItem>
                          <SelectItem value="inactive">Inactive</SelectItem>
                        </SelectContent>
                      </Select>
                      <Select value={departmentFilter} onValueChange={(v) => { if (scopedDeptId === null) { setDepartmentFilter(v); setCurrentPage(1) } }} disabled={scopedDeptId !== null}>
                        <SelectTrigger className="w-[155px]">
                          <SelectValue placeholder="Department" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Departments</SelectItem>
                          {departments.map((d) => (
                            <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {scopedDeptId !== null && (
                        <span className="text-xs text-muted-foreground italic">Dept. scoped view</span>
                      )}
                      <Select value={roleFilter} onValueChange={(v) => { setRoleFilter(v); setCurrentPage(1) }}>
                        <SelectTrigger className="w-[130px]">
                          <SelectValue placeholder="Role" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Roles</SelectItem>
                          {roles.map((r) => (
                            <SelectItem key={r.id} value={r.slug}>{r.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select value={workTypeFilter} onValueChange={(v) => { setWorkTypeFilter(v); setCurrentPage(1) }}>
                        <SelectTrigger className="w-[140px]">
                          <SelectValue placeholder="Work Type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Work Types</SelectItem>
                          {["full-time", "part-time", "remote", "hybrid", "freelance"].map((t) => (
                            <SelectItem key={t} value={t}>
                              {t.charAt(0).toUpperCase() + t.slice(1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {[statusFilter, departmentFilter, roleFilter, workTypeFilter].some(v => v !== "all") && (
                        <button
                          onClick={() => { setStatusFilter("all"); setDepartmentFilter("all"); setRoleFilter("all"); setWorkTypeFilter("all"); setCurrentPage(1) }}
                          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground ml-auto"
                        >
                          <X className="h-3 w-3" /> Clear filters
                        </button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Bulk Actions Bar */}
              {selectedUsers.length > 0 && canBulkManageUsers && (
                <Card className="border-primary/40 bg-primary/5">
                  <CardContent className="py-3 px-4 flex items-center justify-between">
                    <span className="text-sm font-medium">
                      {selectedUsers.length} user{selectedUsers.length !== 1 ? "s" : ""} selected
                    </span>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setSelectedUsers([])}>
                        Clear
                      </Button>
                      <Button size="sm" onClick={() => setBulkActionsOpen(true)}>
                        <Users className="h-4 w-4 mr-1.5" />
                        Bulk Actions
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Users Table */}
              <Card>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b bg-muted/40">
                        <th className="p-3 w-10">
                          <Checkbox
                            checked={selectedUsers.length === paginated.length && paginated.length > 0}
                            disabled={!canBulkManageUsers}
                            onCheckedChange={toggleSelectAll}
                          />
                        </th>
                        <th className="p-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          User
                        </th>
                        <th className="p-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">
                          Position / Dept
                        </th>
                        <th className="p-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">
                          Work Type
                        </th>
                        <th className="p-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">
                          Contract
                        </th>
                        <th className="p-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden xl:table-cell">
                          Last Login
                        </th>
                        <th className="p-3 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Active
                        </th>
                        <th className="p-3 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginated.map((user) => (
                        <tr key={user.id} className="border-b hover:bg-muted/30 transition-colors">
                          <td className="px-3 py-1.5">
                            <Checkbox
                              checked={selectedUsers.includes(user.id)}
                              disabled={!canBulkManageUsers}
                              onCheckedChange={() =>
                                setSelectedUsers((prev) =>
                                  prev.includes(user.id)
                                    ? prev.filter((id) => id !== user.id)
                                    : [...prev, user.id]
                                )
                              }
                            />
                          </td>

                          {/* User Cell */}
                          <td className="px-3 py-1.5">
                            <div className="flex items-center gap-2.5">
                              <div className="h-7 w-7 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-semibold text-xs flex-shrink-0">
                                {user.avatar}
                              </div>
                              <div className="min-w-0">
                                <button
                                  onClick={() => openUserDetail(user.id)}
                                  className="text-xs font-semibold hover:text-primary transition-colors text-left truncate max-w-[150px] block"
                                >
                                  {user.name}
                                </button>
                                <p className="text-[10px] text-muted-foreground truncate">
                                  {user.email}
                                </p>
                                {user.employee_id && (
                                  <p className="text-[9.5px] text-muted-foreground/70">{user.employee_id}</p>
                                )}
                                {user.roles && user.roles.length > 0 && (
                                  <div className="flex flex-wrap gap-1 mt-0.5">
                                    {user.roles.slice(0, 2).map(r => (
                                      <span key={r.id} className="inline-flex items-center rounded-full bg-muted px-1.5 py-0 text-[9px] font-medium text-muted-foreground">
                                        {r.name}
                                      </span>
                                    ))}
                                    {user.roles.length > 2 && (
                                      <span className="inline-flex items-center rounded-full bg-muted px-1.5 py-0 text-[9px] font-medium text-muted-foreground">
                                        +{user.roles.length - 2}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Position / Dept */}
                          <td className="px-3 py-1.5 hidden md:table-cell">
                            <div className="text-xs font-medium">
                              {user.position_label || user.position || (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              {user.department_label || user.department || "—"}
                            </div>
                          </td>

                          {/* Work Type */}
                          <td className="px-3 py-1.5 hidden lg:table-cell">
                            {user.work_type ? (
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0 text-[10px] font-medium ${WORK_TYPE_COLORS[user.work_type] || "bg-gray-100 text-gray-600"}`}
                              >
                                {user.work_type}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs">—</span>
                            )}
                          </td>

                          {/* Contract */}
                          <td className="px-3 py-1.5 hidden lg:table-cell">
                            {user.contract_type ? (
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0 text-[10px] font-medium ${CONTRACT_TYPE_COLORS[user.contract_type] || "bg-gray-100 text-gray-600"}`}
                              >
                                {CONTRACT_TYPE_LABELS[user.contract_type] ?? user.contract_type}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs">—</span>
                            )}
                          </td>

                          {/* Last Login */}
                          <td className="px-3 py-1.5 hidden xl:table-cell text-[10px] text-muted-foreground">
                            {user.last_login_at
                              ? formatDate(new Date(user.last_login_at))
                              : "Never"}
                          </td>

                          {/* Active Toggle */}
                          <td className="px-3 py-1.5 text-center">
                            <Switch
                              checked={user.is_active}
                              disabled={!canEditUsers}
                              onCheckedChange={() => handleToggleActive(user)}
                              className="scale-90"
                            />
                          </td>

                          {/* Actions */}
                          <td className="px-3 py-1.5 text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => { setUserModalUserId(user.id); setUserModalMode('view'); setUserModalOpen(true) }}
                                title="View"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              {canEditUserRecord(user.id) && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => { setUserModalUserId(user.id); setUserModalMode('edit'); setUserModalOpen(true) }}
                                  title="Edit"
                                >
                                  <Edit2 className="h-4 w-4" />
                                </Button>
                              )}
                              {canDeleteUserRecord(user.id) && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => { setDeletingUser(user); setDeleteUserOpen(true) }}
                                  title="Delete"
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}

                      {paginated.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-16 text-center text-muted-foreground">
                            <Users className="h-10 w-10 mx-auto mb-3 opacity-30" />
                            <p>No users found matching your filters</p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {filteredUsers.length > perPage && (
                  <div className="flex items-center justify-between p-4 border-t">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span>Rows per page:</span>
                      <Select
                        value={String(perPage)}
                        onValueChange={(v) => { setPerPage(Number(v)); setCurrentPage(1) }}
                      >
                        <SelectTrigger className="w-[70px] h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[25, 50, 100].map((n) => (
                            <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <span>{filteredUsers.length} total</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-sm text-muted-foreground mr-2">
                        Page {currentPage} / {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            </TabsContent>

            {/* ════ DEPARTMENTS TAB ══════════════════════════════════════ */}
            <TabsContent value="departments" className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="relative flex-1 max-w-xs">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search departments…"
                    value={deptSearch}
                    onChange={(e) => setDeptSearch(e.target.value)}
                    className="w-full rounded-md border bg-background py-2 pl-9 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                {canEditUsers && (
                  <Button
                    size="sm"
                    onClick={() => { setEditingDept(null); setDeptModalOpen(true) }}
                  >
                    <Plus className="h-4 w-4 mr-1.5" />
                    New Department
                  </Button>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredDepts.map((dept) => (
                  <Card key={dept.id} className="overflow-hidden hover:shadow-md transition-shadow">
                    {/* Color accent bar */}
                    <div className="h-1.5" style={{ backgroundColor: dept.color || "#6366f1" }} />
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold truncate">{dept.name}</h3>
                          {dept.code && (
                            <p className="text-xs text-muted-foreground font-mono">{dept.code}</p>
                          )}
                        </div>
                        {canEditUsers && (
                          <div className="flex gap-1 ml-2 flex-shrink-0">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => { setEditingDept(dept); setDeptModalOpen(true) }}
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                            {canDeleteUsers && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => { setDeletingDept(dept); setDeleteDeptOpen(true) }}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            )}
                          </div>
                        )}
                      </div>

                      {dept.description && (
                        <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                          {dept.description}
                        </p>
                      )}

                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-1.5 text-muted-foreground">
                          <Users className="h-3.5 w-3.5" />
                          <span>
                            {dept.users_count ?? 0}{" "}
                            member{(dept.users_count ?? 0) !== 1 ? "s" : ""}
                          </span>
                        </span>
                        {dept.manager && (
                          <span className="text-xs text-muted-foreground truncate max-w-[110px]">
                            mgr: {dept.manager.name}
                          </span>
                        )}
                      </div>

                      {dept.is_active === false && (
                        <Badge variant="secondary" className="mt-2 text-xs">
                          Inactive
                        </Badge>
                      )}

                      {/* ── Positions under this department ── */}
                      <div className="mt-3 pt-3 border-t">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1">
                            <Briefcase className="h-3 w-3" /> Positions
                          </p>
                          {canEditUsers && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 px-2 text-xs"
                              onClick={() => { setEditingPos(null); setDefaultPosDeptId(dept.id); setPosModalOpen(true) }}
                            >
                              <Plus className="h-3 w-3 mr-1" /> Add
                            </Button>
                          )}
                        </div>
                        {positions.filter((p) => p.department_id === dept.id).length === 0 ? (
                          <p className="text-xs text-muted-foreground italic">No positions yet</p>
                        ) : (
                          <div className="space-y-1">
                            {positions.filter((p) => p.department_id === dept.id).map((pos) => (
                              <div key={pos.id} className="flex items-center justify-between rounded-md bg-muted/40 px-2 py-1">
                                <div className="min-w-0">
                                  <p className="text-xs font-medium truncate">{pos.name}</p>
                                  {pos.level && (
                                    <span className={`inline-flex items-center rounded-full px-1.5 py-0 text-[10px] font-medium ${LEVEL_BADGE[pos.level] || "bg-gray-100 text-gray-600"}`}>
                                      {pos.level}
                                    </span>
                                  )}
                                </div>
                                {canEditUsers && (
                                  <div className="flex gap-0.5 flex-shrink-0 ml-1">
                                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => { setEditingPos(pos); setPosModalOpen(true) }}>
                                      <Edit2 className="h-3 w-3" />
                                    </Button>
                                    {canDeleteUsers && (
                                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => { setDeletingPos(pos); setDeletePosOpen(true) }}>
                                        <Trash2 className="h-3 w-3 text-destructive" />
                                      </Button>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}

                {filteredDepts.length === 0 && (
                  <div className="col-span-full py-16 text-center text-muted-foreground">
                    <Building2 className="h-10 w-10 mx-auto mb-3 opacity-30" />
                    <p>No departments found</p>
                  </div>
                )}
              </div>
            </TabsContent>

            {/* ════ CLIENTS TAB ══════════════════════════════════════════ */}
            <TabsContent value="clients" className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search client accounts…"
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                    className="w-full rounded-md border bg-background py-2 pl-9 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                {canCreateUsers && (
                  <Button onClick={() => { setClientModalMode('add'); setClientModalUserId(null); setClientModalOpen(true) }}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add Client
                  </Button>
                )}
              </div>

              <Card>
                <CardContent className="p-0">
                  {clientUsers.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <Users className="h-10 w-10 text-muted-foreground/40 mb-3" />
                      <p className="text-sm font-medium text-muted-foreground">
                        {clientSearch ? 'No clients match your search' : 'No client accounts yet'}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Assign the <span className="font-semibold">Client</span> role to a user to grant portal access
                      </p>
                    </div>
                  ) : (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/40">
                          <th className="p-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">Client</th>
                          <th className="p-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">Roles</th>
                          <th className="p-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">Last Login</th>
                          <th className="p-3 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide">Active</th>
                          <th className="p-3 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clientUsers.map((u) => (
                          <tr key={u.id} className="border-b hover:bg-muted/30 transition-colors">
                            <td className="p-3">
                              <div className="flex items-center gap-3">
                                <div className="h-9 w-9 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">
                                  {u.avatar}
                                </div>
                                <div className="min-w-0">
                                  <button
                                    onClick={() => { setClientModalUserId(u.id); setClientModalMode('view'); setClientModalOpen(true) }}
                                    className="text-sm font-semibold hover:text-primary transition-colors text-left"
                                  >
                                    {u.name}
                                  </button>
                                  <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="p-3 hidden md:table-cell">
                              <div className="flex flex-wrap gap-1">
                                {(u.roles ?? []).map((r) => (
                                  <span key={r.id} className="inline-flex items-center rounded-full bg-purple-100 text-purple-700 px-2 py-0.5 text-xs font-medium">
                                    {r.name}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="p-3 hidden lg:table-cell">
                              <span className="text-xs text-muted-foreground">
                                {u.last_login_at ? formatDate(u.last_login_at) : '—'}
                              </span>
                            </td>
                            <td className="p-3 text-center">
                              <Switch
                                checked={u.is_active}
                                disabled={!canEditUsers}
                                onCheckedChange={() => handleToggleActive(u)}
                              />
                            </td>
                            <td className="p-3">
                              <div className="flex items-center justify-end gap-1">
                                <Button variant="ghost" size="sm" onClick={() => { setClientModalUserId(u.id); setClientModalMode('view'); setClientModalOpen(true) }} title="View">
                                  <Eye className="h-4 w-4" />
                                </Button>
                                {canEditUserRecord(u.id) && (
                                  <Button variant="ghost" size="sm" onClick={() => { setClientModalUserId(u.id); setClientModalMode('edit'); setClientModalOpen(true) }} title="Edit">
                                    <Edit2 className="h-4 w-4" />
                                  </Button>
                                )}
                                {canDeleteUserRecord(u.id) && (
                                  <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => { setDeletingUser(u); setDeleteUserOpen(true) }} title="Delete">
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* ════ SYSTEM USERS TAB ═════════════════════════════════ */}
            <TabsContent value="system" className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search system accounts…"
                    value={systemSearch}
                    onChange={(e) => setSystemSearch(e.target.value)}
                    className="w-full rounded-md border bg-background py-2 pl-9 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                {canCreateUsers && (
                  <Button onClick={() => { setUserModalUserId(null); setUserModalMode('add'); setUserModalOpen(true) }}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add System User
                  </Button>
                )}
              </div>

              <Card>
                <CardContent className="p-0">
                  {systemUsers.filter((u) => {
                    const s = systemSearch.toLowerCase()
                    return !s || u.name.toLowerCase().includes(s) || u.email.toLowerCase().includes(s)
                  }).length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <Bot className="h-10 w-10 text-muted-foreground/40 mb-3" />
                      <p className="text-sm font-medium text-muted-foreground">
                        {systemSearch ? 'No system accounts match your search' : 'No system accounts yet'}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Assign the <span className="font-semibold">System</span> role to a user to list it here
                      </p>
                    </div>
                  ) : (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/40">
                          <th className="p-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">Account</th>
                          <th className="p-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">Roles</th>
                          <th className="p-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">Last Login</th>
                          <th className="p-3 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide">Active</th>
                          <th className="p-3 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {systemUsers
                          .filter((u) => {
                            const s = systemSearch.toLowerCase()
                            return !s || u.name.toLowerCase().includes(s) || u.email.toLowerCase().includes(s)
                          })
                          .map((u) => (
                          <tr key={u.id} className="border-b hover:bg-muted/30 transition-colors">
                            <td className="p-3">
                              <div className="flex items-center gap-3">
                                <div className="h-9 w-9 rounded-full bg-gradient-to-br from-slate-500 to-slate-700 flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">
                                  <Bot className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                  <button
                                    onClick={() => { setUserModalUserId(u.id); setUserModalMode('view'); setUserModalOpen(true) }}
                                    className="text-sm font-semibold hover:text-primary transition-colors text-left"
                                  >
                                    {u.name}
                                  </button>
                                  <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="p-3 hidden md:table-cell">
                              <div className="flex flex-wrap gap-1">
                                {(u.roles ?? []).map((r) => (
                                  <span key={r.id} className="inline-flex items-center rounded-full bg-slate-100 text-slate-700 px-2 py-0.5 text-xs font-medium">
                                    {r.name}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="p-3 hidden lg:table-cell">
                              <span className="text-xs text-muted-foreground">
                                {u.last_login_at ? formatDate(u.last_login_at) : '—'}
                              </span>
                            </td>
                            <td className="p-3 text-center">
                              <Switch
                                checked={u.is_active}
                                disabled={!canEditUsers}
                                onCheckedChange={() => handleToggleActive(u)}
                              />
                            </td>
                            <td className="p-3">
                              <div className="flex items-center justify-end gap-1">
                                <Button variant="ghost" size="sm" onClick={() => { setUserModalUserId(u.id); setUserModalMode('view'); setUserModalOpen(true) }} title="View">
                                  <Eye className="h-4 w-4" />
                                </Button>
                                {canEditUserRecord(u.id) && (
                                  <Button variant="ghost" size="sm" onClick={() => { setUserModalUserId(u.id); setUserModalMode('edit'); setUserModalOpen(true) }} title="Edit">
                                    <Edit2 className="h-4 w-4" />
                                  </Button>
                                )}
                                {canDeleteUserRecord(u.id) && (
                                  <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => { setDeletingUser(u); setDeleteUserOpen(true) }} title="Delete">
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

          </Tabs>

        {/* Client Modal (view / add / edit) */}
        <ClientFormModal
          open={clientModalOpen}
          onClose={() => { setClientModalOpen(false); setClientModalUserId(null) }}
          mode={clientModalMode}
          userId={clientModalUserId}
          onSuccess={() => { setUsersCache(null); loadData(true) }}
        />

        {/* User Modal (view / add / edit) */}
        <UserFormModal
          open={userModalOpen}
          onClose={() => { setUserModalOpen(false); setUserModalUserId(null) }}
          mode={userModalMode}
          userId={userModalUserId}
          departments={departments}
          roles={roles}
          onSuccess={() => { setUserModalOpen(false); setUserModalUserId(null); setUsersCache(null); loadData(true) }}
        />

        {/* Delete User */}
        <DeleteConfirmDialog
          open={deleteUserOpen}
          onClose={() => { setDeleteUserOpen(false); setDeletingUser(null) }}
          onConfirm={confirmDeleteUser}
          title="Delete User"
          description="This action cannot be undone. The user and all their data will be permanently removed."
          itemName={deletingUser?.name}
        />

        {/* Bulk Actions */}
        <BulkActionsDialog
          open={bulkActionsOpen}
          onClose={() => { setBulkActionsOpen(false); setSelectedUsers([]) }}
          selectedUserIds={selectedUsers}
          onSuccess={() => { setUsersCache(null); loadData(true); setSelectedUsers([]) }}
        />

        {/* Department Create / Edit */}
        <DepartmentFormModal
          open={deptModalOpen}
          onClose={() => { setDeptModalOpen(false); setEditingDept(null) }}
          department={editingDept}
          users={users.map((u) => ({ id: u.id, name: u.name }))}
          onSuccess={() => { setDeptModalOpen(false); setUsersCache(null); loadData(true) }}
        />

        {/* Delete Department */}
        <DeleteConfirmDialog
          open={deleteDeptOpen}
          onClose={() => { setDeleteDeptOpen(false); setDeletingDept(null) }}
          onConfirm={confirmDeleteDept}
          title="Delete Department"
          description="Are you sure? Users in this department will be unassigned."
          itemName={deletingDept?.name}
        />

        {/* Position Create / Edit */}
        <PositionFormModal
          open={posModalOpen}
          onClose={() => { setPosModalOpen(false); setEditingPos(null); setDefaultPosDeptId(undefined) }}
          position={editingPos}
          departments={departments}
          defaultDepartmentId={defaultPosDeptId}
          onSuccess={() => { setPosModalOpen(false); setUsersCache(null); loadData(true) }}
        />

        {/* Delete Position */}
        <DeleteConfirmDialog
          open={deletePosOpen}
          onClose={() => { setDeletePosOpen(false); setDeletingPos(null) }}
          onConfirm={confirmDeletePos}
          title="Delete Position"
          description="This position will be removed. Users assigned to it will keep their title but lose the position link."
          itemName={deletingPos?.name}
        />

      </div>
  )
}
