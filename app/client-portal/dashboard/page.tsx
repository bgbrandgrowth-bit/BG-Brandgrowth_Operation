"use client"

import React, { useMemo } from "react"
import Link from "next/link"
import {
  FolderKanban, Receipt, FileCheck2, BarChart3,
  Clock, ArrowUpRight, DollarSign, AlertTriangle,
  CheckCircle2, Circle, Loader, RefreshCw, CalendarClock, Infinity,
} from "lucide-react"
import { useClientPortal } from "@/contexts/client-portal-context"

// ─── Palette ──────────────────────────────────────────────────────────────────
const P = {
  bg: "#F8FAFC",
  surface: "#FFFFFF",
  surfaceHov: "#F1F5F9",
  border: "rgba(0,0,0,0.07)",
  borderBright: "rgba(0,0,0,0.13)",
  purple: "#1D4ED8",
  purpleDim: "rgba(29,78,216,0.7)",
  purpleFaint: "rgba(29,78,216,0.08)",
  purpleSoft: "rgba(29,78,216,0.12)",
  fg: "#0F172A",
  fgDim: "rgba(15,23,42,0.55)",
  fgFaint: "rgba(15,23,42,0.25)",
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmt(n: number | string, cur = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(Number(n))
}
function fmtDate(d?: string | null) {
  if (!d) return "—"
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })
}
const H = new Date().getHours()
const greet = H < 12 ? "Good morning" : H < 17 ? "Good afternoon" : "Good evening"

// ─── Progress bar ─────────────────────────────────────────────────────────────
function Bar({ pct, thin = false }: { pct: number; thin?: boolean }) {
  const color = pct >= 75 ? "#059669" : pct >= 40 ? "#1D4ED8" : "#f59e0b"
  return (
    <div style={{ height: thin ? 3 : 4, background: "rgba(30,58,138,0.08)", borderRadius: 99, overflow: "hidden", width: "100%" }}>
      <div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 99, transition: "width .8s ease" }} />
    </div>
  )
}

// ─── Status pill ─────────────────────────────────────────────────────────────
const INV_ST: Record<string, [string, string]> = {
  paid: ["Paid", "rgba(16,185,129,0.1);#059669"],
  pending: ["Pending", "rgba(245,158,11,0.1);#b45309"],
  overdue: ["Overdue", "rgba(220,38,38,0.1);#dc2626"],
  sent: ["Sent", "rgba(29,78,216,0.1);#1D4ED8"],
  cancelled: ["Cancelled", "rgba(100,116,139,0.1);#64748b"],
}
function Pill({ status }: { status: string }) {
  const [label, colors] = INV_ST[status] ?? ["—", "rgba(100,100,120,0.1);#6b7280"]
  const [bg, col] = colors.split(";")
  return (
    <span style={{ background: bg, color: col, fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 99, whiteSpace: "nowrap" }}>
      {label}
    </span>
  )
}

// ─── Contract period helpers ─────────────────────────────────────────────────
function getPeriodInfo(c: { contract_type: string | null; start_date: string | null; end_date: string | null; progress: number }) {
  const today = new Date(); today.setHours(0, 0, 0, 0)

  if (c.contract_type === "monthly" && c.start_date) {
    const start = new Date(c.start_date); start.setHours(0, 0, 0, 0)
    // Find current period start (N full months from start that is <= today)
    const monthsElapsed = (today.getFullYear() - start.getFullYear()) * 12 + (today.getMonth() - start.getMonth())
    const periodStart = new Date(start); periodStart.setMonth(start.getMonth() + monthsElapsed)
    const periodEnd = new Date(periodStart); periodEnd.setMonth(periodStart.getMonth() + 1)
    const daysTotal = Math.round((periodEnd.getTime() - periodStart.getTime()) / 86_400_000)
    const daysElapsed = Math.round((today.getTime() - periodStart.getTime()) / 86_400_000)
    const daysLeft = Math.max(0, daysTotal - daysElapsed)
    const pct = Math.min(100, Math.round((daysElapsed / daysTotal) * 100))
    const periodNum = monthsElapsed + 1
    return { kind: "monthly" as const, pct, daysLeft, daysTotal, periodNum, periodEnd, periodStart }
  }

  if (c.end_date) {
    const start = c.start_date ? new Date(c.start_date) : today
    const end = new Date(c.end_date)
    const total = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000))
    const elapsed = Math.round((today.getTime() - start.getTime()) / 86_400_000)
    const daysLeft = Math.max(0, Math.round((end.getTime() - today.getTime()) / 86_400_000))
    const pct = Math.min(100, Math.round((elapsed / total) * 100))
    return { kind: "fixed" as const, pct, daysLeft, total, end }
  }

  // Ongoing / one-time — use delivery progress
  return { kind: "ongoing" as const, pct: c.progress }
}

