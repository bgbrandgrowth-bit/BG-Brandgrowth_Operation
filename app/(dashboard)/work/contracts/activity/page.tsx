"use client"

import { useState, useEffect, useCallback, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { productionApi, type ProductionBundle } from "@/lib/production-api"
import { getPageCache, setPageCache, PAGE_KEYS } from "@/lib/page-cache"
import ContractSidePanel from "@/components/work/ContractSidePanel"
import { ActivityFeed } from "@/components/work/ActivityFeed"
import { MilestoneTracker } from "@/components/work/MilestoneTracker"
import { Clock, Layers } from "lucide-react"

function ActivityContent() {
  const searchParams = useSearchParams()
  const initialContractId = searchParams.get("contractId") ? Number(searchParams.get("contractId")) : null

  const [bundles, setBundles] = useState<ProductionBundle[]>(() => {
    const cached = getPageCache<{ bundles?: ProductionBundle[] }>(PAGE_KEYS.WORK_CONTRACTS)
    return cached?.bundles ?? []
  })
  const [selectedId, setSelectedId] = useState<number | null>(initialContractId)

  const loadBundles = useCallback(async () => {
    try {
      const res = await productionApi.getBundles({ status: "active,pending,draft,completed" })
      const list: ProductionBundle[] = (res as any).data ?? []
      setBundles(list)
      const existing = getPageCache<any>(PAGE_KEYS.WORK_CONTRACTS) || {}
      setPageCache(PAGE_KEYS.WORK_CONTRACTS, { ...existing, bundles: list })
      if (!selectedId && list.length > 0) {
        setSelectedId(list[0].id)
      }
    } catch {}
  }, [selectedId])

  useEffect(() => {
    loadBundles()
  }, [loadBundles])

  const selectedBundle = bundles.find(b => b.id === selectedId)

  return (
    <div className="flex-1 flex h-[calc(100vh-85px)] overflow-hidden bg-[#F8FAFC]">
      <ContractSidePanel
        bundles={bundles}
        selectedId={selectedId}
        onSelect={id => setSelectedId(id)}
      />
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
        {selectedId ? (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">{selectedBundle?.client_name ?? `Contract #${selectedId}`}</h2>
                <p className="text-xs text-slate-500">{selectedBundle?.package_name ?? selectedBundle?.contract_type ?? "Contract Activity & Audit Trail"}</p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-semibold border border-blue-200">
                {selectedBundle?.status ?? "active"}
              </span>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">Milestone Progress</h3>
              <MilestoneTracker contractId={selectedId} />
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">Live Activity Feed</h3>
              <ActivityFeed modelType="CrmContract" modelId={selectedId} />
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-28 text-slate-400">
            <Clock className="w-12 h-12 mb-3 opacity-30 text-slate-400" />
            <p className="text-sm font-semibold text-slate-600">Select a contract to view activity</p>
            <p className="text-xs text-slate-400 mt-1">Browse contracts in the sidebar to review time logs, audits, and milestones</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default function ActivityPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center min-h-[50vh] text-slate-400">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-2" />
      </div>
    }>
      <ActivityContent />
    </Suspense>
  )
}
