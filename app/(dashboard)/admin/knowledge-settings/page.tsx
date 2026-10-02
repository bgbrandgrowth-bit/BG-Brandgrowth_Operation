"use client"

import { useState, useEffect, useCallback } from "react"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  Target, Users, Save, RefreshCw, Settings, Check, AlertCircle,
  ChevronRight, Edit2, RotateCcw, Share2, TrendingUp, BarChart2,
  Loader2, Search, UserCheck, Globe,
} from "lucide-react"
import { getAvatarUrl } from '@/lib/utils'
import { knowledgeSettingsApi, UserKpiRow, KpiOverviewUser } from "@/lib/knowledge-api"
import { appConfirm } from "@/lib/app-dialog"

// ── Helper ────────────────────────────────────────────────────────────────────

function getUserInitials(name: string) {
  return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
}

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 bg-muted rounded-full h-1.5">
        <div
          className={`h-1.5 rounded-full transition-all ${pct >= 100 ? "bg-green-500" : "bg-primary"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-muted-foreground w-8 text-right">{pct}%</span>
    </div>
  )
}

// ── Edit KPI Dialog ───────────────────────────────────────────────────────────

interface EditKpiDialogProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  user: UserKpiRow | null
  globalDefault: number
  onSave: (uploadsPerWeek: number, notes: string, isActive: boolean) => Promise<void>
}

function EditKpiDialog({ open, onOpenChange, user, globalDefault, onSave }: EditKpiDialogProps) {
  const [uploadsPerWeek, setUploadsPerWeek] = useState(1)
  const [notes, setNotes] = useState("")
  const [isActive, setIsActive] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (user) {
      setUploadsPerWeek(user.uploads_per_week ?? globalDefault)
      setNotes(user.notes ?? "")
      setIsActive(user.is_active)
    }
  }, [user, globalDefault])

  const handleSave = async () => {
    if (uploadsPerWeek < 0 || uploadsPerWeek > 20) {
      setError("Uploads per week must be between 0 and 20.")
      return
    }
    setLoading(true)
    setError(null)
    try {
      await onSave(uploadsPerWeek, notes, isActive)
      onOpenChange(false)
    } catch (e: any) {
      setError(e.message || "Failed to save.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            Edit KPI — {user?.user.name}
          </DialogTitle>
          <DialogDescription>
            Set a weekly upload KPI target for this user. Leave at global default to inherit the team target.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Uploads Per Week</Label>
            <div className="flex items-center gap-3">
              <Input
                type="number"
                min={0}
                max={20}
                className="w-24"
                value={uploadsPerWeek}
                onChange={(e) => setUploadsPerWeek(Number(e.target.value))}
              />
              <span className="text-xs text-muted-foreground">
                (Global default: {globalDefault})
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Set to 0 to exempt this user from the knowledge share KPI.
            </p>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <p className="text-sm font-medium">KPI Active</p>
              <p className="text-xs text-muted-foreground">
                Disable to pause tracking for this user
              </p>
            </div>
            <Switch
              checked={isActive}
              onCheckedChange={setIsActive}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="kpi-notes">Notes (optional)</Label>
            <Textarea
              id="kpi-notes"
              placeholder="Reason for override, special arrangement, etc."
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save KPI
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function KnowledgeShareSettingsPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [users, setUsers] = useState<UserKpiRow[]>([])
  const [globalDefault, setGlobalDefault] = useState(1)
  const [globalActive, setGlobalActive] = useState(true)
  const [globalNotes, setGlobalNotes] = useState("")
  const [overviewData, setOverviewData] = useState<{ users: KpiOverviewUser[] } | null>(null)

  const [search, setSearch] = useState("")
  const [editUser, setEditUser] = useState<UserKpiRow | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<"settings" | "overview">("settings")

  // ── Load ─────────────────────────────────────────────────────────────────

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [settingsRes, overviewRes] = await Promise.all([
        knowledgeSettingsApi.list(),
        knowledgeSettingsApi.kpiOverview(),
      ])
      if (settingsRes?.global_default) {
        setGlobalDefault(settingsRes.global_default.uploads_per_week ?? 1)
        setGlobalActive(settingsRes.global_default.is_active ?? true)
        setGlobalNotes(settingsRes.global_default.notes ?? "")
      }
      if (settingsRes?.users) setUsers(settingsRes.users)
      if (overviewRes) setOverviewData(overviewRes)
    } catch (e: any) {
      setError(e.message || "Failed to load settings.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])
  useAutoRefresh(loadData, 60_000)

  // ── Save global default ───────────────────────────────────────────────────

  const saveGlobalDefault = async () => {
    setSaving(true)
    setError(null)
    setSuccess(null)
    try {
      await knowledgeSettingsApi.updateGlobalDefault({
        uploads_per_week: globalDefault,
        is_active: globalActive,
        notes: globalNotes,
      })
      setSuccess("Global default saved successfully.")
      setTimeout(() => setSuccess(null), 3000)
      loadData()
    } catch (e: any) {
      setError(e.message || "Failed to save.")
    } finally {
      setSaving(false)
    }
  }

  // ── Per-user save ─────────────────────────────────────────────────────────

  const saveUserKpi = async (uploadsPerWeek: number, notes: string, isActive: boolean) => {
    if (!editUser) return
    await knowledgeSettingsApi.upsertUser(editUser.user.id, {
      uploads_per_week: uploadsPerWeek,
      is_active: isActive,
      notes,
    })
    loadData()
  }

  // ── Reset user to global default ──────────────────────────────────────────

  const resetUserToDefault = async (row: UserKpiRow) => {
    if (!row.setting_id) return
    if (!(await appConfirm(`Reset ${row.user.name} to global default?`))) return
    try {
      await knowledgeSettingsApi.resetUser(row.user.id)
      loadData()
    } catch (e: any) {
      setError(e.message || "Failed to reset.")
    }
  }

  // ── Filtered users ────────────────────────────────────────────────────────

  const filteredUsers = users.filter((u) =>
    !search || u.user.name.toLowerCase().includes(search.toLowerCase()) ||
    (u.user.department ?? "").toLowerCase().includes(search.toLowerCase())
  )

  const overrideCount = users.filter((u) => !u.uses_default).length
  const metKpiCount = overviewData?.users.filter((u) => u.met).length ?? 0
  const totalActiveUsers = overviewData?.users.length ?? 0

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Page Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-border/40">
        <div>
          <h1 className="text-sm md:text-base font-bold text-foreground leading-tight">Knowledge Share KPI Settings</h1>
          <p className="text-[11px] text-muted-foreground">Configure weekly upload targets, team benchmarks, and per-user KPI overrides</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => loadData()} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5">
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Status messages */}
      {error && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg border border-red-500/30 bg-red-500/10 text-xs text-red-600 dark:text-red-400">
          <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
          <p>{error}</p>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-400">
          <Check className="h-3.5 w-3.5 flex-shrink-0" />
          <p>{success}</p>
        </div>
      )}

      {/* ── Stat Chips ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <div className="rounded-lg border bg-card/80 px-3 py-2 flex items-center gap-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="p-1.5 rounded-md bg-blue-500/10 text-blue-500 shrink-0">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Global Target</p>
            <p className="text-sm font-bold text-foreground leading-none mt-1">{globalDefault}x <span className="text-[10px] font-normal text-muted-foreground">/ wk</span></p>
          </div>
        </div>
        <div className="rounded-lg border bg-card/80 px-3 py-2 flex items-center gap-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="p-1.5 rounded-md bg-violet-500/10 text-violet-500 shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Total Users</p>
            <p className="text-sm font-bold text-foreground leading-none mt-1">{users.length}</p>
          </div>
        </div>
        <div className="rounded-lg border bg-card/80 px-3 py-2 flex items-center gap-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="p-1.5 rounded-md bg-amber-500/10 text-amber-500 shrink-0">
            <Settings className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">Custom Targets</p>
            <p className="text-sm font-bold text-foreground leading-none mt-1">{overrideCount}</p>
          </div>
        </div>
        <div className="rounded-lg border bg-card/80 px-3 py-2 flex items-center gap-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="p-1.5 rounded-md bg-emerald-500/10 text-emerald-500 shrink-0">
            <UserCheck className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">KPI Met This Wk</p>
            <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 leading-none mt-1">{metKpiCount} <span className="text-[10px] font-normal text-muted-foreground">of {totalActiveUsers}</span></p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border/50">
        {(["settings", "overview"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1.5 text-xs font-medium border-b-2 transition-colors capitalize ${
              activeTab === tab
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab === "settings" ? "⚙️ KPI Settings" : "📊 This Week's Overview"}
          </button>
        ))}
      </div>

          {/* ── SETTINGS TAB ── */}
          {activeTab === "settings" && (
            <div className="space-y-6">
              {/* Global Default */}
              <Card className="border shadow-none bg-card">
                <CardHeader className="p-3 pb-2">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-primary" />
                    <div>
                      <CardTitle className="text-xs font-semibold">Global Default KPI</CardTitle>
                      <CardDescription className="text-[11px]">
                        Applied to all users who don't have a per-user override.
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-3 pt-0 space-y-2.5">
                  <div className="grid gap-2.5 md:grid-cols-3 items-end">
                    <div className="space-y-1">
                      <Label className="text-xs">Uploads Per Week</Label>
                      <Input
                        type="number"
                        min={0}
                        max={20}
                        className="w-28 h-8 text-xs"
                        value={globalDefault}
                        onChange={(e) => setGlobalDefault(Number(e.target.value))}
                      />
                    </div>
                    <div className="flex items-center justify-between rounded-lg border p-2 bg-muted/20">
                      <div>
                        <p className="text-xs font-medium">KPI Tracking Active</p>
                        <p className="text-[10px] text-muted-foreground">Disable to pause globally</p>
                      </div>
                      <Switch checked={globalActive} onCheckedChange={setGlobalActive} />
                    </div>
                    <Button onClick={saveGlobalDefault} disabled={saving} size="sm" className="h-8 text-xs gap-1.5">
                      {saving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      Save Global Default
                    </Button>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="global-notes" className="text-xs">Notes</Label>
                    <Textarea
                      id="global-notes"
                      rows={2}
                      placeholder="Optional global notes..."
                      value={globalNotes}
                      onChange={(e) => setGlobalNotes(e.target.value)}
                      className="text-xs min-h-[50px]"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Per-User Table */}
              <Card className="border shadow-none bg-card">
                <CardHeader className="p-3 pb-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" />
                      <div>
                        <CardTitle className="text-xs font-semibold">Per-User KPI Overrides</CardTitle>
                        <CardDescription className="text-[11px]">
                          Set individual targets. Users without an override use the global default.
                        </CardDescription>
                      </div>
                    </div>
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        className="pl-8 w-48 h-7 text-xs"
                        placeholder="Search users…"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  {loading ? (
                    <div className="p-6 text-center">
                      <Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" />
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="border-b bg-muted/40">
                          <tr>
                            <th className="text-left px-3 py-1.5 font-semibold text-muted-foreground">User</th>
                            <th className="text-left px-3 py-1.5 font-semibold text-muted-foreground">Department</th>
                            <th className="text-center px-3 py-1.5 font-semibold text-muted-foreground">Target / Wk</th>
                            <th className="text-center px-3 py-1.5 font-semibold text-muted-foreground">Status</th>
                            <th className="text-center px-3 py-1.5 font-semibold text-muted-foreground">Source</th>
                            <th className="text-right px-3 py-1.5 font-semibold text-muted-foreground">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {filteredUsers.map((row) => {
                            const effectiveTarget = row.uploads_per_week ?? globalDefault
                            return (
                              <tr key={row.user.id} className="hover:bg-muted/30 transition-colors">
                                <td className="px-3 py-1.5">
                                  <div className="flex items-center gap-2">
                                    {getAvatarUrl(row.user) ? (
                                      <img
                                        src={getAvatarUrl(row.user)!}
                                        alt={row.user.name}
                                        className="w-6 h-6 rounded-full object-cover"
                                      />
                                    ) : (
                                      <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary">
                                        {getUserInitials(row.user.name)}
                                      </div>
                                    )}
                                    <div className="leading-tight">
                                      <p className="font-medium text-xs text-foreground">{row.user.name}</p>
                                      <p className="text-[10px] text-muted-foreground">{row.user.position}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-3 py-1.5 text-xs text-muted-foreground">
                                  {row.user.department ?? "—"}
                                </td>
                                <td className="px-3 py-1.5 text-center text-xs">
                                  <span className="font-bold text-foreground">{effectiveTarget}x</span>
                                  <span className="text-[10px] text-muted-foreground"> /wk</span>
                                </td>
                                <td className="px-3 py-1.5 text-center">
                                  {row.is_active ? (
                                    <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[10px] py-0 px-1.5">
                                      <Check className="h-2.5 w-2.5 mr-0.5" />
                                      Active
                                    </Badge>
                                  ) : (
                                    <Badge variant="secondary" className="text-[10px] py-0 px-1.5">Paused</Badge>
                                  )}
                                </td>
                                <td className="px-3 py-1.5 text-center">
                                  {row.uses_default ? (
                                    <Badge variant="outline" className="text-[10px] py-0 px-1.5 text-muted-foreground">
                                      <Globe className="h-2.5 w-2.5 mr-0.5" />
                                      Default
                                    </Badge>
                                  ) : (
                                    <Badge variant="outline" className="text-[10px] py-0 px-1.5 text-primary border-primary/40">
                                      <Settings className="h-2.5 w-2.5 mr-0.5" />
                                      Custom
                                    </Badge>
                                  )}
                                </td>
                                <td className="px-3 py-1.5 text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                                      onClick={() => {
                                        setEditUser(row)
                                        setEditOpen(true)
                                      }}
                                    >
                                      <Edit2 className="h-3 w-3" />
                                    </Button>
                                    {!row.uses_default && (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                                        title="Reset to global default"
                                        onClick={() => resetUserToDefault(row)}
                                      >
                                        <RotateCcw className="h-3 w-3" />
                                      </Button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )
                          })}
                          {filteredUsers.length === 0 && (
                            <tr>
                              <td colSpan={6} className="px-3 py-6 text-center text-xs text-muted-foreground">
                                No users match your search.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* ── OVERVIEW TAB ── */}
          {activeTab === "overview" && (
            <Card className="border shadow-none bg-card">
              <CardHeader className="p-3 pb-2">
                <div className="flex items-center gap-2">
                  <BarChart2 className="h-4 w-4 text-primary" />
                  <div>
                    <CardTitle className="text-xs font-semibold">This Week's KPI Status</CardTitle>
                    <CardDescription className="text-[11px]">
                      Real-time view of who has met their knowledge share KPI this week.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {loading ? (
                  <div className="p-6 text-center">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="border-b bg-muted/40">
                        <tr>
                          <th className="text-left px-3 py-1.5 font-semibold text-muted-foreground">User</th>
                          <th className="text-left px-3 py-1.5 font-semibold text-muted-foreground">Department</th>
                          <th className="text-center px-3 py-1.5 font-semibold text-muted-foreground">Uploaded</th>
                          <th className="text-center px-3 py-1.5 font-semibold text-muted-foreground">Target</th>
                          <th className="text-left px-3 py-1.5 font-semibold text-muted-foreground w-36">Progress</th>
                          <th className="text-center px-3 py-1.5 font-semibold text-muted-foreground">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {(overviewData?.users ?? []).map((row) => (
                          <tr key={row.user.id} className="hover:bg-muted/30">
                            <td className="px-3 py-1.5">
                              <div className="flex items-center gap-2">
                                {getAvatarUrl(row.user) ? (
                                  <img
                                    src={getAvatarUrl(row.user)!}
                                    alt={row.user.name}
                                    className="w-6 h-6 rounded-full object-cover"
                                  />
                                ) : (
                                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary">
                                    {getUserInitials(row.user.name)}
                                  </div>
                                )}
                                <div className="leading-tight">
                                  <p className="font-medium text-xs text-foreground">{row.user.name}</p>
                                  <p className="text-[10px] text-muted-foreground">{row.user.position}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-1.5 text-xs text-muted-foreground">
                              {row.user.department ?? "—"}
                            </td>
                            <td className="px-3 py-1.5 text-center text-xs font-bold">{row.uploaded}</td>
                            <td className="px-3 py-1.5 text-center text-xs text-muted-foreground">{row.target}</td>
                            <td className="px-3 py-1.5">
                              <ProgressBar value={row.uploaded} max={row.target} />
                            </td>
                            <td className="px-3 py-1.5 text-center">
                              {row.met ? (
                                <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[10px] py-0 px-1.5">
                                  <Check className="h-2.5 w-2.5 mr-0.5" />
                                  Met
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-[10px] py-0 px-1.5 text-amber-600 border-amber-300">
                                  <TrendingUp className="h-2.5 w-2.5 mr-0.5" />
                                  {row.target - row.uploaded} more
                                </Badge>
                              )}
                            </td>
                          </tr>
                        ))}
                        {!overviewData?.users.length && (
                          <tr>
                            <td colSpan={6} className="px-3 py-6 text-center text-xs text-muted-foreground">
                              No data available for this week.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

      {/* Edit KPI Dialog */}
      <EditKpiDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        user={editUser}
        globalDefault={globalDefault}
        onSave={saveUserKpi}
      />
    </div>
  )
}
