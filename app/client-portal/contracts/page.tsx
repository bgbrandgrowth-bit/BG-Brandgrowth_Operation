"use client"

import React, { useMemo, useState, useCallback } from "react"
import {
  FileText, Coins, Send, Search, ChevronDown, ChevronRight,
  Paperclip, CheckCircle2, Activity, Package, Calendar, Clock,
  AlertCircle, TrendingUp, X, Loader2,
} from "lucide-react"
import { useClientPortal } from "@/contexts/client-portal-context"
import { portalApi, type PortalContract, type PortalContractDelivery } from "@/lib/portal-api"

// â”€â”€â”€ Local types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
interface ContractWallet {
  contract_id: number
  contract_title: string
  package_name: string | null
  topup_rate: number
  credit_rollover: boolean
  period_month: string
  credits_total: number
  credits_used: number
  credits_remaining: number
  period_exists: boolean
}

interface DeliveryState {
  loading: boolean
  loaded: boolean
  deliveries: PortalContractDelivery[]
}

type ContractStatusFilter = "all" | "active" | "pending" | "completed" | "cancelled"
type DeliveryStatusFilter = "all" | "pending" | "in-progress" | "review" | "completed"

// â”€â”€â”€ Design tokens â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const P = {
  bg: "#F8FAFC",
  surface: "#FFFFFF",
  border: "rgba(0,0,0,0.07)",
  borderBright: "rgba(0,0,0,0.13)",
  blue: "#1D4ED8",
  blueFaint: "rgba(29,78,216,0.08)",
  fg: "#0F172A",
  fgDim: "rgba(15,23,42,0.55)",
  fgFaint: "rgba(15,23,42,0.25)",
}

// â”€â”€â”€ Status configs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const CONTRACT_STATUS: Record<string, { bg: string; color: string; label: string }> = {
  active:    { bg: "rgba(16,185,129,0.10)",  color: "#059669", label: "Active"    },
  pending:   { bg: "rgba(245,158,11,0.10)",  color: "#b45309", label: "Pending"   },
  completed: { bg: "rgba(100,116,139,0.10)", color: "#475569", label: "Completed" },
  cancelled: { bg: "rgba(239,68,68,0.08)",   color: "#dc2626", label: "Cancelled" },
}

const DELIVERY_STATUS: Record<string, { bg: string; color: string; label: string }> = {
  "pending":     { bg: "rgba(245,158,11,0.10)",  color: "#b45309", label: "Pending"     },
  "in-progress": { bg: "rgba(59,130,246,0.10)",  color: "#1d4ed8", label: "In Progress" },
  "review":      { bg: "rgba(139,92,246,0.10)",  color: "#7c3aed", label: "Review"      },
  "completed":   { bg: "rgba(16,185,129,0.10)",  color: "#059669", label: "Completed"   },
  "cancelled":   { bg: "rgba(100,116,139,0.10)", color: "#64748b", label: "Cancelled"   },
}

const DELIVERY_STATUS_FILTERS: { value: DeliveryStatusFilter; label: string }[] = [
  { value: "all",         label: "All"         },
  { value: "pending",     label: "Pending"     },
  { value: "in-progress", label: "In Progress" },
  { value: "review",      label: "Review"      },
  { value: "completed",   label: "Done"        },
]

// â”€â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function fmtMonthRange(s: string | null, e: string | null): string | null {
  const mo = (d: string, yr = false) => {
    const [y, m] = d.split("-").map(Number)
    return new Date(y, m - 1, 1).toLocaleDateString("en-US", yr ? { month: "short", year: "2-digit" } : { month: "short" })
  }
  if (s && e) {
    const [sy, sm] = s.split("-").map(Number)
    const [ey, em] = e.split("-").map(Number)
    return sy === ey && sm === em ? mo(e, true) : `${mo(s)} â€“ ${mo(e, true)}`
  }
  if (e) return `Until ${mo(e, true)}`
  if (s) return `From ${mo(s, true)}`
  return null
}

