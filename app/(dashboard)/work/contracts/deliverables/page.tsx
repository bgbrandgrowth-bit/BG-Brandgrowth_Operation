"use client"

import { useState, useEffect, useCallback, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { productionApi, type ProductionBundle } from "@/lib/production-api"
import { getPageCache, setPageCache, PAGE_KEYS } from "@/lib/page-cache"
import DeliverablePanel, { type DeliverablesSidebarStats } from "@/components/work/DeliverablePanel"
import DeliverablesFunctionSidebar from "@/components/work/DeliverablesFunctionSidebar"
import ContractQuotaOverview from "@/components/work/contract-quota-overview"
import AddDeliverableDialog from "@/components/work/AddDeliverableDialog"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

function DeliverablesContent() {
  const searchParams = useSearchParams()
  const contractIdParam = searchParams.get("contractId") ? Number(searchParams.get("contractId")) : null

  const [bundles, setBundles] = useState<ProductionBundle[]>(() => {
    const cached = getPageCache<{ bundles?: ProductionBundle[] }>(PAGE_KEYS.WORK_CONTRACTS)
    return cached?.bundles ?? []
  })

  // Function Menu Sidebar States
  const [sidebarStats, setSidebarStats] = useState<DeliverablesSidebarStats | null>(null)
  const [activeQueue, setActiveQueue] = useState("current")
  const [activeClient, setActiveClient] = useState("")
  const [activeType, setActiveType] = useState("")
  const [activeMonth, setActiveMonth] = useState("")
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)

  // Add Deliverable Dialog State
  const [showAddModal, setShowAddModal] = useState(false)
  const [selectedAddContractId, setSelectedAddContractId] = useState<number | null>(contractIdParam)
  const [showContractPicker, setShowContractPicker] = useState(false)
  const [panelRefreshKey, setPanelRefreshKey] = useState(0)

  const loadBundles = useCallback(async () => {
    try {
      const res = await productionApi.getBundles({ status: "active,pending,draft,completed" })
      const list = (res as any).data ?? []
      setBundles(list)
      const existing = getPageCache<any>(PAGE_KEYS.WORK_CONTRACTS) || {}
      setPageCache(PAGE_KEYS.WORK_CONTRACTS, { ...existing, bundles: list })
    } catch {}
  }, [])

  useEffect(() => {
    loadBundles()
  }, [loadBundles])

  useAutoRefresh(loadBundles, 30_000)

  const handleOpenAdd = () => {
    if (contractIdParam) {
      setSelectedAddContractId(contractIdParam)
      setShowAddModal(true)
    } else if (bundles.length === 1) {
      setSelectedAddContractId(bundles[0].id)
      setShowAddModal(true)
    } else if (bundles.length > 1) {
      setShowContractPicker(true)
    }
  }

  const handleSelectContractForAdd = (id: number) => {
    setSelectedAddContractId(id)
    setShowContractPicker(false)
    setShowAddModal(true)
  }

  return (
    <div className="flex-1 flex h-[calc(100vh-85px)] overflow-hidden bg-[#F8FAFC]">
      {/* ── Operations & Queues Function Menu Sidebar ── */}
      <DeliverablesFunctionSidebar
        stats={sidebarStats}
        activeQueue={activeQueue}
        onSelectQueue={setActiveQueue}
        activeClient={activeClient}
        onSelectClient={setActiveClient}
        activeType={activeType}
        onSelectType={setActiveType}
        activeMonth={activeMonth}
        onSelectMonth={setActiveMonth}
        onAddDeliverable={bundles.length > 0 ? handleOpenAdd : undefined}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
      />

      {/* ── Main Deliverables Panel ── */}
      <div className="flex flex-1 overflow-hidden min-w-0">
        <DeliverablePanel
          contractId={contractIdParam}
          hideContractFilter={!!contractIdParam}
          className="flex-1"
          initialBundles={bundles}
          externalQueue={activeQueue}
          externalClient={activeClient}
          externalType={activeType}
          externalMonth={activeMonth}
          onQueueChange={setActiveQueue}
          onStatsCalculated={setSidebarStats}
          onAddClick={bundles.length > 0 ? handleOpenAdd : undefined}
          refreshKey={panelRefreshKey}
        />
        {contractIdParam && (
          <div className="w-72 flex-shrink-0 border-l border-gray-200 overflow-y-auto p-4 bg-white hidden xl:block">
            <ContractQuotaOverview contractId={contractIdParam} />
          </div>
        )}
      </div>

      {/* ── Contract Picker Modal (if no contractIdParam is active) ── */}
      <Dialog open={showContractPicker} onOpenChange={setShowContractPicker}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Select Contract for Deliverable</DialogTitle>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto space-y-1.5 py-2">
            {bundles.map(b => (
              <button
                key={b.id}
                onClick={() => handleSelectContractForAdd(b.id)}
                className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 transition-colors flex items-center justify-between group"
              >
                <div>
                  <div className="font-semibold text-slate-800 text-sm group-hover:text-blue-600">
                    {b.title}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {b.client_name} • {b.package_name || "Custom"}
                  </div>
                </div>
                <Button size="sm" variant="ghost" className="text-xs group-hover:text-blue-600">
                  Select
                </Button>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Add Deliverable Dialog ── */}
      {selectedAddContractId && (
        <AddDeliverableDialog
          mode="add"
          contractId={selectedAddContractId}
          open={showAddModal}
          onClose={() => setShowAddModal(false)}
          onCreated={() => {
            setShowAddModal(false)
            setPanelRefreshKey(k => k + 1)
          }}
        />
      )}
    </div>
  )
}

export default function DeliverablesPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center min-h-[50vh] text-slate-400">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-2" />
      </div>
    }>
      <DeliverablesContent />
    </Suspense>
  )
}
