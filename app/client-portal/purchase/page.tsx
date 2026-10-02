"use client"

import React, { useEffect, useState } from "react"
import {
  FileCheck2, Calendar, TrendingUp, ShoppingCart, Check,
  Loader2, AlertCircle, CheckCircle2, Star, Package, Zap, X,
  RefreshCw, CalendarClock, Infinity as InfinityIcon,
} from "lucide-react"
import { useClientPortal } from "@/contexts/client-portal-context"
import { portalApi, type PortalContract, type PortalService, type PortalPackage } from "@/lib/portal-api"

// ─── Palette ──────────────────────────────────────────────────────────────────
const P = {
  bg:          "#F8FAFC",
  surface:     "#FFFFFF",
  surfaceHov:  "#F1F5F9",
  border:      "rgba(0,0,0,0.07)",
  borderBright:"rgba(0,0,0,0.13)",
  purple:      "#1D4ED8",
  purpleDim:   "rgba(29,78,216,0.7)",
  purpleFaint: "rgba(29,78,216,0.08)",
  purpleSoft:  "rgba(29,78,216,0.12)",
  fg:          "#0F172A",
  fgDim:       "rgba(15,23,42,0.55)",
  fgFaint:     "rgba(15,23,42,0.25)",
}

function fmtCurrency(n: number, cur = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n)
}

const CONTRACT_STATUS: Record<string, { bg: string; color: string; label: string }> = {
  active:    { bg: "rgba(16,185,129,0.1)",   color: "#059669", label: "Active"    },
  pending:   { bg: "rgba(245,158,11,0.1)",   color: "#b45309", label: "Pending"   },
  completed: { bg: "rgba(100,116,139,0.1)",  color: "#64748b", label: "Completed" },
  cancelled: { bg: "rgba(220,38,38,0.1)",    color: "#dc2626", label: "Cancelled" },
}

function fmtShort(d: Date) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

function getPeriodInfo(c: PortalContract) {
  const today = new Date(); today.setHours(0, 0, 0, 0)
  if (c.contract_type === "monthly" && c.start_date) {
    const start = new Date(c.start_date); start.setHours(0, 0, 0, 0)
    const monthsElapsed = (today.getFullYear() - start.getFullYear()) * 12 + (today.getMonth() - start.getMonth())
    const periodStart = new Date(start); periodStart.setMonth(start.getMonth() + monthsElapsed)
    const periodEnd   = new Date(periodStart); periodEnd.setMonth(periodStart.getMonth() + 1)
    const daysTotal   = Math.round((periodEnd.getTime() - periodStart.getTime()) / 86_400_000)
    const daysElapsed = Math.round((today.getTime() - periodStart.getTime()) / 86_400_000)
    const daysLeft    = Math.max(0, daysTotal - daysElapsed)
    const pct         = Math.min(100, Math.round((daysElapsed / daysTotal) * 100))
    return { kind: "monthly" as const, pct, daysLeft, daysTotal, periodNum: monthsElapsed + 1, periodEnd, periodStart }
  }
  if (c.end_date) {
    const start   = c.start_date ? new Date(c.start_date) : today
    const end     = new Date(c.end_date)
    const total   = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000))
    const elapsed = Math.round((today.getTime() - start.getTime()) / 86_400_000)
    const daysLeft = Math.max(0, Math.round((end.getTime() - today.getTime()) / 86_400_000))
    const pct     = Math.min(100, Math.round((elapsed / total) * 100))
    return { kind: "fixed" as const, pct, daysLeft, total, end }
  }
  return { kind: "ongoing" as const, pct: c.progress }
}

