"use client"

import { useEffect, useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  Plus, Edit2, Trash2, ToggleLeft, ToggleRight,
  Search, Star, Package2, Layers, TrendingUp,
  CheckCircle2, DollarSign, Tag, ChevronDown, ChevronRight, Coins,
} from "lucide-react"
import { ServiceFormModal } from "@/components/admin/service-form-modal"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { ServicePackageFormModal } from "@/components/admin/service-package-form-modal"
import { CatalogExportButton } from "@/components/admin/catalog-export-button"
import {
  servicesApi, servicePackagesApi, serviceCategoriesApi,
  ServiceCategory,
} from "@/lib/admin-api"

// ─── Types ────────────────────────────────────────────────────────────────────

interface Service {
  id: number
  name: string
  category: string
  description?: string
  pricing: { type: "monthly" | "project"; amount: number }
  deliverables: string[]
  active: boolean
}

interface ServicePackage {
  id: number
  name: string
  description?: string
  price: number
  duration: "monthly" | "project"
  discount: number
  popular: boolean
  active: boolean
  services: Array<{
    id: number; name: string; category: string; qty: number
    pricing: { type: "monthly" | "project"; amount: number }
  }>
  quota_config?: Record<string, number>
  monthly_credits?: number
  topup_rate?: number
  credit_rollover?: boolean
}

// ─── Stat Hero Card ───────────────────────────────────────────────────────────