function fmtDate(d: string | null): string {
  if (!d) return "â€”"
  const [y, m, day] = d.split("-").map(Number)
  return new Date(y, m - 1, day).toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

function isOverdue(dueDate: string | null, status: string): boolean {
  if (!dueDate || status === "completed" || status === "cancelled") return false
  return new Date(dueDate).toDateString() < new Date().toDateString()
}

// â”€â”€â”€ Delivery row â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function DeliveryRow({ d }: { d: PortalContractDelivery }) {
  const s = DELIVERY_STATUS[d.status] ?? DELIVERY_STATUS["pending"]
  const overdue = isOverdue(d.due_date, d.status)

  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 8, padding: "10px 16px 10px 20px",
      borderTop: `1px solid ${P.border}`, background: "rgba(248,250,252,0.6)",
    }}>
      <div style={{ width: 3, height: 3, borderRadius: 999, background: s.color, flexShrink: 0 }} />
      {d.type && (
        <span style={{
          fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 5,
          background: P.blueFaint, color: P.blue, flexShrink: 0, whiteSpace: "nowrap",
        }}>
          {d.type}
        </span>
      )}
      <span style={{
        flex: 1, fontSize: 12, fontWeight: 500, color: P.fg, minWidth: 0,
        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
      }}>
        {d.name}
      </span>
      {d.due_date && (
        <span style={{
          fontSize: 11, color: overdue ? "#dc2626" : P.fgDim,
          display: "flex", alignItems: "center", gap: 3, flexShrink: 0,
        }}>
          <Calendar size={10} />
          {fmtDate(d.due_date)}
          {overdue && <span style={{ fontSize: 9, fontWeight: 700, color: "#dc2626" }}>OVERDUE</span>}
        </span>
      )}
      {d.attachments_count > 0 && (
        <span style={{
          fontSize: 11, color: P.fgDim, display: "flex", alignItems: "center",
          gap: 3, flexShrink: 0,
        }}>
          <Paperclip size={10} /> {d.attachments_count}
        </span>
      )}
      <span style={{
        fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 999,
        background: s.bg, color: s.color, flexShrink: 0, whiteSpace: "nowrap",
      }}>
        {s.label}
      </span>
    </div>
  )
}

