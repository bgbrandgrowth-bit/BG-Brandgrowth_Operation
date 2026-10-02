"use client"

import { useEffect, useState, useTransition, useMemo } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  Users, Building2, Shield, FileText, Activity, RefreshCw,
  AlertTriangle, CheckCircle2, History, ShieldCheck, ChevronRight,
  Settings, Layers, Bell, Coins, Sliders, LayoutTemplate,
  FileCheck, Megaphone, ClipboardList, GraduationCap,
  AlertCircle, ExternalLink, ArrowRight,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { dashboardApi, type DashboardData } from "@/lib/admin-api"
import { useAuth } from "@/contexts/auth-context"
import { useAlerts } from "@/contexts/alerts-context"
import { cn } from "@/lib/utils"
import { getPageCache, setPageCache, PAGE_KEYS } from "@/lib/page-cache"

// ─── Settings section config ──────────────────────────────────────────────────
interface SettingLink {
  title: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  description: string
}
interface SettingSection {
  id: string
  title: string
  description: string
  icon: React.ComponentType<{ className?: string }>
  color: string
  bg: string
  border: string
  links: SettingLink[]
}

const SECTIONS: SettingSection[] = [
  {
    id: "people",
    title: "People & Access",
    description: "Staff, roles, permissions and employment contracts",
    icon: Users,
    color: "text-blue-600",
    bg: "bg-blue-500/8 dark:bg-blue-500/10",
    border: "border-blue-500/20",
    links: [
      { title: "Users & Teams",       href: "/admin/users",     icon: Users,    description: "Staff directory, departments & positions" },
      { title: "Roles & Permissions", href: "/admin/roles",     icon: Shield,   description: "RBAC matrix & access control" },
      { title: "Staff Contracts",     href: "/admin/contracts", icon: FileText, description: "Employment agreements & renewals" },
    ],
  },
  {
    id: "services",
    title: "Services & Pricing",
    description: "Service catalog, pricing packages and deliverable templates",
    icon: Layers,
    color: "text-violet-600",
    bg: "bg-violet-500/8 dark:bg-violet-500/10",
    border: "border-violet-500/20",
    links: [
      { title: "Service Catalog",  href: "/admin/services",                       icon: Layers,         description: "Services offered to clients" },
      { title: "Credit Catalogue", href: "/admin/credit-catalogue",               icon: Coins,          description: "Pricing packages & credit allocation" },
      { title: "Categories",       href: "/admin/services/categories",            icon: Settings,       description: "Service category taxonomy" },
      { title: "Request Fields",   href: "/admin/services/request-fields",        icon: Sliders,        description: "Custom fields for service requests" },
      { title: "Deliverables",     href: "/admin/services/deliverable-templates", icon: LayoutTemplate, description: "Standard deliverable templates" },
      { title: "Quotations",       href: "/admin/services/quotations",            icon: FileCheck,      description: "Quotation workflow & templates" },
    ],
  },
  {
    id: "workflows",
    title: "Workflows & Automation",
    description: "Notifications, reminders, SLA rules and message templates",
    icon: Bell,
    color: "text-amber-600",
    bg: "bg-amber-500/8 dark:bg-amber-500/10",
    border: "border-amber-500/20",
    links: [
      { title: "Notification Center",  href: "/admin/notifications", icon: Bell,          description: "System notification rules & channels" },
      { title: "Reminders & SLA",      href: "/admin/reminders",     icon: Megaphone,     description: "Automated reminders & SLA policies" },
      { title: "Templates & Schedule", href: "/admin/templates",     icon: ClipboardList, description: "Message templates & scheduled sends" },
    ],
  },
  {
    id: "governance",
    title: "Governance & Audit",
    description: "Security audit trail, access logs and knowledge KPIs",
    icon: History,
    color: "text-emerald-600",
    bg: "bg-emerald-500/8 dark:bg-emerald-500/10",
    border: "border-emerald-500/20",
    links: [
      { title: "Security & Audit Logs", href: "/admin/audit",              icon: History,       description: "Full audit trail of system changes" },
      { title: "Knowledge Share KPI",   href: "/admin/knowledge-settings", icon: GraduationCap, description: "Knowledge sharing goals & config" },
    ],
  },
]

