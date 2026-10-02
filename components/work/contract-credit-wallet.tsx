"use client"

import { useEffect, useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Coins, Zap, ClipboardList, TrendingUp,
  RefreshCw, ChevronDown, ChevronUp, AlertTriangle,
} from "lucide-react"
import { contractCreditApi, ContractWallet } from "@/lib/credit-api"

// ─── Mini progress bar ────────────────────────────────────────────────────────

function ProgressBar({ pct, className = "" }: { pct: number; className?: string }) {
  const clamped = Math.min(100, Math.max(0, pct))
  const color = clamped >= 90 ? "bg-red-500" : clamped >= 70 ? "bg-amber-500" : "bg-emerald-500"
  return (
    <div className={`h-2 w-full rounded-full bg-muted overflow-hidden ${className}`}>
      <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${clamped}%` }} />
    </div>
  )
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  contractId: number
  month?: string           // YYYY-MM — defaults to current month
  compact?: boolean        // condensed mode for sidebar
  onTopupRequest?: () => void
}

export function ContractCreditWallet({ contractId, month, compact = false, onTopupRequest }: Props) {
  const [wallet, setWallet] = useState<ContractWallet | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [expanded, setExpanded] = useState(!compact)

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const res = await contractCreditApi.getWallet(contractId, month)
      setWallet(res.data)
    } catch (e: any) {
      setError(e?.message ?? "Failed to load wallet")
    } finally {
      setLoading(false)
    }
  }, [contractId, month])

  useEffect(() => { load() }, [load])

  if (loading) {
    return (
      <div className="rounded-xl border bg-card p-4 animate-pulse">
        <div className="h-4 w-32 bg-muted rounded mb-3" />
        <div className="h-8 w-24 bg-muted rounded mb-2" />
        <div className="h-2 w-full bg-muted rounded" />
      </div>
    )
  }

  if (error || !wallet) {
    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
        {error || "No wallet data"}
      </div>
    )
  }

  const { wallet: w, auto_used, request_used, pending_topups, auto_deducted } = wallet
  const isLow = w.usage_pct >= 80
  const isCritical = w.usage_pct >= 95

  // ── Compact view ───────────────────────────────────────────────────────────
  if (compact && !expanded) {
    return (
      <div
        className={`rounded-xl border bg-card p-3.5 cursor-pointer hover:shadow-sm transition-all ${isCritical ? "border-red-300" : isLow ? "border-amber-300" : ""}`}
        onClick={() => setExpanded(true)}
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-indigo-500" />
            <span className="text-sm font-medium">Credits</span>
            {isCritical && <AlertTriangle className="w-3.5 h-3.5 text-red-500" />}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-indigo-600">{w.remaining}</span>
            <span className="text-xs text-muted-foreground">/ {w.total}</span>
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
          </div>
        </div>
        <ProgressBar pct={w.usage_pct} />
      </div>
    )
  }

  // ── Full view ──────────────────────────────────────────────────────────────
  return (
    <div className={`rounded-xl border bg-card overflow-hidden ${isCritical ? "border-red-300" : isLow ? "border-amber-300" : ""}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center">
            <Coins className="w-4 h-4 text-indigo-600" />
          </div>
          <div>
            <p className="text-sm font-semibold">Credit Wallet</p>
            <p className="text-xs text-muted-foreground">{wallet.period_month}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={load}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
          {compact && (
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setExpanded(false)}>
              <ChevronUp className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Big balance */}
      <div className="px-4 pb-3">
        <div className="flex items-end gap-2">
          <span className={`text-3xl font-bold ${isCritical ? "text-red-600" : isLow ? "text-amber-600" : "text-indigo-600"}`}>
            {w.remaining}
          </span>
          <span className="text-base text-muted-foreground mb-0.5">/ {w.total} credits</span>
          {isCritical && (
            <Badge variant="outline" className="text-xs border-red-300 text-red-600 bg-red-50 mb-0.5">
              Critical
            </Badge>
          )}
          {isLow && !isCritical && (
            <Badge variant="outline" className="text-xs border-amber-300 text-amber-600 bg-amber-50 mb-0.5">
              Low
            </Badge>
          )}
        </div>

        <ProgressBar pct={w.usage_pct} className="mt-2" />
        <p className="text-xs text-muted-foreground mt-1">{w.usage_pct}% used</p>
      </div>

      {/* Breakdown */}
      <div className="grid grid-cols-3 divide-x border-t text-center">
        <div className="px-2 py-2.5">
          <p className="text-xs text-muted-foreground">Allocated</p>
          <p className="text-sm font-bold mt-0.5">{w.allocated}</p>
        </div>
        <div className="px-2 py-2.5">
          <p className="text-xs text-muted-foreground">Rolled Over</p>
          <p className="text-sm font-bold mt-0.5 text-purple-600">{w.rolled_over}</p>
        </div>
        <div className="px-2 py-2.5">
          <p className="text-xs text-muted-foreground">Top-Up</p>
          <p className="text-sm font-bold mt-0.5 text-green-600">{w.topup}</p>
        </div>
      </div>

      {/* Usage by type */}
      <div className="px-4 py-3 border-t space-y-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Usage Breakdown</p>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-sm">
            <Zap className="w-3.5 h-3.5 text-blue-500" />
            <span className="text-muted-foreground">Auto Monthly</span>
          </div>
          <span className="text-sm font-medium text-blue-600">{auto_used} cr</span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-sm">
            <ClipboardList className="w-3.5 h-3.5 text-amber-500" />
            <span className="text-muted-foreground">On Request</span>
          </div>
          <span className="text-sm font-medium text-amber-600">{request_used} cr</span>
        </div>
        {auto_deducted && (
          <div className="flex items-center gap-1.5 mt-1">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
            <span className="text-xs text-green-700">Auto-deduct complete</span>
          </div>
        )}
      </div>

      {/* Package info */}
      <div className="px-4 pb-3 pt-0 border-t mt-0">
        <div className="flex items-center justify-between pt-3">
          <div>
            <p className="text-xs text-muted-foreground">Package</p>
            <p className="text-xs font-medium truncate max-w-32">{wallet.package_name ?? "—"}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Top-up Rate</p>
            <p className="text-xs font-medium">RM {wallet.topup_rate?.toFixed(2)}/cr</p>
          </div>
          {wallet.rollover && (
            <Badge variant="outline" className="text-xs text-purple-600 border-purple-200 bg-purple-50">
              Rollover ✓
            </Badge>
          )}
        </div>
      </div>

      {/* Pending top-ups */}
      {pending_topups.length > 0 && (
        <div className="px-4 pb-4 border-t pt-3">
          <p className="text-xs font-medium text-amber-700 mb-2">
            {pending_topups.length} pending top-up request{pending_topups.length > 1 ? "s" : ""}
          </p>
          {pending_topups.map(t => (
            <div key={t.id} className="flex items-center justify-between text-xs py-1">
              <span className="text-muted-foreground">{t.requested_by_name ?? "Staff"}</span>
              <span className="font-medium text-amber-700">+{t.credits_requested} cr (RM {t.amount_rm})</span>
            </div>
          ))}
        </div>
      )}

      {/* Top-up button */}
      {onTopupRequest && (
        <div className="px-4 pb-4">
          <Button variant="outline" size="sm" className="w-full gap-2 text-indigo-600 border-indigo-200 hover:bg-indigo-50"
            onClick={onTopupRequest}>
            <TrendingUp className="w-3.5 h-3.5" />
            Request Top-Up
          </Button>
        </div>
      )}
    </div>
  )
}