// ─── Existing contract card ───────────────────────────────────────────────────
function ContractCard({ contract }: { contract: PortalContract }) {
  const st   = CONTRACT_STATUS[contract.status] ?? CONTRACT_STATUS["pending"]
  const info = getPeriodInfo(contract)
  const isMonthly = contract.contract_type === "monthly"
  const barColor = info.kind !== "ongoing"
    ? (info.pct >= 85 ? "#ef4444" : info.pct >= 60 ? "#f59e0b" : "#059669")
    : "#1D4ED8"
  return (
    <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 16, overflow: "hidden", boxShadow: "0 1px 6px rgba(30,58,138,0.06)" }}>
      <div style={{ padding: "16px 24px", borderBottom: `1px solid ${P.border}`, background: P.purpleFaint, display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ fontSize: 15, fontWeight: 600, color: P.fg, margin: 0 }}>{contract.title}</h3>
          {(contract.service_name || contract.package_name) && (
            <p style={{ fontSize: 12, color: P.fgDim, marginTop: 4 }}>
              {[contract.service_name, contract.package_name].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
        <span style={{ flexShrink: 0, fontSize: 11, fontWeight: 600, padding: "3px 12px", borderRadius: 99, background: st.bg, color: st.color }}>{st.label}</span>
      </div>
      <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
          <div style={{ background: P.purpleFaint, borderRadius: 12, padding: "14px 16px" }}>
            <p style={{ fontSize: 11, color: P.fgFaint, fontWeight: 600 }}>Contract Value</p>
            <p style={{ fontSize: 18, fontWeight: 700, color: P.fg, marginTop: 6 }}>{fmtCurrency(contract.value, contract.currency)}</p>
          </div>
          <div style={{ background: P.purpleFaint, borderRadius: 12, padding: "14px 16px" }}>
            <p style={{ fontSize: 11, color: P.fgFaint, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}><Calendar style={{ width: 11, height: 11 }} /> Start Date</p>
            <p style={{ fontSize: 14, fontWeight: 600, color: P.fg, marginTop: 6 }}>{contract.start_date ?? "—"}</p>
          </div>
          <div style={{ background: P.purpleFaint, borderRadius: 12, padding: "14px 16px" }}>
            <p style={{ fontSize: 11, color: P.fgFaint, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}><Calendar style={{ width: 11, height: 11 }} /> End Date</p>
            <p style={{ fontSize: 14, fontWeight: 600, color: P.fg, marginTop: 6 }}>{contract.end_date ?? "Ongoing"}</p>
          </div>
        </div>

        {/* ── Period / completion tracker ───────────────────────────── */}
        {(contract.status === "active" || contract.status === "pending") && (
          <div style={{ background: `${barColor}08`, border: `1px solid ${barColor}20`, borderRadius: 12, padding: "14px 16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              {isMonthly
                ? <RefreshCw style={{ width: 13, height: 13, color: "#059669" }} />
                : <InfinityIcon style={{ width: 13, height: 13, color: P.purple }} />}
              <span style={{ fontSize: 12, fontWeight: 700, color: P.fg }}>
                {info.kind === "monthly" ? `Month ${info.periodNum} · Current Billing Period` :
                 info.kind === "fixed"   ? "Contract Duration" :
                 "Delivery Progress"}
              </span>
              {info.kind === "monthly" && (
                <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 700, color: barColor }}>
                  {info.daysLeft === 0 ? "Renews today" : `${info.daysLeft} day${info.daysLeft !== 1 ? "s" : ""} left in period`}
                </span>
              )}
              {info.kind === "fixed" && (
                <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 700, color: barColor }}>
                  {info.daysLeft === 0 ? "Ends today" : `${info.daysLeft} day${info.daysLeft !== 1 ? "s" : ""} remaining`}
                </span>
              )}
            </div>

            {info.kind === "monthly" && (
              <div style={{ marginBottom: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                  <span style={{ fontSize: 11, color: P.fgDim, display: "flex", alignItems: "center", gap: 4 }}>
                    <CalendarClock style={{ width: 11, height: 11 }} />
                    {fmtShort(info.periodStart)} – {fmtShort(info.periodEnd)}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 600, color: barColor }}>{info.pct}% elapsed</span>
                </div>
                <div style={{ height: 7, background: "rgba(0,0,0,0.07)", borderRadius: 99, overflow: "hidden" }}>
                  <div style={{ height: "100%", borderRadius: 99, width: `${info.pct}%`, background: barColor, transition: "width .7s" }} />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                  <span style={{ fontSize: 10, color: P.fgFaint }}>Period start</span>
                  <span style={{ fontSize: 10, color: P.fgFaint }}>Renews {fmtShort(info.periodEnd)}</span>
                </div>
              </div>
            )}

            {info.kind === "fixed" && (
              <div style={{ marginBottom: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                  <span style={{ fontSize: 11, color: P.fgDim }}>{contract.start_date}</span>
                  <span style={{ fontSize: 11, fontWeight: 600, color: barColor }}>{info.pct}% complete</span>
                </div>
                <div style={{ height: 7, background: "rgba(0,0,0,0.07)", borderRadius: 99, overflow: "hidden" }}>
                  <div style={{ height: "100%", borderRadius: 99, width: `${info.pct}%`, background: barColor, transition: "width .7s" }} />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                  <span style={{ fontSize: 10, color: P.fgFaint }}>Start</span>
                  <span style={{ fontSize: 10, color: P.fgFaint }}>Ends {fmtShort(info.end)}</span>
                </div>
              </div>
            )}

            {info.kind === "ongoing" && info.pct > 0 && (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                  <span style={{ fontSize: 11, color: P.fgDim, display: "flex", alignItems: "center", gap: 4 }}>
                    <TrendingUp style={{ width: 11, height: 11 }} /> Delivery progress
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 600, color: barColor }}>{info.pct}%</span>
                </div>
                <div style={{ height: 7, background: "rgba(0,0,0,0.07)", borderRadius: 99, overflow: "hidden" }}>
                  <div style={{ height: "100%", borderRadius: 99, width: `${info.pct}%`, background: barColor, transition: "width .7s" }} />
                </div>
              </div>
            )}
          </div>
        )}

        {contract.progress > 0 && (contract.contract_type !== "monthly") && !(contract.status === "active" || contract.status === "pending") && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 12, color: P.fgDim, fontWeight: 500, display: "flex", alignItems: "center", gap: 6 }}>
                <TrendingUp style={{ width: 13, height: 13, color: "#3b82f6" }} /> Delivery Progress
              </span>
              <span style={{ fontSize: 14, fontWeight: 700, color: P.fg }}>{contract.progress}%</span>
            </div>
            <div style={{ height: 6, background: "rgba(30,58,138,0.08)", borderRadius: 99, overflow: "hidden" }}>
              <div style={{ height: "100%", borderRadius: 99, width: `${contract.progress}%`, background: contract.progress >= 80 ? "#10B981" : contract.progress >= 50 ? P.purple : "#f59e0b", transition: "width .7s ease" }} />
            </div>
          </div>
        )}
        {contract.services && contract.services.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {contract.services.map(s => (
              <span key={s.id} style={{ fontSize: 11, fontWeight: 600, padding: "4px 12px", borderRadius: 8, background: P.purpleSoft, color: P.purple, border: `1px solid ${P.borderBright}` }}>
                {s.name}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Purchase modal ───────────────────────────────────────────────────────────
function PurchaseModal({ item, type, onClose, onDone }: {
  item: PortalService | PortalPackage | null
  type: "service" | "package"
  onClose: () => void
  onDone: () => void
}) {
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10))
  const [notes,     setNotes]     = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [success,    setSuccess]    = useState(false)
  const [error,      setError]      = useState<string | null>(null)

  if (!item) return null

  const price = type === "service" ? (item as PortalService).pricing_amount : (item as PortalPackage).price

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true); setError(null)
    try {
      const res = await portalApi.purchase({ type, item_id: item!.id, start_date: startDate, notes })
      if (res?.success) { setSuccess(true) }
      else setError(res?.message ?? "Failed to submit purchase.")
    } catch {
      setError("Connection error. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(10,22,40,0.55)", backdropFilter: "blur(4px)" }} onClick={onClose} />
      <div style={{ position: "relative", background: P.surface, borderRadius: 20, width: "100%", maxWidth: 480, boxShadow: "0 20px 60px rgba(10,22,40,0.25), 0 4px 16px rgba(10,22,40,0.12)", overflow: "hidden" }}>
        {/* Header */}
        <div style={{ padding: "20px 24px 18px", borderBottom: `1px solid ${P.border}`, background: P.purpleFaint, display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: P.purpleDim, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 4 }}>
              {type === "package" ? "Service Package" : "Individual Service"}
            </div>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: P.fg, margin: 0 }}>{item.name}</h3>
            <p style={{ fontSize: 18, fontWeight: 700, color: P.purple, marginTop: 4 }}>
              {fmtCurrency(price)}
              {type === "package" && (item as PortalPackage).duration && (
                <span style={{ fontSize: 12, fontWeight: 500, color: P.fgDim }}> / {(item as PortalPackage).duration}</span>
              )}
              {type === "service" && (item as PortalService).pricing_type === "monthly" && (
                <span style={{ fontSize: 12, fontWeight: 500, color: P.fgDim }}> / month</span>
              )}
            </p>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", padding: 4, color: P.fgDim, borderRadius: 8 }}>
            <X style={{ width: 18, height: 18 }} />
          </button>
        </div>

        {success ? (
          <div style={{ padding: "40px 24px", textAlign: "center" }}>
            <div style={{ width: 56, height: 56, borderRadius: "50%", background: "rgba(16,185,129,0.1)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
              <CheckCircle2 style={{ width: 28, height: 28, color: "#059669" }} />
            </div>
            <h3 style={{ fontSize: 17, fontWeight: 700, color: P.fg, margin: "0 0 8px" }}>Request Submitted!</h3>
            <p style={{ fontSize: 13, color: P.fgDim, lineHeight: 1.6 }}>
              Your purchase request has been received. Our team will review it and contact you shortly to confirm the details.
            </p>
            <button onClick={onDone} style={{ marginTop: 24, padding: "10px 32px", borderRadius: 12, background: "linear-gradient(135deg,#60a5fa,#1d4ed8)", color: "#fff", fontWeight: 600, fontSize: 14, border: "none", cursor: "pointer" }}>
              View My Contracts
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ padding: "24px" }}>
            {error && (
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.15)", borderRadius: 10, fontSize: 13, color: "#b91c1c", marginBottom: 16 }}>
                <AlertCircle style={{ width: 15, height: 15, flexShrink: 0 }} /> {error}
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, color: P.fgDim, letterSpacing: "0.05em", display: "block", marginBottom: 6 }}>
                  Requested Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  style={{ width: "100%", fontSize: 13, padding: "10px 14px", borderRadius: 10, border: `1px solid ${P.border}`, background: P.bg, color: P.fg, outline: "none", boxSizing: "border-box" }}
                  onFocus={e => { e.currentTarget.style.borderColor = P.purple }}
                  onBlur= {e => { e.currentTarget.style.borderColor = P.border }}
                />
              </div>
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, color: P.fgDim, letterSpacing: "0.05em", display: "block", marginBottom: 6 }}>
                  Notes / Requirements <span style={{ fontWeight: 400, opacity: 0.6 }}>(optional)</span>
                </label>
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Any specific requirements or questions for our team…"
                  rows={3}
                  style={{ width: "100%", fontSize: 13, padding: "10px 14px", borderRadius: 10, border: `1px solid ${P.border}`, background: P.bg, color: P.fg, outline: "none", resize: "vertical", fontFamily: "inherit", boxSizing: "border-box" }}
                  onFocus={e => { e.currentTarget.style.borderColor = P.purple }}
                  onBlur= {e => { e.currentTarget.style.borderColor = P.border }}
                />
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
              <button type="button" onClick={onClose} style={{ flex: 1, padding: "11px 0", borderRadius: 12, border: `1px solid ${P.border}`, background: "transparent", color: P.fgDim, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                Cancel
              </button>
              <button type="submit" disabled={submitting} style={{ flex: 2, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "11px 0", borderRadius: 12, background: "linear-gradient(135deg,#60a5fa,#1d4ed8)", color: "#fff", fontSize: 13, fontWeight: 700, border: "none", cursor: submitting ? "not-allowed" : "pointer", opacity: submitting ? 0.75 : 1 }}>
                {submitting ? <Loader2 className="animate-spin" style={{ width: 15, height: 15 }} /> : <ShoppingCart style={{ width: 15, height: 15 }} />}
                {submitting ? "Submitting…" : "Confirm Purchase"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

// ─── Service card ─────────────────────────────────────────────────────────────
function ServiceCard({ service, onBuy }: { service: PortalService; onBuy: () => void }) {
  return (
    <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 18, overflow: "hidden", boxShadow: "0 2px 12px rgba(30,58,138,0.08)", display: "flex", flexDirection: "column", transition: "box-shadow .2s, transform .2s" }}
      onMouseOver={e => { const el = e.currentTarget as HTMLElement; el.style.boxShadow = "0 8px 28px rgba(29,78,216,0.14)"; el.style.transform = "translateY(-2px)" }}
      onMouseOut ={e => { const el = e.currentTarget as HTMLElement; el.style.boxShadow = "0 2px 12px rgba(30,58,138,0.08)"; el.style.transform = "translateY(0)" }}>

      {/* Accent top bar */}
      <div style={{ height: 4, background: "linear-gradient(90deg,#60a5fa,#1d4ed8)" }} />

      {/* Body */}
      <div style={{ padding: "20px 22px 0", display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>

        {/* Icon + category row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: "linear-gradient(135deg,#3b82f6,#1D4ED8)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 12px rgba(29,78,216,0.25)" }}>
            <Zap style={{ width: 20, height: 20, color: "#fff" }} />
          </div>
          {service.category && (
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", padding: "4px 12px", borderRadius: 99, background: P.purpleSoft, color: P.purple, border: `1px solid ${P.borderBright}` }}>
              {service.category}
            </span>
          )}
        </div>

        {/* Title + price */}
        <div>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: P.fg, margin: "0 0 6px", lineHeight: 1.3 }}>{service.name}</h3>
          <div style={{ display: "flex", alignItems: "baseline", gap: 5 }}>
            <span style={{ fontSize: 26, fontWeight: 800, color: P.purple, letterSpacing: "-0.02em" }}>{fmtCurrency(service.pricing_amount)}</span>
            <span style={{ fontSize: 12, color: P.fgDim, fontWeight: 500 }}>
              {service.pricing_type === "monthly" ? "/ month" : service.pricing_type === "one-time" ? "one-time" : service.pricing_type ?? ""}
            </span>
          </div>
        </div>

        {/* Description */}
        {service.description && (
          <p style={{ fontSize: 12, color: P.fgDim, lineHeight: 1.7, margin: 0 }}>{service.description}</p>
        )}

        {/* Deliverables */}
        {service.deliverables.length > 0 && (
          <div style={{ background: P.purpleFaint, borderRadius: 12, padding: "12px 14px" }}>
            <p style={{ fontSize: 10, fontWeight: 700, color: P.fgFaint, letterSpacing: "0.07em", textTransform: "uppercase", margin: "0 0 8px" }}>What's included</p>
            <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 7 }}>
              {service.deliverables.map((d, i) => (
                <li key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12, color: P.fgDim }}>
                  <div style={{ width: 16, height: 16, borderRadius: 99, background: "rgba(16,185,129,0.15)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>
                    <Check style={{ width: 10, height: 10, color: "#10B981" }} />
                  </div>
                  {d}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Footer button */}
      <div style={{ padding: "16px 22px" }}>
        <button onClick={onBuy}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "12px 0", borderRadius: 12, background: "linear-gradient(135deg,#3b82f6,#1D4ED8)", color: "#fff", fontSize: 13, fontWeight: 700, border: "none", cursor: "pointer", width: "100%", letterSpacing: "0.02em", boxShadow: "0 4px 14px rgba(29,78,216,0.3)", transition: "opacity .15s, box-shadow .15s" }}
          onMouseOver={e => { const el = e.currentTarget as HTMLElement; el.style.opacity = "0.9"; el.style.boxShadow = "0 6px 20px rgba(29,78,216,0.4)" }}
          onMouseOut ={e => { const el = e.currentTarget as HTMLElement; el.style.opacity = "1"; el.style.boxShadow = "0 4px 14px rgba(29,78,216,0.3)" }}>
          <ShoppingCart style={{ width: 14, height: 14 }} /> Request Service
        </button>
      </div>
    </div>
  )
}

// ─── Package card ─────────────────────────────────────────────────────────────
function PackageCard({ pkg, onBuy }: { pkg: PortalPackage; onBuy: () => void }) {
  return (
    <div style={{ background: P.surface, border: pkg.is_popular ? `2px solid ${P.purple}` : `1px solid ${P.border}`, borderRadius: 16, overflow: "hidden", boxShadow: pkg.is_popular ? "0 4px 20px rgba(29,78,216,0.15)" : "0 1px 6px rgba(0,0,0,0.07)", display: "flex", flexDirection: "column" }}>
      {pkg.is_popular && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 5, padding: "5px 0", background: "linear-gradient(135deg,#60a5fa,#1d4ed8)", fontSize: 10, fontWeight: 700, color: "#fff", letterSpacing: "0.05em" }}>
          <Star style={{ width: 10, height: 10 }} /> MOST POPULAR
        </div>
      )}
      <div style={{ padding: "18px 20px 14px", borderBottom: `1px solid ${P.border}`, background: pkg.is_popular ? "rgba(29,78,216,0.06)" : P.purpleFaint }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
          <div style={{ width: 30, height: 30, borderRadius: 8, background: "linear-gradient(135deg,#60a5fa,#1d4ed8)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Package style={{ width: 14, height: 14, color: "#fff" }} />
          </div>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: P.fg, margin: 0 }}>{pkg.name}</h3>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
          <span style={{ fontSize: 22, fontWeight: 800, color: P.purple }}>{fmtCurrency(pkg.price)}</span>
          {pkg.duration && <span style={{ fontSize: 12, color: P.fgDim }}>/ {pkg.duration}</span>}
          {pkg.discount && <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 99, background: "rgba(16,185,129,0.1)", color: "#059669" }}>{pkg.discount}% OFF</span>}
        </div>
        {pkg.description && <p style={{ fontSize: 12, color: P.fgDim, lineHeight: 1.6, margin: "8px 0 0" }}>{pkg.description}</p>}
      </div>
      {pkg.services.length > 0 && (
        <div style={{ padding: "14px 20px", flex: 1 }}>
          <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
            {pkg.services.map(s => (
              <li key={s.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: P.fgDim }}>
                <Check style={{ width: 13, height: 13, color: "#059669", flexShrink: 0 }} />
                <span style={{ fontWeight: 500, color: P.fg }}>{s.name}</span>
                {s.category && <span style={{ color: P.fgFaint }}>· {s.category}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div style={{ padding: "14px 20px", borderTop: `1px solid ${P.border}`, marginTop: "auto" }}>
        <button onClick={onBuy} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "11px 0", borderRadius: 12, background: "linear-gradient(135deg,#60a5fa,#1d4ed8)", color: "#fff", fontSize: 13, fontWeight: 700, border: "none", cursor: "pointer", width: "100%", transition: "opacity .15s" }}
          onMouseOver={e => { (e.currentTarget as HTMLElement).style.opacity = "0.88" }}
          onMouseOut ={e => { (e.currentTarget as HTMLElement).style.opacity = "1" }}>
          <ShoppingCart style={{ width: 14, height: 14 }} /> Purchase Package
        </button>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function PurchasePage() {
  const { contracts, refreshContracts, refreshInvoices } = useClientPortal()
  const [tab, setTab] = useState<"contracts" | "catalog">("catalog")

  const [packages,  setPackages]  = useState<PortalPackage[]>([])
  const [catLoad,   setCatLoad]   = useState(true)
  const [catError,  setCatError]  = useState<string | null>(null)

  const [modalItem, setModalItem] = useState<PortalService | PortalPackage | null>(null)
  const [modalType, setModalType] = useState<"service" | "package">("service")

  useEffect(() => {
    portalApi.catalog()
      .then(res => {
        setPackages(res?.packages ?? [])
      })
      .catch(() => setCatError("Failed to load service catalog."))
      .finally(() => setCatLoad(false))
  }, [])

  const active   = contracts.filter(c => c.status === "active").length
  const totalVal = contracts.reduce((s, c) => s + Number(c.value ?? 0), 0)

  function openModal(item: PortalService | PortalPackage, type: "service" | "package") {
    setModalItem(item); setModalType(type)
  }

  function handlePurchaseDone() {
    setModalItem(null)
    refreshContracts()   // pull the freshly-created pending contract immediately
    refreshInvoices()    // pull the auto-generated invoice into the billing page
    setTab("contracts")
  }

  return (
    <div style={{ backgroundColor: P.bg, minHeight: "100%", fontFamily: "inherit" }}>

      {/* Header */}
      <div style={{ padding: "32px 32px 0", borderBottom: `1px solid ${P.border}` }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: P.purpleDim, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6 }}>
          Client Portal
        </p>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: P.fg, margin: "0 0 4px", letterSpacing: "-0.01em", display: "flex", alignItems: "center", gap: 10 }}>
          <FileCheck2 style={{ width: 20, height: 20, color: P.purple }} />
          Packages & Contracts
        </h1>
        <p style={{ fontSize: 13, color: P.fgDim, margin: "0 0 20px" }}>Purchase monthly packages here. For single services, submit a request from the Projects page.</p>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 0 }}>
          {([
            { key: "catalog",   label: "Browse Packages", icon: ShoppingCart },
            { key: "contracts", label: `My Contracts (${contracts.length})`, icon: FileCheck2 },
          ] as const).map(t => (
            <button key={t.key} onClick={() => setTab(t.key)} style={{
              display: "flex", alignItems: "center", gap: 7,
              padding: "10px 20px", fontSize: 13, fontWeight: 600, border: "none", cursor: "pointer",
              background: "transparent", borderBottom: tab === t.key ? `2px solid ${P.purple}` : "2px solid transparent",
              color: tab === t.key ? P.purple : P.fgDim, marginBottom: -1, transition: "all .15s",
            }}>
              <t.icon style={{ width: 14, height: 14 }} />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: "24px 32px", display: "flex", flexDirection: "column", gap: 20 }}>

        {/* ── Browse Services tab ───────────────────────────────────────── */}
        {tab === "catalog" && (
          <>
            {catLoad ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "60px 0" }}>
                <Loader2 className="animate-spin" style={{ width: 28, height: 28, color: P.purple }} />
              </div>
            ) : catError ? (
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "20px 24px", background: P.surface, border: `1px solid ${P.border}`, borderRadius: 16, fontSize: 13, color: "#b91c1c" }}>
                <AlertCircle style={{ width: 16, height: 16 }} /> {catError}
              </div>
            ) : (
              <>
                {/* Packages section */}
                {packages.length > 0 && (
                  <section>
                    <h2 style={{ fontSize: 14, fontWeight: 700, color: P.fg, margin: "0 0 14px", display: "flex", alignItems: "center", gap: 8 }}>
                      <Package style={{ width: 16, height: 16, color: P.purple }} /> Monthly Packages
                    </h2>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14 }}>
                      {packages.map(pkg => (
                        <PackageCard key={pkg.id} pkg={pkg} onBuy={() => openModal(pkg, "package")} />
                      ))}
                    </div>
                  </section>
                )}

                <section>
                  <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 14, padding: "16px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                    <div>
                      <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: P.fg }}>Need a single service?</p>
                      <p style={{ margin: "4px 0 0", fontSize: 12, color: P.fgDim }}>Create a single-service request with due date in Requests. The system auto-groups it into monthly contract and bill.</p>
                    </div>
                    <button
                      onClick={() => { if (typeof window !== "undefined") window.location.href = "/client-portal/requests" }}
                      style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 14px", borderRadius: 10, border: `1px solid ${P.border}`, background: "#fff", color: P.purple, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                    >
                      Go To Requests
                    </button>
                  </div>
                </section>

                {packages.length === 0 && (
                  <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 16, padding: "64px 32px", textAlign: "center" }}>
                    <ShoppingCart style={{ width: 36, height: 36, color: P.fgFaint, margin: "0 auto 12px" }} />
                    <p style={{ fontSize: 14, color: P.fgDim }}>No monthly packages available yet. Check back soon!</p>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ── My Contracts tab ──────────────────────────────────────────── */}
        {tab === "contracts" && (
          <>
            {contracts.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
                {[
                  { label: "Total Contracts", value: contracts.length,      color: P.fg      },
                  { label: "Active",          value: active,                color: "#059669" },
                  { label: "Total Value",     value: fmtCurrency(totalVal), color: P.purple  },
                ].map(k => (
                  <div key={k.label} style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 14, padding: "16px 20px", boxShadow: "0 1px 6px rgba(30,58,138,0.06)" }}>
                    <p style={{ fontSize: 22, fontWeight: 700, color: k.color, margin: 0 }}>{k.value}</p>
                    <p style={{ fontSize: 12, color: P.fgDim, marginTop: 4 }}>{k.label}</p>
                  </div>
                ))}
              </div>
            )}

            {contracts.length === 0 ? (
              <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 16, padding: "64px 32px", textAlign: "center" }}>
                <FileCheck2 style={{ width: 36, height: 36, color: P.fgFaint, margin: "0 auto 12px" }} />
                <p style={{ fontSize: 14, color: P.fgDim, marginBottom: 16 }}>No contracts yet.</p>
                <button onClick={() => setTab("catalog")} style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 24px", borderRadius: 12, background: "linear-gradient(135deg,#60a5fa,#1d4ed8)", color: "#fff", fontSize: 13, fontWeight: 700, border: "none", cursor: "pointer" }}>
                  <ShoppingCart style={{ width: 14, height: 14 }} /> Browse Packages
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {contracts.map(c => <ContractCard key={c.id} contract={c} />)}
              </div>
            )}
          </>
        )}
      </div>

      {/* Purchase modal */}
      {modalItem && (
        <PurchaseModal
          item={modalItem}
          type={modalType}
          onClose={() => setModalItem(null)}
          onDone={handlePurchaseDone}
        />
      )}
    </div>
  )
}