// â”€â”€â”€ Contract card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function ContractCard({
  contract,
  deliveryState,
  onToggle,
  isOpen,
  deliveryFilter,
  searchQ,
}: {
  contract: PortalContract
  deliveryState: DeliveryState | undefined
  onToggle: (id: number) => void
  isOpen: boolean
  deliveryFilter: DeliveryStatusFilter
  searchQ: string
}) {
  const cs = CONTRACT_STATUS[contract.status] ?? CONTRACT_STATUS["pending"]
  const period = fmtMonthRange(contract.start_date, contract.end_date)
  const pct = Math.min(100, Math.max(0, contract.progress ?? 0))

  const filteredDeliveries = useMemo(() => {
    if (!deliveryState?.deliveries) return []
    let items = deliveryState.deliveries
    if (deliveryFilter !== "all") items = items.filter(d => d.status === deliveryFilter)
    if (searchQ) {
      const q = searchQ.toLowerCase()
      items = items.filter(d => d.name.toLowerCase().includes(q))
    }
    return items
  }, [deliveryState?.deliveries, deliveryFilter, searchQ])

  const deliverySummary = useMemo(() => {
    const all = deliveryState?.deliveries ?? []
    return {
      total:      all.length,
      inProgress: all.filter(d => d.status === "in-progress").length,
      review:     all.filter(d => d.status === "review").length,
      pending:    all.filter(d => d.status === "pending").length,
      completed:  all.filter(d => d.status === "completed").length,
    }
  }, [deliveryState?.deliveries])

  const barColor = pct >= 80 ? "#10b981" : pct >= 40 ? P.blue : "#f59e0b"

  return (
    <div style={{
      background: P.surface, border: `1px solid ${P.border}`, borderRadius: 14,
      overflow: "hidden", boxShadow: "0 1px 6px rgba(15,23,42,0.04)",
      transition: "box-shadow 0.2s",
    }}>
      {/* â”€â”€ header (always visible) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <button
        onClick={() => onToggle(contract.id)}
        style={{
          width: "100%", display: "flex", alignItems: "flex-start",
          justifyContent: "space-between", gap: 12, padding: "16px 16px",
          background: isOpen ? "rgba(29,78,216,0.02)" : "transparent",
          border: "none", cursor: "pointer", textAlign: "left",
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* title + status badge */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5, flexWrap: "wrap" }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: P.fg }}>
              {contract.title}
            </span>
            <span style={{
              fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 999,
              background: cs.bg, color: cs.color,
            }}>
              {cs.label}
            </span>
          </div>

          {/* meta row */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            {(contract.package_name || contract.service_name) && (
              <span style={{ fontSize: 11, color: P.fgDim, display: "flex", alignItems: "center", gap: 3 }}>
                <Package size={10} />
                {contract.package_name ?? contract.service_name}
              </span>
            )}
            {period && (
              <span style={{ fontSize: 11, color: P.fgDim, display: "flex", alignItems: "center", gap: 3 }}>
                <Calendar size={10} /> {period}
              </span>
            )}
            {contract.value > 0 && (
              <span style={{ fontSize: 11, fontWeight: 700, color: P.blue }}>
                {contract.currency} {contract.value.toLocaleString()}
              </span>
            )}
          </div>

          {/* delivery mini-stats (only once loaded + has items) */}
          {deliveryState?.loaded && deliverySummary.total > 0 && (
            <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
              {deliverySummary.inProgress > 0 && (
                <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 999, background: "rgba(59,130,246,0.1)", color: "#1d4ed8" }}>
                  {deliverySummary.inProgress} in progress
                </span>
              )}
              {deliverySummary.review > 0 && (
                <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 999, background: "rgba(139,92,246,0.1)", color: "#7c3aed" }}>
                  {deliverySummary.review} in review
                </span>
              )}
              {deliverySummary.pending > 0 && (
                <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 999, background: "rgba(245,158,11,0.1)", color: "#b45309" }}>
                  {deliverySummary.pending} pending
                </span>
              )}
              {deliverySummary.completed > 0 && (
                <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 999, background: "rgba(16,185,129,0.1)", color: "#059669" }}>
                  {deliverySummary.completed} done
                </span>
              )}
            </div>
          )}
        </div>

        {/* right: progress + chevron */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8, flexShrink: 0, paddingTop: 2 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ width: 56, height: 5, borderRadius: 999, background: P.blueFaint, overflow: "hidden" }}>
              <div style={{
                width: `${pct}%`, height: "100%", borderRadius: 999,
                background: barColor, transition: "width 0.4s ease",
              }} />
            </div>
            <span style={{ fontSize: 11, fontWeight: 700, color: P.fgDim, minWidth: 28, textAlign: "right" }}>
              {pct}%
            </span>
          </div>
          {isOpen
            ? <ChevronDown size={15} color={P.blue} />
            : <ChevronRight size={15} color={P.fgFaint} />}
        </div>
      </button>

      {/* â”€â”€ expanded deliveries â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {isOpen && (
        <div style={{ borderTop: `1px solid ${P.border}` }}>
          {deliveryState?.loading ? (
            <div style={{
              padding: "18px 16px", display: "flex", alignItems: "center",
              justifyContent: "center", gap: 8,
            }}>
              <Loader2 size={14} color={P.blue} style={{ animation: "spin 1s linear infinite" }} />
              <span style={{ fontSize: 12, color: P.fgDim }}>Loading deliveriesâ€¦</span>
            </div>
          ) : filteredDeliveries.length === 0 ? (
            <div style={{ padding: "14px 20px" }}>
              <span style={{ fontSize: 12, color: P.fgDim }}>
                {(deliveryState?.deliveries.length ?? 0) === 0
                  ? "No deliveries recorded for this contract yet."
                  : "No deliveries match the current filter."}
              </span>
            </div>
          ) : (
            filteredDeliveries.map(d => <DeliveryRow key={d.id} d={d} />)
          )}
        </div>
      )}
    </div>
  )
}

// â”€â”€â”€ Page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export default function ContractsPage() {
  const { contracts } = useClientPortal()

  // wallet
  const [wallet, setWallet] = useState<ContractWallet[]>([])

  // filters
  const [searchQ, setSearchQ]                  = useState("")
  const [contractFilter, setContractFilter]    = useState<ContractStatusFilter>("all")
  const [deliveryFilter, setDeliveryFilter]    = useState<DeliveryStatusFilter>("all")

  // accordion + lazy delivery data
  const [expanded, setExpanded]                = useState<Set<number>>(new Set())
  const [deliveriesMap, setDeliveriesMap]      = useState<Record<number, DeliveryState>>({})

  React.useEffect(() => {
    portalApi.wallet().then((res: any) => {
      if (res?.success) setWallet(res.wallets ?? [])
    }).catch(() => {})
  }, [])

  // â”€â”€ toggle expand + lazy load â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleToggle = useCallback(async (contractId: number) => {
    setExpanded(prev => {
      const next = new Set(prev)
      if (next.has(contractId)) {
        next.delete(contractId)
        return next
      }
      next.add(contractId)
      return next
    })

    // fetch deliveries only once
    if (!deliveriesMap[contractId]?.loaded) {
      setDeliveriesMap(prev => ({
        ...prev,
        [contractId]: { loading: true, loaded: false, deliveries: [] },
      }))
      try {
        const res = await portalApi.contractDeliveries(contractId)
        setDeliveriesMap(prev => ({
          ...prev,
          [contractId]: { loading: false, loaded: true, deliveries: res.deliveries ?? [] },
        }))
      } catch {
        setDeliveriesMap(prev => ({
          ...prev,
          [contractId]: { loading: false, loaded: true, deliveries: [] },
        }))
      }
    }
  }, [deliveriesMap])

  // â”€â”€ stats â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const stats = useMemo(() => ({
    total:     contracts.length,
    active:    contracts.filter(c => c.status === "active").length,
    pending:   contracts.filter(c => c.status === "pending").length,
    completed: contracts.filter(c => c.status === "completed").length,
  }), [contracts])

  // â”€â”€ filtered contracts â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const filteredContracts = useMemo(() => {
    let list = contracts
    if (contractFilter !== "all") list = list.filter(c => c.status === contractFilter)
    if (searchQ) {
      const q = searchQ.toLowerCase()
      list = list.filter(c =>
        c.title.toLowerCase().includes(q) ||
        (c.package_name ?? "").toLowerCase().includes(q) ||
        (c.service_name ?? "").toLowerCase().includes(q),
      )
    }
    return list
  }, [contracts, contractFilter, searchQ])

  const CONTRACT_STATUS_FILTERS: { value: ContractStatusFilter; label: string; count?: number }[] = [
    { value: "all",       label: "All",       count: stats.total     },
    { value: "active",    label: "Active",    count: stats.active    },
    { value: "pending",   label: "Pending",   count: stats.pending   },
    { value: "completed", label: "Completed", count: stats.completed },
    { value: "cancelled", label: "Cancelled"                         },
  ]

  return (
    <div style={{ backgroundColor: P.bg, minHeight: "100%", fontFamily: "inherit" }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* â”€â”€ Fixed top: page header + stats â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {/* ── Header ───────────────────────────────────────────────────────── */}
      <div style={{ padding: "28px 32px 20px", borderBottom: `1px solid ${P.border}` }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: P.fgDim, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6 }}>
          Client Portal
        </p>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: P.fg, letterSpacing: "-0.01em", display: "flex", alignItems: "center", gap: 8 }}>
              <FileText style={{ width: 20, height: 20, color: P.blue }} />
              Contract Management
            </h1>
            <p style={{ fontSize: 13, color: P.fgDim, margin: "4px 0 0" }}>
              Track your active contracts and delivery items.
            </p>
          </div>
          <button
            onClick={() => { if (typeof window !== "undefined") window.location.href = "/client-portal/requests" }}
            style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              border: `1px solid ${P.borderBright}`, background: P.surface,
              color: P.blue, borderRadius: 10, padding: "8px 14px",
              fontSize: 12, fontWeight: 700, cursor: "pointer", flexShrink: 0,
            }}
          >
            <Send style={{ width: 12, height: 12 }} />
            Request Inbox
          </button>
        </div>
      </div>

      {/* â”€â”€ Fixed filter bar â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {/* ── Content ─────────────────────────────────────────────────────── */}
      <div style={{ padding: "24px 32px", display: "flex", flexDirection: "column", gap: 20 }}>

        {/* stats KPI strip */}
        {contracts.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
            {[
              { label: "Total",     value: stats.total,     color: P.blue,    sub: "contracts",      icon: FileText     },
              { label: "Active",    value: stats.active,    color: "#059669", sub: "running now",    icon: Activity     },
              { label: "Pending",   value: stats.pending,   color: "#b45309", sub: "awaiting start", icon: Clock        },
              { label: "Completed", value: stats.completed, color: "#475569", sub: "finished",       icon: CheckCircle2 },
            ].map(stat => (
              <div
                key={stat.label}
                style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 14, padding: "16px 18px", boxShadow: "0 1px 6px rgba(29,78,216,0.06)", transition: "border-color .2s, background .2s" }}
                onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.borderColor = P.borderBright; (e.currentTarget as HTMLDivElement).style.background = "#F1F5F9" }}
                onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor = P.border; (e.currentTarget as HTMLDivElement).style.background = P.surface }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: P.blueFaint, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <stat.icon style={{ width: 15, height: 15, color: stat.color }} />
                  </div>
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, color: stat.color, lineHeight: 1 }}>{stat.value}</div>
                <div style={{ fontSize: 12, fontWeight: 600, color: P.fg, marginTop: 4, opacity: 0.7 }}>{stat.label}</div>
                <div style={{ fontSize: 11, color: P.fgDim, marginTop: 2 }}>{stat.sub}</div>
              </div>
            ))}
          </div>
        )}

        {/* filter bar */}
        <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 16, padding: "14px 20px", display: "flex", flexDirection: "column", gap: 10, boxShadow: "0 1px 6px rgba(29,78,216,0.04)" }}>
          {/* search */}
          <div style={{ position: "relative" }}>
            <Search size={13} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: P.fgFaint, pointerEvents: "none" }} />
            <input
              type="text"
              placeholder="Search contractsâ€¦"
              value={searchQ}
              onChange={e => setSearchQ(e.target.value)}
              style={{
                width: "100%", padding: "8px 30px 8px 30px",
                border: `1px solid ${P.border}`, borderRadius: 8, fontSize: 12,
                color: P.fg, background: "#f8fafc", outline: "none",
                boxSizing: "border-box",
              }}
            />
            {searchQ && (
              <button onClick={() => setSearchQ("")} style={{ position: "absolute", right: 9, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", padding: 2, color: P.fgDim }}>
                <X size={12} />
              </button>
            )}
          </div>
          {/* contract + delivery pills in one row */}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontSize: 9, fontWeight: 700, color: P.fgFaint, textTransform: "uppercase", letterSpacing: "0.07em" }}>Contract</span>
              {CONTRACT_STATUS_FILTERS.map(f => (
                <button key={f.value} onClick={() => setContractFilter(f.value)} style={{
                  padding: "4px 9px", borderRadius: 999, fontSize: 11, fontWeight: 700,
                  border: contractFilter === f.value ? `1px solid ${P.blue}` : `1px solid ${P.border}`,
                  background: contractFilter === f.value ? P.blue : "transparent",
                  color: contractFilter === f.value ? "#fff" : P.fgDim,
                  cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4,
                }}>
                  {f.label}
                  {f.count !== undefined && (
                    <span style={{ fontSize: 9, fontWeight: 700, background: contractFilter === f.value ? "rgba(255,255,255,0.3)" : P.blueFaint, color: contractFilter === f.value ? "#fff" : P.blue, borderRadius: 999, padding: "0 4px", minWidth: 14, textAlign: "center" }}>
                      {f.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div style={{ width: 1, height: 18, background: P.border, flexShrink: 0 }} />
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontSize: 9, fontWeight: 700, color: P.fgFaint, textTransform: "uppercase", letterSpacing: "0.07em" }}>Deliveries</span>
              {DELIVERY_STATUS_FILTERS.map(f => (
                <button key={f.value} onClick={() => setDeliveryFilter(f.value)} style={{
                  padding: "4px 9px", borderRadius: 999, fontSize: 11, fontWeight: 700,
                  border: deliveryFilter === f.value ? `1px solid ${P.blue}` : `1px solid ${P.border}`,
                  background: deliveryFilter === f.value ? P.blue : "transparent",
                  color: deliveryFilter === f.value ? "#fff" : P.fgDim,
                  cursor: "pointer",
                }}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

      {/* â”€â”€ Scrollable area: wallet + cards â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
          {/* credit wallet */}
          {wallet.length > 0 && (
            <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 14, overflow: "hidden" }}>
              <div style={{ padding: "9px 16px", borderBottom: `1px solid ${P.border}`, display: "flex", alignItems: "center", gap: 7 }}>
                <Coins style={{ width: 13, height: 13, color: P.blue }} />
                <p style={{ margin: 0, fontSize: 10, fontWeight: 700, color: P.fgDim, letterSpacing: "0.1em", textTransform: "uppercase" }}>Credit Wallet</p>
              </div>
              <div style={{ display: "grid", gap: 0 }}>
                {wallet.map((w, i) => {
                  const pct = w.credits_total > 0 ? Math.round((w.credits_used / w.credits_total) * 100) : 0
                  const low = w.credits_remaining <= 2
                  const barColor = low ? "#ef4444" : w.credits_remaining <= Math.ceil(w.credits_total * 0.25) ? "#f59e0b" : P.blue
                  const [yr, mo] = w.period_month.split("-")
                  const monthLabel = new Date(Number(yr), Number(mo) - 1).toLocaleString("default", { month: "long", year: "numeric" })
                  return (
                    <div key={w.contract_id} style={{ padding: "12px 16px", borderTop: i > 0 ? `1px solid ${P.border}` : "none" }}>
                      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
                        <div>
                          <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: P.fg }}>{w.contract_title}</p>
                          <p style={{ margin: "2px 0 0", fontSize: 11, color: P.fgDim }}>{w.package_name ?? "Contract"} Â· {monthLabel}</p>
                        </div>
                        <div style={{ textAlign: "right", flexShrink: 0 }}>
                          <p style={{ margin: 0, fontSize: 20, fontWeight: 800, color: low ? "#ef4444" : P.blue, lineHeight: 1 }}>{w.credits_remaining}</p>
                          <p style={{ margin: "2px 0 0", fontSize: 9, color: P.fgFaint, fontWeight: 600 }}>CREDITS LEFT</p>
                        </div>
                      </div>
                      <div style={{ background: P.blueFaint, borderRadius: 999, height: 5, overflow: "hidden", marginBottom: 6 }}>
                        <div style={{ width: `${pct}%`, height: "100%", borderRadius: 999, background: barColor, transition: "width 0.4s ease" }} />
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div style={{ display: "flex", gap: 12 }}>
                          <span style={{ fontSize: 11, color: P.fgDim }}><b style={{ color: P.fg }}>{w.credits_used}</b> used</span>
                          <span style={{ fontSize: 11, color: P.fgDim }}><b style={{ color: P.fg }}>{w.credits_total}</b> total</span>
                        </div>
                        <div style={{ display: "flex", gap: 6 }}>
                          {w.credit_rollover && <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 999, background: P.blueFaint, color: P.blue }}>Rollover</span>}
                          {w.topup_rate > 0 && <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 999, background: "rgba(16,185,129,0.08)", color: "#059669" }}>${w.topup_rate}/credit top-up</span>}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* contract cards */}
          {filteredContracts.length === 0 ? (
            <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 14, padding: "32px 20px", textAlign: "center" }}>
              <FileText size={26} color={P.fgFaint} style={{ margin: "0 auto 10px" }} />
              <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: P.fgDim }}>
                {searchQ ? `No contracts match "${searchQ}"` : "No contracts in this view"}
              </p>
              {(searchQ || contractFilter !== "all") && (
                <button onClick={() => { setSearchQ(""); setContractFilter("all") }} style={{ marginTop: 10, fontSize: 12, color: P.blue, background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}>
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {filteredContracts.map(contract => (
                <ContractCard
                  key={contract.id}
                  contract={contract}
                  deliveryState={deliveriesMap[contract.id]}
                  onToggle={handleToggle}
                  isOpen={expanded.has(contract.id)}
                  deliveryFilter={deliveryFilter}
                  searchQ={deliveryFilter !== "all" || searchQ ? searchQ : ""}
                />
              ))}
            </div>
          )}

      </div>
    </div>
  )
}
