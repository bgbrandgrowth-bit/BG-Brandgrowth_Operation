"use client"

import { useEffect, useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Calendar, TrendingUp, AlertTriangle, ArrowRight, RefreshCw,
  Zap, ChevronLeft, ChevronRight, Layers, CheckCircle2,
} from "lucide-react"
import { productionApi, type ContractPeriod } from "@/lib/production-api"

// ─── Types ────────────────────────────────────────────────────────────────────

interface Props {
  contractId: number
  className?: string
}

const TYPE_COLORS: Record<string, { bar: string; text: string; bg: string }> = {
  design : { bar: "bg-violet-400", text: "text-violet-700", bg: "bg-violet-50" },
  video  : { bar: "bg-red-400",    text: "text-red-700",    bg: "bg-red-50"    },
  post   : { bar: "bg-blue-400",   text: "text-blue-700",   bg: "bg-blue-50"   },
  ads    : { bar: "bg-amber-400",  text: "text-amber-700",  bg: "bg-amber-50"  },
  copy   : { bar: "bg-green-400",  text: "text-green-700",  bg: "bg-green-50"  },
  other  : { bar: "bg-gray-400",   text: "text-gray-600",   bg: "bg-gray-50"   },
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function fmtMonth(ym: string) {
  const [y, m] = ym.split("-")
  return new Date(Number(y), Number(m) - 1).toLocaleDateString("en-US", {
    month: "short", year: "numeric",
  })
}

function QuotaBar({ used, total, barClass }: { used: number; total: number; barClass: string }) {
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0
  return (
    <div className="h-1.5 flex-1 rounded-full bg-gray-100 overflow-hidden">
      <div className={`h-full rounded-full ${barClass}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ContractQuotaOverview({ contractId, className = "" }: Props) {
  const [periods,      setPeriods]      = useState<ContractPeriod[]>([])
  const [activeMonth,  setActiveMonth]  = useState<string | null>(null)
  const [generating,   setGenerating]   = useState(false)
  const [loading,      setLoading]      = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await productionApi.getContractPeriods(contractId)
      const list = (res as any).data ?? []
      setPeriods(list)
      if (!activeMonth && list.length > 0) {
        // Default to current or nearest month
        const now = new Date().toISOString().slice(0, 7)
        const match = list.find((p: ContractPeriod) => p.period_month === now)
        setActiveMonth(match ? match.period_month : list[list.length - 1].period_month)
      }
    } catch {
      setPeriods([])
    } finally {
      setLoading(false)
    }
  }, [contractId, activeMonth])

  useEffect(() => { load() }, [contractId])

  const handleGenerate = async () => {
    setGenerating(true)
    try {
      await productionApi.generateContractPeriods(contractId)
      setActiveMonth(null)
      await load()
    } finally {
      setGenerating(false)
    }
  }

  // Active period data
  const activePeriod = periods.find(p => p.period_month === activeMonth) ?? null
  const today = new Date().toISOString().split("T")[0]
  const isPastCutoff = activePeriod?.request_cutoff
    ? today > activePeriod.request_cutoff
    : false

  const quotaEntries = activePeriod
    ? Object.entries(activePeriod.quota_by_type)
    : []

  // ─────────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className={`rounded-xl border bg-white p-4 animate-pulse ${className}`}>
        <div className="h-4 w-32 bg-gray-100 rounded mb-3" />
        <div className="h-20 bg-gray-50 rounded" />
      </div>
    )
  }

  if (periods.length === 0) {
    return (
      <div className={`rounded-xl border bg-white p-4 ${className}`}>
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-semibold text-gray-700 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-blue-500" />
            Monthly Quota
          </p>
        </div>
        <div className="text-center py-6 border border-dashed rounded-lg border-gray-200">
          <Layers className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-xs text-gray-500 mb-3">
            No periods generated yet. Click to initialise monthly tracking.
          </p>
          <Button size="sm" variant="outline" onClick={handleGenerate} disabled={generating}>
            {generating ? <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : null}
            Generate Periods
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className={`rounded-xl border bg-white overflow-hidden ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <p className="text-sm font-semibold text-gray-700 flex items-center gap-1.5">
          <TrendingUp className="w-4 h-4 text-blue-500" />
          Monthly Quota
        </p>
        <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={load}>
          <RefreshCw className="w-3 h-3 mr-1" /> Refresh
        </Button>
      </div>

      {/* Month tabs — scrollable */}
      <div className="flex overflow-x-auto border-b border-gray-100 bg-gray-50">
        {periods.map(p => {
          const isActive  = p.period_month === activeMonth
          const isCurrent = p.period_month === new Date().toISOString().slice(0, 7)
          return (
            <button
              key={p.period_month}
              onClick={() => setActiveMonth(p.period_month)}
              className={`flex-shrink-0 px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
                isActive
                  ? "border-blue-500 text-blue-700 bg-white"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-100"
              }`}
            >
              {fmtMonth(p.period_month)}
              {isCurrent && (
                <span className="ml-1 w-1.5 h-1.5 rounded-full bg-blue-400 inline-block align-middle" />
              )}
            </button>
          )
        })}
      </div>

      {/* Period detail */}
      {activePeriod && (
        <div className="p-4 space-y-3">

          {/* Period meta */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <Calendar className="w-3.5 h-3.5" />
              {activePeriod.period_start} → {activePeriod.period_end}
            </div>
            {activePeriod.request_cutoff && (
              <div className={`flex items-center gap-1 text-xs ${
                isPastCutoff ? "text-amber-600" : "text-gray-500"
              }`}>
                {isPastCutoff
                  ? <AlertTriangle className="w-3.5 h-3.5" />
                  : <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                }
                Cutoff: {activePeriod.request_cutoff}
                {isPastCutoff && (
                  <Badge className="ml-1 text-[10px] bg-amber-100 text-amber-700 border-amber-200 px-1.5 py-0">
                    Passed
                  </Badge>
                )}
              </div>
            )}
            <Badge
              className={`text-[10px] px-1.5 py-0 ml-auto ${
                activePeriod.status === "locked"
                  ? "bg-red-100 text-red-700 border-red-200"
                  : activePeriod.status === "closed"
                  ? "bg-gray-100 text-gray-500 border-gray-200"
                  : "bg-emerald-100 text-emerald-700 border-emerald-200"
              }`}
            >
              {activePeriod.status}
            </Badge>
          </div>

          {/* Quota rows */}
          {quotaEntries.length === 0 ? (
            <p className="text-xs text-gray-400 italic">No quota configured for this package.</p>
          ) : (
            <div className="space-y-2.5">
              {quotaEntries.map(([t, q]) => {
                const col   = TYPE_COLORS[t] ?? TYPE_COLORS.other
                const total = q.allocated + q.carry_over_in
                const pct   = total > 0 ? Math.min(100, Math.round((q.used / total) * 100)) : 0

                return (
                  <div key={t} className={`rounded-lg px-3 py-2.5 ${col.bg}`}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className={`text-xs font-semibold ${col.text} capitalize`}>{t}</span>
                      <div className="flex items-center gap-1">
                        {q.carry_over_in > 0 && (
                          <Badge className="text-[10px] bg-blue-100 text-blue-600 border-blue-200 px-1.5 py-0">
                            +{q.carry_over_in} carry-in
                          </Badge>
                        )}
                        {q.is_exceeded ? (
                          <Badge className="text-[10px] bg-red-100 text-red-700 border-red-200 px-1.5 py-0">
                            <Zap className="w-2.5 h-2.5 mr-0.5" /> Full
                          </Badge>
                        ) : q.available === 0 ? (
                          <Badge className="text-[10px] bg-amber-100 text-amber-700 border-amber-200 px-1.5 py-0">
                            Last slot
                          </Badge>
                        ) : null}
                        <span className="text-xs font-semibold text-gray-700 ml-1">
                          {q.used}/{total}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <QuotaBar used={q.used} total={total} barClass={
                        q.is_exceeded ? "bg-red-400" : pct >= 80 ? "bg-amber-400" : col.bar
                      } />
                      <span className="text-[10px] text-gray-400 shrink-0">{pct}%</span>
                    </div>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      {q.available} available
                      {q.carry_over_in > 0 && ` · ${q.allocated} plan + ${q.carry_over_in} carried`}
                    </p>
                  </div>
                )
              })}
            </div>
          )}

        </div>
      )}
    </div>
  )
}