function StatCard({
  icon: Icon, label, value, sub, accent,
}: {
  icon: React.ElementType
  label: string
  value: string | number
  sub?: string
  accent: string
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

// ─── Service Row (compact grouped tree item) ──────────────────────────────────

function ServiceRow({
  service, catColour, onEdit, onDelete, onToggle,
}: {
  service: Service
  catColour: string
  onEdit: () => void
  onDelete: () => void
  onToggle: () => void
}) {
  const { name, description, pricing, deliverables, active } = service
  return (
    <div className={`group flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50 transition-colors ${active ? "" : "opacity-50"}`}>
      {/* Dot */}
      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: catColour }} />

      {/* Name + meta */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium truncate">{name}</span>
          <Badge variant="outline" className="text-xs font-normal px-1.5 py-0 shrink-0">
            {pricing.type === "monthly" ? "/mo" : "/proj"}
          </Badge>
        </div>
        {description && (
          <p className="text-xs text-muted-foreground truncate mt-0.5">{description}</p>
        )}
        {deliverables?.length > 0 && (
          <div className="flex flex-wrap gap-x-3 mt-1">
            {deliverables.slice(0, 3).map((d, i) => (
              <span key={i} className="flex items-center gap-1 text-xs text-muted-foreground">
                <CheckCircle2 className="w-2.5 h-2.5 text-green-500 shrink-0" />{d}
              </span>
            ))}
            {deliverables.length > 3 && (
              <span className="text-xs text-muted-foreground">+{deliverables.length - 3} more</span>
            )}
          </div>
        )}
      </div>

      {/* Price */}
      <span className="text-sm font-bold tabular-nums shrink-0">
        ${(pricing.amount ?? 0).toLocaleString()}
      </span>

      {/* Actions */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          onClick={onToggle}
          title={active ? "Deactivate" : "Activate"}
          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          {active
            ? <ToggleRight className="w-4 h-4 text-green-500" />
            : <ToggleLeft className="w-4 h-4" />}
        </button>
        <button
          onClick={onEdit}
          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors opacity-0 group-hover:opacity-100"
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onDelete}
          className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

// ─── Package Card ─────────────────────────────────────────────────────────────

function PackageCard({
  pkg, onEdit, onDelete, onToggle,
}: {
  pkg: ServicePackage
  onEdit: () => void
  onDelete: () => void
  onToggle: () => void
}) {
  const totalServiceValue = pkg.services.reduce(
    (sum, s) => sum + (s.pricing.amount ?? 0) * (s.qty ?? 1), 0
  )
  const savings = totalServiceValue - pkg.price

  return (
    <div
      className={`group relative rounded-2xl border bg-card overflow-hidden transition-all duration-200 hover:shadow-md
        ${pkg.active ? "" : "opacity-60"}`}
    >
      {/* Popular gradient header */}
      {pkg.popular ? (
        <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500" />
      ) : (
        <div className="h-1 w-full bg-muted" />
      )}

      <div className="p-4 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            {pkg.popular && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 mb-1.5">
                <Star className="w-3 h-3 fill-current" /> Popular
              </span>
            )}
            <p className="font-semibold text-sm leading-tight">{pkg.name}</p>
            {pkg.description && (
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{pkg.description}</p>
            )}
          </div>
          {/* Big price */}
          <div className="text-right shrink-0">
            <p className="text-base md:text-lg font-bold leading-tight tabular-nums leading-none">
              ${(pkg.price ?? 0).toLocaleString()}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {pkg.duration === "monthly" ? "/month" : "/project"}
            </p>
            {savings > 0 && (
              <p className="text-xs font-semibold text-green-600 mt-0.5">
                Save ${savings.toLocaleString()}
              </p>
            )}
          </div>
        </div>

        {/* Included services */}
        <div className="rounded-xl bg-muted/50 p-2.5 space-y-1.5">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
            Includes {pkg.services.length} service{pkg.services.length !== 1 ? "s" : ""}
          </p>
          {pkg.services.map(s => (
            <div key={s.id} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <CheckCircle2 className="w-3 h-3 text-green-500 shrink-0" />
                <span className="text-xs truncate">{s.name}</span>
                {(s.qty ?? 1) > 1 && (
                  <Badge variant="outline" className="text-xs px-1 py-0 h-4">×{s.qty}</Badge>
                )}
              </div>
              <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                ${((s.pricing.amount ?? 0) * (s.qty ?? 1)).toLocaleString()}
              </span>
            </div>
          ))}
        </div>

        {pkg.discount > 0 && (
          <div className="flex items-center gap-1.5 text-xs font-medium text-green-700 bg-green-50 rounded-lg px-2.5 py-1.5">
            <TrendingUp className="w-3.5 h-3.5" />
            {pkg.discount}% bundle discount applied
          </div>
        )}

        {pkg.duration === "monthly" && (pkg.monthly_credits ?? 0) > 0 && (
          <div className="flex items-center gap-1.5 text-xs font-medium rounded-lg px-2.5 py-1.5 bg-blue-50 text-blue-700">
            <Coins className="w-3.5 h-3.5 shrink-0" />
            <span className="font-semibold">{pkg.monthly_credits} credits/month</span>
            {(pkg.topup_rate ?? 0) > 0 && (
              <span className="text-blue-400">· RM {pkg.topup_rate}/extra</span>
            )}
            <span className="ml-auto">
              {pkg.credit_rollover
                ? <span className="text-emerald-600 font-semibold">Rollover ✓</span>
                : <span className="text-amber-600">Expires monthly</span>}
            </span>
          </div>
        )}

        {/* Action bar */}
        <div className="flex items-center justify-between pt-1 border-t">
          <button
            onClick={onToggle}
            className="flex items-center gap-1.5 text-xs font-medium transition-colors"
          >
            {pkg.active ? (
              <>
                <ToggleRight className="w-4 h-4 text-green-500" />
                <span className="text-green-600">Active</span>
              </>
            ) : (
              <>
                <ToggleLeft className="w-4 h-4 text-muted-foreground" />
                <span className="text-muted-foreground">Inactive</span>
              </>
            )}
          </button>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={onEdit}
              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onDelete}
              className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ServiceCatalogPage() {
  const [services, setServices]     = useState<Service[]>([])
  const [packages, setPackages]     = useState<ServicePackage[]>([])
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [loading, setLoading]       = useState(true)
  const [svcSearch, setSvcSearch]   = useState("")
  const [pkgSearch, setPkgSearch]   = useState("")
  const [filterCat, setFilterCat]   = useState("")

  // Service modal state
  const [svcFormOpen, setSvcFormOpen]               = useState(false)
  const [editingSvc, setEditingSvc]                 = useState<Service | null>(null)
  const [deleteSvc, setDeleteSvc]                   = useState<Service | null>(null)
  const [deleteSvcOpen, setDeleteSvcOpen]           = useState(false)
  const [deleteSvcLoading, setDeleteSvcLoading]     = useState(false)
  const [deleteSvcError, setDeleteSvcError]         = useState("")

  // Package modal state
  const [pkgFormOpen, setPkgFormOpen]               = useState(false)
  const [editingPkg, setEditingPkg]                 = useState<ServicePackage | null>(null)
  const [deletePkg, setDeletePkg]                   = useState<ServicePackage | null>(null)
  const [deletePkgOpen, setDeletePkgOpen]           = useState(false)
  const [deletePkgLoading, setDeletePkgLoading]     = useState(false)
  const [deletePkgError, setDeletePkgError]         = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [svcRes, pkgRes, catRes] = await Promise.all([
        servicesApi.getAll(),
        servicePackagesApi.getAll(),
        serviceCategoriesApi.getList(),
      ])
      setServices(svcRes.data ?? [])
      setPackages(pkgRes.data ?? [])
      setCategories(catRes.data ?? [])
    } catch { /* ignore */ }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])
  useAutoRefresh(load, 30_000)

  const toggleSvc = async (s: Service) => {
    await servicesApi.update(s.id, { is_active: !s.active })
    load()
  }

  const togglePkg = async (p: ServicePackage) => {
    await servicePackagesApi.update(p.id, { is_active: !p.active })
    load()
  }

  const handleDeleteSvc = async () => {
    if (!deleteSvc) return
    setDeleteSvcLoading(true); setDeleteSvcError("")
    try {
      await servicesApi.delete(deleteSvc.id)
      setDeleteSvcOpen(false); setDeleteSvc(null); load()
    } catch (e: unknown) {
      setDeleteSvcError((e as { message?: string })?.message ?? "Cannot delete")
    } finally { setDeleteSvcLoading(false) }
  }

  const handleDeletePkg = async () => {
    if (!deletePkg) return
    setDeletePkgLoading(true); setDeletePkgError("")
    try {
      await servicePackagesApi.delete(deletePkg.id)
      setDeletePkgOpen(false); setDeletePkg(null); load()
    } catch (e: unknown) {
      setDeletePkgError((e as { message?: string })?.message ?? "Cannot delete")
    } finally { setDeletePkgLoading(false) }
  }

  const getCatColour = (name: string) =>
    categories.find(c => c.name === name)?.colour ?? "#6366f1"

  // collapsed category groups in the tree
  const [collapsedCats, setCollapsedCats] = useState<Set<string>>(new Set())
  const toggleCat = (cat: string) =>
    setCollapsedCats(prev => {
      const next = new Set(prev)
      next.has(cat) ? next.delete(cat) : next.add(cat)
      return next
    })

  const filteredSvcs = services.filter(s =>
    (!svcSearch || s.name.toLowerCase().includes(svcSearch.toLowerCase()) ||
      (s.description ?? "").toLowerCase().includes(svcSearch.toLowerCase())) &&
    (!filterCat || s.category === filterCat)
  )

  const filteredPkgs = packages.filter(p =>
    !pkgSearch || p.name.toLowerCase().includes(pkgSearch.toLowerCase())
  )

  // Stats
  const activeSvcs  = services.filter(s => s.active).length
  const activePkgs  = packages.filter(p => p.active).length
  const totalRevenue = services.reduce((sum, s) => sum + (s.pricing.amount ?? 0), 0)

  return (
    <div className="space-y-3">

      {/* ── Hero Stats ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <StatCard
          icon={Layers}
          label="Total Services"
          value={services.length}
          sub={`${activeSvcs} active`}
          accent="bg-indigo-600"
        />
        <StatCard
          icon={Package2}
          label="Packages"
          value={packages.length}
          sub={`${activePkgs} active`}
          accent="bg-violet-600"
        />
        <StatCard
          icon={Tag}
          label="Categories"
          value={categories.length}
          sub="service groups"
          accent="bg-sky-600"
        />
        <StatCard
          icon={DollarSign}
          label="Catalog Value"
          value={`$${totalRevenue.toLocaleString()}`}
          sub="combined service rates"
          accent="bg-emerald-600"
        />
      </div>

      {/* ── Action Bar ── */}
      <div className="flex items-center justify-between pb-1 border-b border-border/40 gap-2 flex-wrap">
        <div>
          <h2 className="text-xs font-bold text-foreground">Service Catalog &amp; Bundles</h2>
          <p className="text-[10px] text-muted-foreground">Manage billable service packages and deliverable configurations</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <CatalogExportButton services={services as any} packages={packages as any} variant="outline" size="sm" className="h-7 px-2 text-xs" />
          <Button variant="outline" size="sm" onClick={() => { setEditingPkg(null); setPkgFormOpen(true) }} className="h-7 px-2 text-xs gap-1">
            <Package2 className="w-3.5 h-3.5" /> New Package
          </Button>
          <Button size="sm" onClick={() => { setEditingSvc(null); setSvcFormOpen(true) }} className="h-7 px-2 text-xs gap-1">
            <Plus className="w-3.5 h-3.5" /> New Service
          </Button>
        </div>
      </div>

      {/* ── Split Panel ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5 items-start">

        {/* LEFT — Service Packages */}
        <div className="space-y-4">
          {/* Panel header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package2 className="w-4 h-4 text-violet-500" />
              <h2 className="font-semibold text-sm">Service Packages</h2>
              <Badge variant="secondary" className="text-xs">{filteredPkgs.length}</Badge>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              value={pkgSearch}
              onChange={e => setPkgSearch(e.target.value)}
              placeholder="Search packages…"
              className="w-full border rounded-lg pl-8 pr-3 py-1.5 text-sm bg-background"
            />
          </div>

          {loading ? null : filteredPkgs.length === 0 ? (
            <div className="py-16 rounded-2xl border border-dashed text-center">
              <Package2 className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground mb-3">
                No packages yet. Bundle services into a package.
              </p>
              <Button size="sm" onClick={() => { setEditingPkg(null); setPkgFormOpen(true) }}>
                <Plus className="w-3.5 h-3.5 mr-1.5" /> Create Package
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPkgs.map(pkg => (
                <PackageCard
                  key={pkg.id}
                  pkg={pkg}
                  onEdit={() => { setEditingPkg(pkg); setPkgFormOpen(true) }}
                  onDelete={() => { setDeletePkg(pkg); setDeletePkgOpen(true) }}
                  onToggle={() => togglePkg(pkg)}
                />
              ))}
            </div>
          )}
        </div>

        {/* RIGHT — Individual Services (grouped by category) */}
        <div className="space-y-4">
          {/* Panel header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-500" />
              <h2 className="font-semibold text-sm">Individual Services</h2>
              <Badge variant="secondary" className="text-xs">{filteredSvcs.length}</Badge>
            </div>
          </div>

          {/* Search only — filter-by-cat done via tree */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              value={svcSearch}
              onChange={e => setSvcSearch(e.target.value)}
              placeholder="Search services…"
              className="w-full border rounded-lg pl-8 pr-3 py-1.5 text-sm bg-background"
            />
          </div>

          {loading ? (
            <div className="py-16 text-center text-sm text-muted-foreground">Loading…</div>
          ) : filteredSvcs.length === 0 ? (
            <div className="py-16 rounded-2xl border border-dashed text-center">
              <Layers className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground mb-3">No services found.</p>
              <Button size="sm" onClick={() => { setEditingSvc(null); setSvcFormOpen(true) }}>
                <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Service
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {/* Group filteredSvcs by category */}
              {Array.from(
                filteredSvcs.reduce((map, s) => {
                  if (!map.has(s.category)) map.set(s.category, [])
                  map.get(s.category)!.push(s)
                  return map
                }, new Map<string, Service[]>())
              ).map(([catName, svcs]) => {
                const colour = getCatColour(catName)
                const isOpen = !collapsedCats.has(catName)
                return (
                  <div key={catName} className="rounded-xl border overflow-hidden">
                    {/* Category header */}
                    <button
                      onClick={() => toggleCat(catName)}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 hover:bg-muted/50 transition-colors"
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ background: colour }}
                      />
                      <span className="font-semibold text-sm flex-1 text-left">{catName}</span>
                      <span
                        className="text-xs font-medium px-2 py-0.5 rounded-full"
                        style={{ background: `${colour}22`, color: colour }}
                      >
                        {svcs.length}
                      </span>
                      {isOpen
                        ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                        : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />}
                    </button>

                    {/* Service rows */}
                    {isOpen && (
                      <div className="border-t divide-y">
                        {svcs.map(s => (
                          <ServiceRow
                            key={s.id}
                            service={s}
                            catColour={colour}
                            onEdit={() => { setEditingSvc(s); setSvcFormOpen(true) }}
                            onDelete={() => { setDeleteSvc(s); setDeleteSvcOpen(true) }}
                            onToggle={() => toggleSvc(s)}
                          />
                        ))}
                        {/* Add service to this category quick-action */}
                        <button
                          onClick={() => {
                            setEditingSvc(null)
                            setSvcFormOpen(true)
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
                        >
                          <Plus className="w-3 h-3" /> Add to {catName}
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Service CRUD Modals ─────────────────────────────────────────────── */}
      <ServiceFormModal
        open={svcFormOpen}
        service={editingSvc}
        onClose={() => { setSvcFormOpen(false); setEditingSvc(null) }}
        onSuccess={() => { setSvcFormOpen(false); setEditingSvc(null); load() }}
      />
      <Dialog
        open={deleteSvcOpen}
        onOpenChange={v => { if (!v) { setDeleteSvcOpen(false); setDeleteSvc(null) } }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete Service</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground mt-1">
            Delete <strong>{deleteSvc?.name}</strong>? This cannot be undone.
          </p>
          {deleteSvcError && <p className="text-sm text-destructive mt-1">{deleteSvcError}</p>}
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => { setDeleteSvcOpen(false); setDeleteSvc(null) }} disabled={deleteSvcLoading}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteSvc} disabled={deleteSvcLoading}>
              {deleteSvcLoading ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Package CRUD Modals ─────────────────────────────────────────────── */}
      <ServicePackageFormModal
        open={pkgFormOpen}
        packageData={editingPkg}
        services={services.map(s => ({
          id: s.id, name: s.name, category: s.category, pricing: s.pricing,
        }))}
        onClose={() => { setPkgFormOpen(false); setEditingPkg(null) }}
        onSuccess={() => { setPkgFormOpen(false); setEditingPkg(null); load() }}
      />
      <Dialog
        open={deletePkgOpen}
        onOpenChange={v => { if (!v) { setDeletePkgOpen(false); setDeletePkg(null) } }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete Package</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground mt-1">
            Delete <strong>{deletePkg?.name}</strong>? This cannot be undone.
          </p>
          {deletePkgError && <p className="text-sm text-destructive mt-1">{deletePkgError}</p>}
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => { setDeletePkgOpen(false); setDeletePkg(null) }} disabled={deletePkgLoading}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeletePkg} disabled={deletePkgLoading}>
              {deletePkgLoading ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