function fmtShort(d: Date) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

// ─── Card shell ───────────────────────────────────────────────────────────────
function Card({ children, className = "", style = {} }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={className} style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 16, overflow: "hidden", boxShadow: "0 1px 6px rgba(109,40,217,0.06)", ...style }}>
      {children}
    </div>
  )
}

function CardHeader({ title, icon: Icon, iconColor = P.purple, href, linkLabel = "View all" }: {
  title: string; icon: React.ElementType; iconColor?: string; href?: string; linkLabel?: string
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px", borderBottom: `1px solid ${P.border}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Icon style={{ width: 14, height: 14, color: iconColor, flexShrink: 0 }} />
        <span style={{ fontSize: 13, fontWeight: 600, color: P.fg }}>{title}</span>
      </div>
      {href && (
        <Link href={href} style={{ fontSize: 11, fontWeight: 600, color: P.purple, textDecoration: "none", display: "flex", alignItems: "center", gap: 3, opacity: 0.7 }}
          className="hover:opacity-100 transition-opacity">
          {linkLabel} <ArrowUpRight style={{ width: 11, height: 11 }} />
        </Link>
      )}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { client, projects, contracts, invoices } = useClientPortal()

  const activeContracts = useMemo(() => contracts.filter(c => c.status === "active" || c.status === "pending"), [contracts])
  const activeProjects = useMemo(() => projects.filter(p => p.status === "active").length, [projects])
  const totalTasks = useMemo(() => projects.reduce((s, p) => s + p.task_stats.total, 0), [projects])
  const completedTasks = useMemo(() => projects.reduce((s, p) => s + p.task_stats.completed, 0), [projects])
  const inProgressTasks = useMemo(() => projects.reduce((s, p) => s + p.task_stats.in_progress, 0), [projects])
  const reviewTasks = useMemo(() => projects.reduce((s, p) => s + p.task_stats.review, 0), [projects])
  const pendingTasks = useMemo(() => projects.reduce((s, p) => s + p.task_stats.pending, 0), [projects])
  const overdueInvoices = useMemo(() => invoices.filter(i => i.status === "overdue").length, [invoices])
  const pendingInvoices = useMemo(() => invoices.filter(i => i.status === "pending").length, [invoices])
  const totalContractValue = useMemo(() => contracts.reduce((s, c) => s + Number(c.value ?? 0), 0), [contracts])
  const overallPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

  const kpis = [
    { label: "Active Requests", value: activeProjects, sub: `${projects.length} total`, icon: FolderKanban, href: "/client-portal/requests" },
    { label: "Needs Review", value: reviewTasks, sub: reviewTasks === 0 ? "All clear" : "Awaiting response", icon: Clock, href: "/client-portal/requests" },
    { label: "Pending Bills", value: pendingInvoices, sub: overdueInvoices > 0 ? `${overdueInvoices} overdue` : "Up to date", icon: Receipt, href: "/client-portal/billing" },
    { label: "Contract Value", value: fmt(totalContractValue), sub: `${contracts.length} contract${contracts.length !== 1 ? "s" : ""}`, icon: DollarSign, href: "/client-portal/purchase" },
  ]

  return (
    <div style={{ backgroundColor: P.bg, minHeight: "100%", fontFamily: "inherit" }}>

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div style={{ padding: "32px 32px 24px", borderBottom: `1px solid ${P.border}` }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: P.purpleDim, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6 }}>
          Client Portal
        </p>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: P.fg, margin: 0, letterSpacing: "-0.01em" }}>
          {greet}{client?.company_name ? `, ${client.company_name}` : ""}
        </h1>
        <p style={{ fontSize: 13, color: P.fgDim, marginTop: 4 }}>
          Overview of your projects, invoices, and contracts.
        </p>
      </div>

      <div style={{ padding: "24px 32px", display: "flex", flexDirection: "column", gap: 20 }}>

        {/* ── KPI strip ───────────────────────────────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
          {kpis.map(k => (
            <Link key={k.label} href={k.href} style={{ textDecoration: "none" }}>
              <div
                className="group"
                style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 14, padding: "16px 18px", cursor: "pointer", transition: "border-color .2s, background .2s, box-shadow .2s", boxShadow: "0 1px 6px rgba(109,40,217,0.06)" }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLDivElement).style.borderColor = P.borderBright
                    ; (e.currentTarget as HTMLDivElement).style.background = P.surfaceHov
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLDivElement).style.borderColor = P.border
                    ; (e.currentTarget as HTMLDivElement).style.background = P.surface
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: P.purpleSoft, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <k.icon style={{ width: 15, height: 15, color: P.purple }} />
                  </div>
                  <ArrowUpRight style={{ width: 13, height: 13, color: P.fgFaint }} />
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, color: P.fg, lineHeight: 1 }}>{k.value}</div>
                <div style={{ fontSize: 12, fontWeight: 600, color: P.fg, marginTop: 4, opacity: 0.7 }}>{k.label}</div>
                <div style={{ fontSize: 11, color: P.fgDim, marginTop: 2 }}>{k.sub}</div>
              </div>
            </Link>
          ))}
        </div>

        {/* ── Active Contracts with period timeline ───────────────────────── */}
        {activeContracts.length > 0 && (
          <Card>
            <CardHeader title="Active Contracts" icon={FileCheck2} iconColor="#059669" href="/client-portal/purchase" linkLabel="Manage" />
            <div>
              {activeContracts.map((c, i) => {
                const info = getPeriodInfo(c)
                const isMonthly = c.contract_type === "monthly"
                const barColor = info.pct >= 85 ? "#ef4444" : info.pct >= 60 ? "#f59e0b" : "#059669"
                return (
                  <div key={c.id} style={{ padding: "14px 20px", borderTop: i === 0 ? "none" : `1px solid ${P.border}`, display: "flex", gap: 14, alignItems: "flex-start" }}>
                    {/* Type icon */}
                    <div style={{ flexShrink: 0, marginTop: 2, lineHeight: 0 }}>
                      {isMonthly
                        ? <RefreshCw style={{ width: 14, height: 14, color: "#059669" }} />
                        : <Infinity style={{ width: 14, height: 14, color: P.purple }} />}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      {/* Title + type badge + value */}
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                        <span style={{ fontSize: 13, fontWeight: 600, color: P.fg, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.title}</span>
                        <span style={{
                          fontSize: 10, fontWeight: 700, padding: "1px 7px", borderRadius: 99, flexShrink: 0,
                          background: isMonthly ? "rgba(5,150,105,0.1)" : P.purpleFaint,
                          color: isMonthly ? "#059669" : P.purple
                        }}>
                          {isMonthly ? "Monthly" : c.contract_type === "one-time" ? "One-time" : "Fixed"}
                        </span>
                        <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 700, color: P.fg, flexShrink: 0 }}>{fmt(c.value, c.currency)}</span>
                      </div>

                      {/* Monthly billing period */}
                      {info.kind === "monthly" && (
                        <>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                            <span style={{ fontSize: 11, color: P.fgDim, display: "flex", alignItems: "center", gap: 5 }}>
                              <CalendarClock style={{ width: 11, height: 11 }} />
                              &nbsp;Period {info.periodNum} &nbsp;·&nbsp; {fmtShort(info.periodStart)} – {fmtShort(info.periodEnd)}
                            </span>
                            <span style={{ fontSize: 11, fontWeight: 700, color: barColor }}>
                              {info.daysLeft === 0 ? "Renews today" : `${info.daysLeft}d left`}
                            </span>
                          </div>
                          <div style={{ height: 5, background: "rgba(30,58,138,0.07)", borderRadius: 99, overflow: "hidden" }}>
                            <div style={{ height: "100%", borderRadius: 99, width: `${info.pct}%`, background: barColor, transition: "width .7s" }} />
                          </div>
                          <div style={{ fontSize: 10, color: P.fgFaint, marginTop: 3 }}>{info.pct}% of period elapsed</div>
                        </>
                      )}

                      {/* Fixed-term overall duration */}
                      {info.kind === "fixed" && (
                        <>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                            <span style={{ fontSize: 11, color: P.fgDim, display: "flex", alignItems: "center", gap: 5 }}>
                              <CalendarClock style={{ width: 11, height: 11 }} />
                              &nbsp;Ends {fmtShort(info.end)}
                            </span>
                            <span style={{ fontSize: 11, fontWeight: 700, color: barColor }}>
                              {info.daysLeft === 0 ? "Ends today" : `${info.daysLeft}d remaining`}
                            </span>
                          </div>
                          <div style={{ height: 5, background: "rgba(30,58,138,0.07)", borderRadius: 99, overflow: "hidden" }}>
                            <div style={{ height: "100%", borderRadius: 99, width: `${info.pct}%`, background: barColor, transition: "width .7s" }} />
                          </div>
                          <div style={{ fontSize: 10, color: P.fgFaint, marginTop: 3 }}>{info.pct}% of contract elapsed</div>
                        </>
                      )}

                      {/* Ongoing / delivery % */}
                      {info.kind === "ongoing" && info.pct > 0 && (
                        <>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                            <span style={{ fontSize: 11, color: P.fgDim }}>Delivery progress</span>
                            <span style={{ fontSize: 11, fontWeight: 700, color: P.purple }}>{info.pct}%</span>
                          </div>
                          <div style={{ height: 5, background: "rgba(30,58,138,0.07)", borderRadius: 99, overflow: "hidden" }}>
                            <div style={{ height: "100%", borderRadius: 99, width: `${info.pct}%`, background: P.purple, transition: "width .7s" }} />
                          </div>
                        </>
                      )}

                      {info.kind === "ongoing" && info.pct === 0 && (
                        <span style={{ fontSize: 11, color: P.fgDim }}>Ongoing · no end date</span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        )}

        {/* ── Overall progress (only if tasks exist) ─────────────────────── */}
        {totalTasks > 0 && (
          <Card>
            <div style={{ padding: "16px 20px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                <div>
                  <span style={{ fontSize: 13, fontWeight: 600, color: P.fg }}>Overall Completion</span>
                  <span style={{ fontSize: 11, color: P.fgDim, marginLeft: 8 }}>{completedTasks} of {totalTasks} tasks done</span>
                </div>
                <span style={{ fontSize: 20, fontWeight: 700, color: P.purple }}>{overallPct}%</span>
              </div>
              <Bar pct={overallPct} />
              <div style={{ display: "flex", gap: 24, marginTop: 14 }}>
                {[
                  { icon: Loader, label: "In Progress", value: inProgressTasks, color: "#1D4ED8" },
                  { icon: Clock, label: "Review", value: reviewTasks, color: "#d97706" },
                  { icon: Circle, label: "Planned", value: pendingTasks, color: P.fgDim },
                  { icon: CheckCircle2, label: "Done", value: completedTasks, color: "#059669" },
                ].map(s => (
                  <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <s.icon style={{ width: 12, height: 12, color: s.color, flexShrink: 0 }} />
                    <span style={{ fontSize: 11, color: P.fgDim }}>{s.label}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: s.color }}>{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        )}

        {/* ── Two columns: projects + invoices ────────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "3fr 2fr", gap: 12, alignItems: "start" }}>

          {/* Projects */}
          <Card>
            <CardHeader title="Your Requests" icon={FolderKanban} href="/client-portal/requests" />
            {projects.length === 0 ? (
              <div style={{ padding: "36px 20px", textAlign: "center", color: P.fgDim, fontSize: 13 }}>
                No projects yet
              </div>
            ) : (
              <div>
                {projects.slice(0, 6).map((p, i) => {
                  const pct = p.task_stats.total > 0 ? Math.round((p.task_stats.completed / p.task_stats.total) * 100) : 0
                  const dots: Record<string, string> = { active: "#059669", "on-hold": "#f59e0b", completed: "#1D4ED8", cancelled: "#94a3b8" }
                  const statLabels: Record<string, string> = { active: "Active", "on-hold": "On Hold", completed: "Done", cancelled: "Cancelled" }
                  return (
                    <div key={p.id} style={{
                      display: "flex", alignItems: "center", gap: 12,
                      padding: "11px 20px",
                      borderTop: i === 0 ? "none" : `1px solid ${P.border}`,
                    }}>
                      <div style={{ width: 6, height: 6, borderRadius: "50%", background: dots[p.status] ?? "#6b7280", flexShrink: 0 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 500, color: P.fg, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginBottom: 5 }}>
                          {p.name}
                        </div>
                        <Bar pct={pct} thin />
                      </div>
                      <div style={{ textAlign: "right", flexShrink: 0, minWidth: 44 }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: P.purple }}>{pct}%</div>
                        <div style={{ fontSize: 10, color: P.fgDim }}>{statLabels[p.status] ?? p.status}</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

          {/* Invoices + alert */}
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <Card>
              <CardHeader title="Recent Invoices" icon={Receipt} iconColor="#be185d" href="/client-portal/billing" />
              {invoices.length === 0 ? (
                <div style={{ padding: "28px 20px", textAlign: "center", color: P.fgDim, fontSize: 13 }}>No invoices yet</div>
              ) : (
                <div>
                  {invoices.slice(0, 5).map((inv, i) => (
                    <div key={inv.id} style={{
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      padding: "10px 20px",
                      borderTop: i === 0 ? "none" : `1px solid ${P.border}`,
                      gap: 8,
                    }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 500, color: P.fg, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {inv.invoice_number || `#${inv.id}`}
                        </div>
                        <div style={{ fontSize: 11, color: P.fgDim, marginTop: 1 }}>{fmtDate(inv.due_date)}</div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: P.fg }}>{fmt(inv.total_amount, inv.currency)}</span>
                        <Pill status={inv.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {overdueInvoices > 0 && (
              <div style={{ background: "rgba(220,38,38,0.05)", border: "1px solid rgba(220,38,38,0.18)", borderRadius: 14, padding: "14px 16px", display: "flex", gap: 10 }}>
                <AlertTriangle style={{ width: 14, height: 14, color: "#dc2626", flexShrink: 0, marginTop: 1 }} />
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: "#dc2626" }}>
                    {overdueInvoices} overdue invoice{overdueInvoices > 1 ? "s" : ""}
                  </div>
                  <div style={{ fontSize: 11, color: "rgba(220,38,38,0.5)", marginTop: 2 }}>Please settle outstanding balances.</div>
                  <Link href="/client-portal/billing" style={{ fontSize: 11, fontWeight: 600, color: "#dc2626", textDecoration: "none", marginTop: 6, display: "inline-flex", alignItems: "center", gap: 3 }}>
                    Open billing <ArrowUpRight style={{ width: 10, height: 10 }} />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── Quick access ─────────────────────────────────────────────────── */}
        <div>
          <p style={{ fontSize: 10, fontWeight: 700, color: P.fgDim, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 10 }}>
            Quick Access
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
            {[
              { label: "Requests", desc: "Tasks & progress", href: "/client-portal/requests", icon: FolderKanban },
              { label: "Reports", desc: "Performance stats", href: "/client-portal/reports", icon: BarChart3 },
              { label: "Contracts", desc: "Purchase orders", href: "/client-portal/purchase", icon: FileCheck2 },
              { label: "Billing", desc: "Invoices & payments", href: "/client-portal/billing", icon: Receipt },
            ].map(q => (
              <Link key={q.href} href={q.href} style={{ textDecoration: "none" }}>
                <div
                  style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 12, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10, transition: "border-color .2s, background .2s", cursor: "pointer", boxShadow: "0 1px 4px rgba(109,40,217,0.05)" }}
                  onMouseEnter={e => {
                    (e.currentTarget as HTMLDivElement).style.borderColor = P.borderBright
                      ; (e.currentTarget as HTMLDivElement).style.background = P.surfaceHov
                  }}
                  onMouseLeave={e => {
                    (e.currentTarget as HTMLDivElement).style.borderColor = P.border
                      ; (e.currentTarget as HTMLDivElement).style.background = P.surface
                  }}
                >
                  <div style={{ width: 28, height: 28, borderRadius: 7, background: P.purpleSoft, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <q.icon style={{ width: 13, height: 13, color: P.purple }} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: P.fg }}>{q.label}</div>
                    <div style={{ fontSize: 11, color: P.fgDim, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{q.desc}</div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>

      </div>
    </div>
  )
}