// ─── Main component ───────────────────────────────────────────────────────────
export default function AdminOverviewPage() {
  const { hasAnyRole } = useAuth()
  const { alerts } = useAlerts()

  // ── Seed from prefetch cache → zero spinner on revisit ───────────────────────────────
  const _cache = getPageCache<DashboardData>(PAGE_KEYS.DAILY_REPORTS)
  const [data, setData] = useState<DashboardData | null>(_cache)
  const [loading, setLoading] = useState(!_cache)
  const [isRefreshing, startRefresh] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const fetchData = async () => {
    try {
      setError(null)
      const res = await dashboardApi.get()
      if (res?.success && res.data) {
        setData(res.data)
        setPageCache(PAGE_KEYS.DAILY_REPORTS, res.data) // keep cache warm
        setLastUpdated(new Date())
      }
      else setError("Failed to load system data.")
    } catch (err: any) { setError(err?.message || "Server connection failed.") }
    finally { setLoading(false) }
  }

  useEffect(() => { fetchData() }, [])
  const handleRefresh = () => startRefresh(() => { fetchData() })

  // Derived stats
  const totalStaff       = data?.kpis?.total ?? 0
  const activeStaff      = data?.kpis?.active ?? 0
  const totalRoles       = data?.system_counts?.roles ?? 0
  const totalDepts       = data?.system_counts?.departments ?? data?.by_department?.length ?? 0
  const totalPositions   = data?.system_counts?.positions ?? 0
  const expiringSoon     = data?.contracts?.expiring_soon ?? 0
  const expiredContracts = data?.contracts?.expired ?? 0
  const inactiveUsers    = data?.kpis?.inactive ?? 0
  const activeContracts  = data?.contracts?.active ?? 0

  const deptAssigned = useMemo(() =>
    (data?.by_department ?? []).reduce((acc, d) => acc + d.count, 0)
  , [data?.by_department])
  const missingDept = Math.max(0, activeStaff - deptAssigned)

  const pendingApprovals = useMemo(() =>
    alerts.filter(a => a.signal === "leave" || a.signal === "requests" || a.signal === "review")
      .reduce((acc, a) => acc + a.count, 0)
  , [alerts])

  const attentionTotal = expiringSoon + expiredContracts + inactiveUsers + missingDept + pendingApprovals

  // System health chips data
  const chips = [
    { label: "Users",       value: totalStaff,       sub: `${activeStaff} active`,       href: "/admin/users",     warn: false },
    { label: "Departments", value: totalDepts,        sub: `${totalPositions} positions`, href: "/admin/users",     warn: false },
    { label: "Roles",       value: totalRoles,        sub: "RBAC enforced",              href: "/admin/roles",     warn: false },
    { label: "Contracts",   value: activeContracts,   sub: expiredContracts > 0 ? `${expiredContracts} expired` : "all current", href: "/admin/contracts", warn: expiredContracts > 0 },
    { label: "Action Items",value: attentionTotal,    sub: attentionTotal === 0 ? "all clear" : "need review",   href: "#attention",       warn: attentionTotal > 0 },
  ]

  return (
    <div className="w-full p-3 md:p-4 space-y-3 select-none">

      {/* ═══ HEADER ═══════════════════════════════════════════════════════════ */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary/80 to-primary flex items-center justify-center text-white shadow-sm shrink-0">
            <Settings className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-[15px] font-bold tracking-tight text-foreground leading-none">System Administration</h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
                {lastUpdated ? `Synced ${lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Live"}
              </span>
            </div>
            <p className="text-[10.5px] text-muted-foreground mt-0.5 leading-tight">
              Configure users, access, services, workflows and governance for your organisation
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Button variant="ghost" size="sm" onClick={handleRefresh} disabled={isRefreshing || loading}
            className="h-7 px-2.5 text-[11px] gap-1.5 text-muted-foreground hover:text-foreground">
            <RefreshCw className={cn("w-3.5 h-3.5", isRefreshing && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Link href="/admin/audit">
            <Button variant="outline" size="sm" className="h-7 px-3 text-[11px] gap-1.5 border-border/60">
              <History className="w-3.5 h-3.5" />Audit Log
            </Button>
          </Link>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-1.5 text-[11px] text-destructive flex items-center justify-between">
          <span className="flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" />{error}</span>
          <button onClick={fetchData} className="text-[10px] underline font-medium ml-2">Retry</button>
        </div>
      )}

      {/* ═══ SYSTEM STATE CHIPS ═══════════════════════════════════════════════ */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {chips.map((chip) => (
          <Link key={chip.label} href={chip.href} className="block">
            <div className={cn(
              "flex items-center justify-between px-3 py-2 rounded-lg border cursor-pointer transition-all hover:shadow-sm h-full",
              chip.warn
                ? "bg-amber-500/5 border-amber-500/25 hover:border-amber-500/50"
                : "bg-card border-border/50 hover:border-primary/30 hover:bg-muted/30"
            )}>
              <div className="flex flex-col leading-none">
                <span className={cn(
                  "text-[15px] font-black tabular-nums leading-none",
                  loading ? "text-muted-foreground/40" : chip.warn ? "text-amber-600" : "text-foreground"
                )}>
                  {loading ? "—" : chip.value}
                </span>
                <span className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wide leading-none mt-1">
                  {chip.label}
                </span>
              </div>
              <div className={cn(
                "border-l pl-2 text-[9.5px] leading-tight text-right",
                chip.warn ? "text-amber-500 border-amber-500/20" : "text-muted-foreground/60 border-border/30"
              )}>
                {chip.sub}
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* ═══ SETTINGS PANELS GRID ═════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {SECTIONS.map((section) => {
          const Icon = section.icon
          return (
            <Card key={section.id} className="border-border/60 bg-card/90 shadow-sm overflow-hidden flex flex-col">
              {/* Section header */}
              <div className={cn("px-3.5 pt-3 pb-2.5 border-b border-border/40", section.bg)}>
                <div className="flex items-center gap-2.5">
                  <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center border shrink-0", section.bg, section.border)}>
                    <Icon className={cn("w-4 h-4", section.color)} />
                  </div>
                  <div className="min-w-0">
                    <p className={cn("text-[12px] font-bold leading-none", section.color)}>{section.title}</p>
                    <p className="text-[9.5px] text-muted-foreground/65 mt-0.5 leading-tight line-clamp-1">{section.description}</p>
                  </div>
                </div>
              </div>

              {/* Settings links */}
              <div className="divide-y divide-border/30 flex-1">
                {section.links.map((link) => {
                  const LinkIcon = link.icon
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="flex items-center gap-2.5 px-3.5 py-2 hover:bg-muted/40 transition-colors group"
                    >
                      <LinkIcon className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-foreground/60 shrink-0 transition-colors" />
                      <div className="flex-1 min-w-0">
                        <p className="text-[11.5px] font-semibold text-foreground group-hover:text-primary transition-colors leading-none">
                          {link.title}
                        </p>
                        <p className="text-[9.5px] text-muted-foreground/55 mt-0.5 leading-none truncate">
                          {link.description}
                        </p>
                      </div>
                      <ArrowRight className="w-3 h-3 text-muted-foreground/20 group-hover:text-primary/50 group-hover:translate-x-0.5 transition-all shrink-0" />
                    </Link>
                  )
                })}
              </div>
            </Card>
          )
        })}
      </div>

      {/* ═══ BOTTOM ROW ═══════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">

        {/* Action Items */}
        <Card id="attention" className="lg:col-span-4 border-border/60 bg-card/90 shadow-sm overflow-hidden">
          <div className={cn(
            "flex items-center justify-between px-3.5 py-2 border-b border-border/40",
            attentionTotal > 0 ? "bg-amber-500/5" : "bg-emerald-500/5"
          )}>
            <div className="flex items-center gap-2">
              <div className={cn("w-5 h-5 rounded-md flex items-center justify-center shrink-0",
                attentionTotal > 0 ? "bg-amber-500/15 text-amber-600" : "bg-emerald-500/15 text-emerald-600"
              )}>
                {attentionTotal > 0 ? <AlertCircle className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
              </div>
              <span className="text-[11.5px] font-bold text-foreground">Action Items</span>
            </div>
            <Badge variant="outline" className={cn(
              "text-[10px] px-1.5 py-0 h-4 font-bold",
              attentionTotal > 0
                ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25"
                : "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
            )}>
              {attentionTotal > 0 ? `${attentionTotal} items` : "All clear"}
            </Badge>
          </div>

          <div className="p-2 space-y-0.5">
            {loading ? (
              <div className="space-y-1.5 p-1">
                {[1, 2, 3].map((i) => <div key={i} className="h-6 bg-muted/40 rounded animate-pulse" />)}
              </div>
            ) : attentionTotal === 0 ? (
              <div className="py-3 px-2 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <div>
                  <p className="text-[11px] font-semibold text-foreground">No outstanding issues</p>
                  <p className="text-[10px] text-muted-foreground">All policies and configurations are compliant</p>
                </div>
              </div>
            ) : (
              <>
                {pendingApprovals > 0 && (
                  <Link href="/people/leave" className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-muted/40 transition-colors">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-500 shrink-0" />
                      <span className="text-[11px] font-medium text-foreground">Pending approvals</span>
                    </div>
                    <span className="text-[10px] font-bold text-purple-600 bg-purple-500/10 px-1.5 py-0.5 rounded-full">{pendingApprovals}</span>
                  </Link>
                )}
                {missingDept > 0 && (
                  <Link href="/admin/users" className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-muted/40 transition-colors">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                      <span className="text-[11px] font-medium text-foreground">No department assigned</span>
                    </div>
                    <span className="text-[10px] font-bold text-amber-600 bg-amber-500/10 px-1.5 py-0.5 rounded-full">{missingDept}</span>
                  </Link>
                )}
                {expiringSoon > 0 && (
                  <Link href="/admin/contracts" className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-muted/40 transition-colors">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />
                      <span className="text-[11px] font-medium text-foreground">Contracts expiring soon</span>
                    </div>
                    <span className="text-[10px] font-bold text-orange-600 bg-orange-500/10 px-1.5 py-0.5 rounded-full">{expiringSoon}</span>
                  </Link>
                )}
                {expiredContracts > 0 && (
                  <Link href="/admin/contracts" className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-muted/40 transition-colors">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                      <span className="text-[11px] font-medium text-foreground">Expired contracts</span>
                    </div>
                    <span className="text-[10px] font-bold text-red-600 bg-red-500/10 px-1.5 py-0.5 rounded-full">{expiredContracts}</span>
                  </Link>
                )}
                {inactiveUsers > 0 && (
                  <Link href="/admin/users" className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-muted/40 transition-colors">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 shrink-0" />
                      <span className="text-[11px] font-medium text-foreground">Inactive accounts</span>
                    </div>
                    <span className="text-[10px] font-bold text-zinc-500 bg-zinc-500/10 px-1.5 py-0.5 rounded-full">{inactiveUsers}</span>
                  </Link>
                )}
              </>
            )}
          </div>

          <div className="px-3.5 py-2 border-t border-border/30 flex justify-end">
            <Link href="/admin/audit" className="text-[10px] text-primary hover:underline font-medium flex items-center gap-0.5">
              View Audit Log <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
        </Card>

        {/* Recent Config Changes */}
        <Card className="lg:col-span-8 border-border/60 bg-card/90 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-3.5 py-2 border-b border-border/40 bg-muted/20">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-md bg-primary/10 text-primary flex items-center justify-center">
                <Activity className="w-3 h-3" />
              </div>
              <div>
                <p className="text-[11.5px] font-bold text-foreground">Recent Configuration Changes</p>
                <p className="text-[9.5px] text-muted-foreground">Latest admin actions across all system settings</p>
              </div>
            </div>
            <Link href="/admin/audit">
              <Button variant="ghost" size="sm" className="h-6 px-2 text-[10.5px] text-primary gap-1">
                Full Log <ExternalLink className="w-3 h-3" />
              </Button>
            </Link>
          </div>

          <div className="divide-y divide-border/25">
            {loading ? (
              <div className="p-3 space-y-1.5">
                {[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-6 bg-muted/40 rounded animate-pulse" />)}
              </div>
            ) : (data?.recent_activity?.length ?? 0) === 0 ? (
              <div className="py-6 text-center text-[11px] text-muted-foreground">
                No configuration changes recorded yet.
              </div>
            ) : (
              data?.recent_activity?.slice(0, 7).map((act) => (
                <div key={act.id} className="flex items-center gap-2.5 px-3.5 py-1.5 hover:bg-muted/20 transition-colors">
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[9px] px-1.5 py-0 h-4 font-semibold capitalize shrink-0 w-[62px] justify-center",
                      act.action.includes("create") ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                        : act.action.includes("update") || act.action.includes("edit") ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                        : act.action.includes("delete") ? "bg-red-500/10 text-red-600 border-red-500/20"
                        : "bg-muted text-muted-foreground border-border/40"
                    )}
                  >
                    {act.action}
                  </Badge>
                  <span className="text-[11px] text-foreground font-medium truncate flex-1">
                    {act.model_type}
                    {act.model_label && <span className="text-muted-foreground font-normal"> — {act.model_label}</span>}
                  </span>
                  <span className="text-[10px] text-muted-foreground/60 shrink-0 hidden sm:inline truncate max-w-[100px]">
                    by {act.user_name}
                  </span>
                  <span className="text-[9.5px] font-mono text-muted-foreground/40 shrink-0 w-[52px] text-right">
                    {act.created_at}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

    </div>
  )
}