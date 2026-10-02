"use client"

import { useEffect, useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Plus, Edit2, Trash2, Search, FileText, DollarSign,
  TrendingUp, CheckCircle2, AlertCircle, Clock, XCircle,
  Copy, Printer, Download, Eye, Sparkles, Building2,
  Calendar, Layers, Coins, ShieldCheck, ChevronRight, FileCheck, RefreshCw, Send
} from "lucide-react"
import { crmClientsApi, CrmClient } from "@/lib/crm-api"
import { servicesApi, servicePackagesApi } from "@/lib/admin-api"
import {
  quotationsApi, Quotation, QuotationItem, QuotationStatus,
  QuotationAnalytics, CreateQuotationDTO
} from "@/lib/quotation-api"

// ─── Stat Card Component ───────────────────────────────────────────────────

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
    <div className="rounded-lg border bg-card/80 px-3 py-2 flex items-center gap-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${accent}`}>
        <Icon className="w-3.5 h-3.5 text-white" />
      </div>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wider leading-none">{label}</p>
        <p className="text-sm font-bold text-foreground leading-none mt-1">{value}</p>
        {sub && <p className="text-[10px] text-muted-foreground mt-0.5 truncate">{sub}</p>}
      </div>
    </div>
  )
}

// ─── Status Badge Component ────────────────────────────────────────────────

function StatusBadge({ status }: { status: QuotationStatus }) {
  const styles: Record<QuotationStatus, { label: string; bg: string; text: string; icon: React.ElementType }> = {
    draft: { label: "Draft", bg: "bg-slate-100 dark:bg-slate-800", text: "text-slate-700 dark:text-slate-300", icon: Clock },
    sent: { label: "Sent", bg: "bg-blue-50 dark:bg-blue-950/50", text: "text-blue-600 dark:text-blue-400", icon: Send },
    accepted: { label: "Accepted", bg: "bg-emerald-50 dark:bg-emerald-950/50", text: "text-emerald-600 dark:text-emerald-400", icon: CheckCircle2 },
    rejected: { label: "Rejected", bg: "bg-rose-50 dark:bg-rose-950/50", text: "text-rose-600 dark:text-rose-400", icon: XCircle },
    expired: { label: "Expired", bg: "bg-amber-50 dark:bg-amber-950/50", text: "text-amber-600 dark:text-amber-400", icon: AlertCircle },
  }

  const current = styles[status] || styles.draft
  const Icon = current.icon

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${current.bg} ${current.text}`}>
      <Icon className="w-3.5 h-3.5" />
      {current.label}
    </span>
  )
}

// ─── Main Quotations Page Component ────────────────────────────────────────

export default function ServicesQuotationsPage() {
  const [quotations, setQuotations] = useState<Quotation[]>([])
  const [analytics, setAnalytics] = useState<QuotationAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")

  // Modals state
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [selectedQuotation, setSelectedQuotation] = useState<Quotation | null>(null)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false)
  const [previewQuotation, setPreviewQuotation] = useState<Quotation | null>(null)

  // CRM Clients and Catalog Packages lookup data
  const [crmClients, setCrmClients] = useState<CrmClient[]>([])
  const [servicePackages, setServicePackages] = useState<any[]>([])
  const [catalogServices, setCatalogServices] = useState<any[]>([])

  // Load Data
  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [quotesData, analyticsData, clientsData, packagesData, servicesData] = await Promise.all([
        quotationsApi.getAll({ search, status: statusFilter }),
        quotationsApi.getAnalytics(),
        crmClientsApi.getAll().catch(() => []),
        servicePackagesApi.getAll().catch(() => []),
        servicesApi.getAll().catch(() => []),
      ])

      setQuotations(quotesData)
      setAnalytics(analyticsData)
      
      const cList = Array.isArray(clientsData) ? clientsData : ((clientsData as any)?.data ?? (clientsData as any)?.clients ?? [])
      setCrmClients(cList)
      
      const pList = Array.isArray(packagesData) ? packagesData : ((packagesData as any)?.data ?? (packagesData as any)?.packages ?? [])
      setServicePackages(pList)
      
      const sList = Array.isArray(servicesData) ? servicesData : ((servicesData as any)?.data ?? (servicesData as any)?.services ?? [])
      setCatalogServices(sList)
    } catch (e) {
      console.error("Failed to load quotations data", e)
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Actions
  const handleCreateNew = () => {
    setSelectedQuotation(null)
    setIsFormOpen(true)
  }

  const handleEdit = (q: Quotation) => {
    setSelectedQuotation(q)
    setIsFormOpen(true)
  }

  const handlePreview = (q: Quotation) => {
    setPreviewQuotation(q)
    setIsPreviewOpen(true)
  }

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this quotation?")) return
    await quotationsApi.delete(id)
    fetchData()
  }

  const handleStatusChange = async (q: Quotation, newStatus: QuotationStatus) => {
    await quotationsApi.update(q.id, { status: newStatus })
    fetchData()
  }

  const handleDuplicate = async (q: Quotation) => {
    const dto: CreateQuotationDTO = {
      crm_client_id: q.crm_client_id,
      client_name: `${q.client_name} (Copy)`,
      client_company: q.client_company,
      client_email: q.client_email,
      client_phone: q.client_phone,
      client_address: q.client_address,
      service_package_id: q.service_package_id,
      package_name: q.package_name,
      status: "draft",
      subtotal: q.subtotal,
      discount_amount: q.discount_amount,
      tax_percent: q.tax_percent,
      tax_amount: q.tax_amount,
      total_amount: q.total_amount,
      currency: q.currency,
      total_monthly_credits: q.total_monthly_credits,
      total_savings: q.total_savings,
      valid_until: q.valid_until,
      payment_terms: q.payment_terms,
      notes: q.notes,
      terms: q.terms,
      items: q.items,
    }

    await quotationsApi.create(dto)
    fetchData()
  }

  return (
    <div className="space-y-3">
      {/* ── Page Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-border/40">
        <div>
          <h2 className="text-sm md:text-base font-bold text-foreground leading-tight">Quotation Management &amp; Analytics</h2>
          <p className="text-[11px] text-muted-foreground">
            Create professional agency proposals, calculate package discounts, and track deal closures
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={fetchData} className="h-7 px-2.5 text-xs gap-1.5">
            <RefreshCw className="w-3 h-3" />
            Refresh
          </Button>
          <Button size="sm" onClick={handleCreateNew} className="h-7 px-2.5 text-xs gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm">
            <Plus className="w-3.5 h-3.5" />
            Create Quotation
          </Button>
        </div>
      </div>

      {/* ── KPI Analytics Hero Grid ── */}
      {analytics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <StatCard
            icon={DollarSign}
            label="Total Quoted Value"
            value={`$${analytics.total_value.toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
            sub={`${analytics.total_quotes} Total Quotations`}
            accent="bg-blue-600"
          />
          <StatCard
            icon={TrendingUp}
            label="Conversion / Acceptance"
            value={`${analytics.conversion_rate}%`}
            sub={`$${analytics.accepted_value.toLocaleString()} (${analytics.accepted_count} Won)`}
            accent="bg-emerald-600"
          />
          <StatCard
            icon={FileCheck}
            label="Average Quote Size"
            value={`$${analytics.avg_quote_value.toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
            sub="Per proposal"
            accent="bg-purple-600"
          />
          <StatCard
            icon={Clock}
            label="Active Pipeline"
            value={`${analytics.status_breakdown.sent + analytics.status_breakdown.draft} Quotes`}
            sub={`${analytics.status_breakdown.sent} Sent · ${analytics.status_breakdown.draft} Drafts`}
            accent="bg-amber-500"
          />
        </div>
      )}

      {/* ── Popular Packages & Funnel Insight ── */}
      {analytics && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
          {/* Most Quoted Packages */}
          <div className="lg:col-span-2 rounded-xl border bg-card p-3 shadow-none">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-primary" />
                Popular Service Packages Leaderboard
              </h3>
              <Badge variant="outline" className="text-[10px] h-4.5 px-1 font-normal">Analytics</Badge>
            </div>
            <div className="space-y-2">
              {analytics.popular_packages.length === 0 ? (
                <p className="text-[11px] text-muted-foreground py-2">No package data available yet.</p>
              ) : (
                analytics.popular_packages.map((pkg, idx) => {
                  const pct = Math.min(100, Math.round((pkg.count / analytics.total_quotes) * 100))
                  return (
                    <div key={idx} className="space-y-0.5">
                      <div className="flex justify-between text-xs font-medium">
                        <span className="truncate">{pkg.package_name}</span>
                        <span className="text-[11px] text-muted-foreground">{pkg.count} quotes (${pkg.total_val.toLocaleString()})</span>
                      </div>
                      <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* Quotation Status Pipeline */}
          <div className="rounded-xl border bg-card p-3 shadow-none">
            <h3 className="text-xs font-semibold mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-purple-500" />
              Status Pipeline
            </h3>
            <div className="space-y-1.5">
              {[
                { label: "Drafts", count: analytics.status_breakdown.draft, color: "bg-slate-500" },
                { label: "Sent to Client", count: analytics.status_breakdown.sent, color: "bg-blue-500" },
                { label: "Accepted Deals", count: analytics.status_breakdown.accepted, color: "bg-emerald-500" },
                { label: "Rejected", count: analytics.status_breakdown.rejected, color: "bg-rose-500" },
                { label: "Expired", count: analytics.status_breakdown.expired, color: "bg-amber-500" },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between text-xs py-0.5 border-b border-muted/30 last:border-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${item.color}`} />
                    <span className="text-muted-foreground text-[11px]">{item.label}</span>
                  </div>
                  <span className="font-semibold text-xs">{item.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Search & Filter Controls ── */}
      <div className="flex items-center justify-between gap-2 bg-card p-2 rounded-lg border shadow-none">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by quote number, client, company..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-8 text-xs"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 px-2.5 text-xs rounded-md border bg-background text-foreground border-input focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="sent">Sent</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
            <option value="expired">Expired</option>
          </select>
        </div>
      </div>

      {/* ── Quotations Table ── */}
      <div className="rounded-xl border bg-card overflow-hidden shadow-none">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/40 border-b text-muted-foreground font-semibold">
              <tr>
                <th className="px-3 py-1.5">Quote #</th>
                <th className="px-3 py-1.5">Client &amp; Company</th>
                <th className="px-3 py-1.5">Service Package / Scope</th>
                <th className="px-3 py-1.5">Total Amount</th>
                <th className="px-3 py-1.5">Monthly Credits</th>
                <th className="px-3 py-1.5">Valid Until</th>
                <th className="px-3 py-1.5">Status</th>
                <th className="px-3 py-1.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-3 py-6 text-center text-xs text-muted-foreground">
                    Loading BG Agency quotations...
                  </td>
                </tr>
              ) : quotations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-6 text-center text-xs text-muted-foreground">
                    No quotations found. Click <b>"Create Quotation"</b> to issue your first proposal.
                  </td>
                </tr>
              ) : (
                quotations.map((q) => (
                  <tr key={q.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-1.5 font-mono font-semibold text-primary">
                      {q.quote_number}
                    </td>
                    <td className="px-3 py-1.5 leading-tight">
                      <div className="font-semibold text-foreground text-xs">{q.client_name}</div>
                      <div className="text-[10px] text-muted-foreground">{q.client_company || "Individual Client"}</div>
                    </td>
                    <td className="px-3 py-1.5 max-w-[200px] truncate leading-tight">
                      <span className="font-medium text-foreground text-xs">{q.package_name || "Custom Scope"}</span>
                      {q.items && q.items.length > 0 && (
                        <span className="text-[10px] text-muted-foreground block truncate">
                          {q.items.length} line items included
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-1.5 font-bold text-foreground">
                      ${q.total_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      {q.total_savings > 0 && (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block font-normal leading-none mt-0.5">
                          Save ${q.total_savings.toFixed(2)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-1.5">
                      {q.total_monthly_credits > 0 ? (
                        <Badge variant="outline" className="text-[10px] h-4.5 px-1 gap-1 font-normal bg-purple-500/10 text-purple-600 dark:text-purple-300 border-purple-200">
                          <Coins className="w-3 h-3" />
                          {q.total_monthly_credits} /mo
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="px-3 py-1.5 text-muted-foreground whitespace-nowrap">
                      {q.valid_until ? new Date(q.valid_until).toLocaleDateString() : "N/A"}
                    </td>
                    <td className="px-3 py-1.5">
                      <StatusBadge status={q.status} />
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      <div className="flex items-center justify-end gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                          onClick={() => handlePreview(q)}
                          title="Preview PDF"
                        >
                          <Eye className="w-3 h-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-foreground hover:bg-muted"
                          onClick={() => handleEdit(q)}
                          title="Edit"
                        >
                          <Edit2 className="w-3 h-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-foreground hover:bg-muted"
                          onClick={() => handleDuplicate(q)}
                          title="Duplicate as New Draft"
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                        <select
                          value={q.status}
                          onChange={(e) => handleStatusChange(q, e.target.value as QuotationStatus)}
                          className="h-6 text-[10.5px] px-1 bg-background border rounded text-muted-foreground focus:outline-none"
                          title="Quick Status Update"
                        >
                          <option value="draft">Draft</option>
                          <option value="sent">Sent</option>
                          <option value="accepted">Accepted</option>
                          <option value="rejected">Rejected</option>
                          <option value="expired">Expired</option>
                        </select>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                          onClick={() => handleDelete(q.id)}
                          title="Delete Quotation"
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Quotation Form Modal ── */}
      <QuotationFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        quotation={selectedQuotation}
        crmClients={crmClients}
        servicePackages={servicePackages}
        catalogServices={catalogServices}
        onSave={() => {
          setIsFormOpen(false)
          fetchData()
        }}
      />

      {/* ── Quotation Preview PDF Modal ── */}
      {previewQuotation && (
        <QuotationPreviewModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          quotation={previewQuotation}
        />
      )}
    </div>
  )
}

// ─── Quotation Form Modal Component ────────────────────────────────────────

function QuotationFormModal({
  isOpen, onClose, quotation, crmClients, servicePackages, catalogServices, onSave,
}: {
  isOpen: boolean
  onClose: () => void
  quotation: Quotation | null
  crmClients: CrmClient[]
  servicePackages: any[]
  catalogServices: any[]
  onSave: () => void
}) {
  const [selectedClientId, setSelectedClientId] = useState<string>("custom")
  const [clientName, setClientName] = useState("")
  const [clientCompany, setClientCompany] = useState("")
  const [clientEmail, setClientEmail] = useState("")
  const [clientPhone, setClientPhone] = useState("")
  const [clientAddress, setClientAddress] = useState("")

  const [selectedPackageId, setSelectedPackageId] = useState<string>("custom")
  const [packageName, setPackageName] = useState("")

  const [status, setStatus] = useState<QuotationStatus>("draft")
  const [validUntil, setValidUntil] = useState("")
  const [paymentTerms, setPaymentTerms] = useState("Monthly upfront billing")
  const [notes, setNotes] = useState("")
  const [terms, setTerms] = useState("Standard BG Digital Marketing Agency terms apply. Valid for 30 days.")

  const [taxPercent, setTaxPercent] = useState<number>(0)
  const [customDiscount, setCustomDiscount] = useState<number>(0)
  const [items, setItems] = useState<QuotationItem[]>([])

  // Populate data when modal opens
  useEffect(() => {
    if (quotation) {
      setSelectedClientId(quotation.crm_client_id ? String(quotation.crm_client_id) : "custom")
      setClientName(quotation.client_name || "")
      setClientCompany(quotation.client_company || "")
      setClientEmail(quotation.client_email || "")
      setClientPhone(quotation.client_phone || "")
      setClientAddress(quotation.client_address || "")
      setSelectedPackageId(quotation.service_package_id ? String(quotation.service_package_id) : "custom")
      setPackageName(quotation.package_name || "")
      setStatus(quotation.status || "draft")
      setValidUntil(quotation.valid_until ? quotation.valid_until.substring(0, 10) : "")
      setPaymentTerms(quotation.payment_terms || "Monthly upfront billing")
      setNotes(quotation.notes || "")
      setTerms(quotation.terms || "")
      setTaxPercent(quotation.tax_percent || 0)
      setCustomDiscount(quotation.discount_amount || 0)
      setItems(quotation.items || [])
    } else {
      setSelectedClientId("custom")
      setClientName("")
      setClientCompany("")
      setClientEmail("")
      setClientPhone("")
      setClientAddress("")
      setSelectedPackageId("custom")
      setPackageName("")
      setStatus("draft")
      setValidUntil(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10))
      setPaymentTerms("Monthly upfront billing")
      setNotes("Thank you for choosing BG Digital Marketing Agency!")
      setTerms("This quote is valid for 30 days from date of issuance. Payment is due upon invoice receipt.")
      setTaxPercent(0)
      setCustomDiscount(0)
      setItems([])
    }
  }, [quotation, isOpen])

  // Handle Client Selection
  const handleClientSelect = (clientId: string) => {
    setSelectedClientId(clientId)
    if (clientId === "custom") {
      setClientName("")
      setClientCompany("")
      setClientEmail("")
      setClientPhone("")
      setClientAddress("")
    } else {
      const client = crmClients.find(c => String(c.id) === clientId)
      if (client) {
        setClientName(client.contact_name || client.company_name)
        setClientCompany(client.company_name)
        setClientEmail(client.email || "")
        setClientPhone(client.phone || "")
        setClientAddress(client.country ? `Location: ${client.country}` : "")
      }
    }
  }

  // Handle Package Selection
  const handlePackageSelect = (packageId: string) => {
    setSelectedPackageId(packageId)
    if (packageId === "custom") {
      setPackageName("Custom Services Proposal")
    } else {
      const pkg = servicePackages.find(p => String(p.id) === packageId)
      if (pkg) {
        setPackageName(pkg.name)
        setCustomDiscount(pkg.discount || 0)

        // Load items from package services
        if (pkg.services && pkg.services.length > 0) {
          const pkgItems: QuotationItem[] = pkg.services.map((s: any) => ({
            title: s.name,
            description: `Category: ${s.category || 'Digital Marketing'}`,
            qty: s.qty || 1,
            unit_price: s.pricing?.amount || s.amount || 50,
            discount: 0,
            duration: s.pricing?.type || pkg.duration || 'monthly',
            total: (s.qty || 1) * (s.pricing?.amount || s.amount || 50),
            monthly_credits: pkg.monthly_credits ? Math.round(pkg.monthly_credits / pkg.services.length) : 0,
          }))
          setItems(pkgItems)
        }
      }
    }
  }

  // Item Management
  const addItem = () => {
    setItems([
      ...items,
      {
        title: "New Marketing Service Item",
        description: "Specify deliverable details",
        qty: 1,
        unit_price: 100,
        discount: 0,
        duration: "monthly",
        total: 100,
        monthly_credits: 50,
      },
    ])
  }

  const updateItem = (index: number, field: keyof QuotationItem, value: any) => {
    const updated = [...items]
    const current = { ...updated[index], [field]: value }

    // Recalculate item total
    const qty = Number(current.qty) || 0
    const price = Number(current.unit_price) || 0
    const disc = Number(current.discount) || 0
    current.total = Math.max(0, qty * price - disc)

    updated[index] = current
    setItems(updated)
  }

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
  }

  // Financial Calculations
  const subtotal = items.reduce((sum, item) => sum + (Number(item.total) || 0), 0)
  const discountAmount = Number(customDiscount) || 0
  const taxableAmount = Math.max(0, subtotal - discountAmount)
  const taxAmount = (taxableAmount * (Number(taxPercent) || 0)) / 100
  const grandTotal = taxableAmount + taxAmount
  const totalCredits = items.reduce((sum, item) => sum + (Number(item.monthly_credits) || 0), 0)

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!clientName.trim()) {
      alert("Please specify Client Name")
      return
    }
    if (items.length === 0) {
      alert("Please add at least one line item to the quotation")
      return
    }

    const payload: CreateQuotationDTO = {
      crm_client_id: selectedClientId !== "custom" ? Number(selectedClientId) : null,
      client_name: clientName,
      client_company: clientCompany,
      client_email: clientEmail,
      client_phone: clientPhone,
      client_address: clientAddress,
      service_package_id: selectedPackageId !== "custom" ? Number(selectedPackageId) : null,
      package_name: packageName || "Custom Package",
      status: status,
      subtotal: subtotal,
      discount_amount: discountAmount,
      tax_percent: taxPercent,
      tax_amount: taxAmount,
      total_amount: grandTotal,
      currency: "USD",
      total_monthly_credits: totalCredits,
      total_savings: discountAmount,
      valid_until: validUntil,
      payment_terms: paymentTerms,
      notes: notes,
      terms: terms,
      items: items,
    }

    if (quotation) {
      await quotationsApi.update(quotation.id, payload)
    } else {
      await quotationsApi.create(payload)
    }

    onSave()
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-6">
        <DialogHeader className="border-b pb-4">
          <DialogTitle className="text-lg font-bold flex items-center gap-2">
            <FileCheck className="w-5 h-5 text-primary" />
            {quotation ? `Edit Quotation ${quotation.quote_number}` : "Create New BG Agency Quotation"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 pt-4 text-xs">
          {/* ── Section 1: Client Selection & Meta ── */}
          <div className="bg-muted/30 p-4 rounded-xl border space-y-4">
            <h4 className="font-semibold text-sm flex items-center gap-2 text-foreground">
              <Building2 className="w-4 h-4 text-blue-500" />
              Client Information
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-xs">Choose CRM Client</Label>
                <select
                  value={selectedClientId}
                  onChange={(e) => handleClientSelect(e.target.value)}
                  className="w-full mt-1 h-9 px-3 rounded-md border bg-background text-foreground text-xs"
                >
                  <option value="custom">-- Custom / New Client --</option>
                  {crmClients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.company_name} ({c.contact_name || "Client"})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs">Client Name *</Label>
                <Input
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g. Alex Rivera"
                  className="mt-1 h-9 text-xs"
                  required
                />
              </div>

              <div>
                <Label className="text-xs">Company Name</Label>
                <Input
                  value={clientCompany}
                  onChange={(e) => setClientCompany(e.target.value)}
                  placeholder="e.g. Vanguard Retail Co."
                  className="mt-1 h-9 text-xs"
                />
              </div>

              <div>
                <Label className="text-xs">Email Address</Label>
                <Input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="e.g. client@vanguardretail.com"
                  className="mt-1 h-9 text-xs"
                />
              </div>

              <div>
                <Label className="text-xs">Phone Number</Label>
                <Input
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="e.g. +855 12 345 678"
                  className="mt-1 h-9 text-xs"
                />
              </div>

              <div>
                <Label className="text-xs">Client Address / Location</Label>
                <Input
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                  placeholder="Phnom Penh, Cambodia"
                  className="mt-1 h-9 text-xs"
                />
              </div>
            </div>
          </div>

          {/* ── Section 2: Package Selection & Line Items ── */}
          <div className="bg-muted/30 p-4 rounded-xl border space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-sm flex items-center gap-2 text-foreground">
                <Layers className="w-4 h-4 text-purple-500" />
                Service Package & Scope Items
              </h4>
              <Button type="button" size="sm" variant="outline" onClick={addItem} className="gap-1 text-xs">
                <Plus className="w-3 h-3" /> Add Item
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-xs">Select Service Package Preset</Label>
                <select
                  value={selectedPackageId}
                  onChange={(e) => handlePackageSelect(e.target.value)}
                  className="w-full mt-1 h-9 px-3 rounded-md border bg-background text-foreground text-xs"
                >
                  <option value="custom">-- Custom Services Selection --</option>
                  {servicePackages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (${p.price} / {p.duration === 'monthly' ? 'mo' : 'proj'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs">Quotation Scope Title</Label>
                <Input
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  placeholder="e.g. Starter Package Digital Marketing"
                  className="mt-1 h-9 text-xs"
                />
              </div>
            </div>

            {/* Line Items Table */}
            <div className="space-y-3 pt-2">
              {items.map((item, idx) => (
                <div key={idx} className="p-3 bg-card border rounded-lg space-y-2 relative group">
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="absolute top-2 right-2 text-rose-500 hover:text-rose-600 p-1"
                    title="Remove Item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pr-6">
                    <div>
                      <Label className="text-[10px]">Service Title</Label>
                      <Input
                        value={item.title}
                        onChange={(e) => updateItem(idx, "title", e.target.value)}
                        className="h-8 text-xs mt-0.5"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px]">Description / Note</Label>
                      <Input
                        value={item.description || ""}
                        onChange={(e) => updateItem(idx, "description", e.target.value)}
                        className="h-8 text-xs mt-0.5"
                      />
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      <div>
                        <Label className="text-[10px]">Qty</Label>
                        <Input
                          type="number"
                          min="1"
                          value={item.qty}
                          onChange={(e) => updateItem(idx, "qty", e.target.value)}
                          className="h-8 text-xs mt-0.5 px-1.5"
                        />
                      </div>
                      <div>
                        <Label className="text-[10px]">Price ($)</Label>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unit_price}
                          onChange={(e) => updateItem(idx, "unit_price", e.target.value)}
                          className="h-8 text-xs mt-0.5 px-1.5"
                        />
                      </div>
                      <div>
                        <Label className="text-[10px]">Credits</Label>
                        <Input
                          type="number"
                          min="0"
                          value={item.monthly_credits || 0}
                          onChange={(e) => updateItem(idx, "monthly_credits", e.target.value)}
                          className="h-8 text-xs mt-0.5 px-1.5"
                        />
                      </div>
                      <div>
                        <Label className="text-[10px]">Total ($)</Label>
                        <div className="h-8 leading-8 font-bold text-xs px-1 text-foreground">
                          ${item.total.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Section 3: Totals, Discounts & Terms ── */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-muted/30 p-4 rounded-xl border space-y-3">
              <h4 className="font-semibold text-sm flex items-center gap-2 text-foreground">
                <Calendar className="w-4 h-4 text-emerald-500" />
                Validity & Proposal Meta
              </h4>

              <div>
                <Label className="text-xs">Quotation Status</Label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as QuotationStatus)}
                  className="w-full mt-1 h-9 px-3 rounded-md border bg-background text-foreground text-xs"
                >
                  <option value="draft">Draft</option>
                  <option value="sent">Sent</option>
                  <option value="accepted">Accepted</option>
                  <option value="rejected">Rejected</option>
                  <option value="expired">Expired</option>
                </select>
              </div>

              <div>
                <Label className="text-xs">Valid Until Date</Label>
                <Input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="mt-1 h-9 text-xs"
                />
              </div>

              <div>
                <Label className="text-xs">Payment Terms</Label>
                <Input
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  placeholder="Monthly upfront billing"
                  className="mt-1 h-9 text-xs"
                />
              </div>
            </div>

            {/* Calculations Box */}
            <div className="bg-card p-4 rounded-xl border space-y-2 flex flex-col justify-between">
              <h4 className="font-semibold text-sm flex items-center gap-2 text-foreground">
                <DollarSign className="w-4 h-4 text-blue-500" />
                Financial Calculation Summary
              </h4>

              <div className="space-y-1.5 text-xs py-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal Amount:</span>
                  <span className="font-semibold">${subtotal.toFixed(2)}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Package Discount / Savings ($):</span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={customDiscount}
                    onChange={(e) => setCustomDiscount(Number(e.target.value))}
                    className="w-24 h-7 text-xs text-right"
                  />
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">VAT / Tax (%):</span>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={taxPercent}
                    onChange={(e) => setTaxPercent(Number(e.target.value))}
                    className="w-24 h-7 text-xs text-right"
                  />
                </div>

                <div className="flex justify-between text-purple-600 dark:text-purple-300 font-medium pt-1">
                  <span>Total Monthly Credits:</span>
                  <span>{totalCredits} credits / mo</span>
                </div>

                <div className="flex justify-between text-base font-bold text-foreground border-t pt-2 mt-2">
                  <span>Grand Total (USD):</span>
                  <span className="text-primary">${grandTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="border-t pt-4 gap-2">
            <Button type="button" variant="outline" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button type="submit" className="text-xs bg-primary text-primary-foreground">
              Save Quotation
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ─── Quotation Preview PDF Modal Component ─────────────────────────────────

function QuotationPreviewModal({
  isOpen, onClose, quotation,
}: {
  isOpen: boolean
  onClose: () => void
  quotation: Quotation
}) {
  const handlePrint = () => {
    window.print()
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto p-0 bg-slate-900 border-slate-800 text-slate-100">
        {/* Actions Bar */}
        <div className="p-4 bg-slate-800/80 backdrop-blur border-b border-slate-700 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-2">
            <Badge className="bg-purple-600 text-white font-mono text-xs">
              {quotation.quote_number}
            </Badge>
            <span className="text-xs text-slate-300 font-medium">BG Digital Marketing Agency Official Quote</span>
          </div>

          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" className="gap-1.5 text-xs border-slate-600 hover:bg-slate-700 text-slate-200" onClick={handlePrint}>
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </Button>
            <Button size="sm" variant="ghost" className="text-xs text-slate-400 hover:text-white" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>

        {/* ── Printable Paper Document Sheet ── */}
        <div className="p-8 bg-white text-slate-900 min-h-[700px] shadow-2xl space-y-6 font-sans">
          {/* Document Header */}
          <div className="flex justify-between items-start border-b pb-6">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-600 to-blue-600 flex items-center justify-center text-white font-black text-xl shadow">
                  BG
                </div>
                <div>
                  <h1 className="text-xl font-black tracking-tight text-slate-900 uppercase">
                    BG Digital Marketing Agency
                  </h1>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Innovative Digital Solutions & Creative Media Operations
                  </p>
                </div>
              </div>
              <div className="mt-3 text-[11px] text-slate-500 space-y-0.5">
                <p>Phnom Penh Tower, Monivong Blvd, Phnom Penh, Cambodia</p>
                <p>Email: contact@bgagency.com | Phone: +855 (0) 12 345 678</p>
                <p>Website: www.bgagency.com</p>
              </div>
            </div>

            <div className="text-right space-y-1">
              <h2 className="text-2xl font-black uppercase tracking-wider text-purple-700">QUOTATION</h2>
              <p className="text-xs font-mono font-bold text-slate-700">{quotation.quote_number}</p>
              <div className="mt-2 text-[11px] text-slate-600 space-y-0.5">
                <p><span className="font-semibold text-slate-800">Date:</span> {new Date(quotation.created_at).toLocaleDateString()}</p>
                <p><span className="font-semibold text-slate-800">Valid Until:</span> {quotation.valid_until ? new Date(quotation.valid_until).toLocaleDateString() : "30 days"}</p>
                <p><span className="font-semibold text-slate-800">Status:</span> <span className="uppercase font-bold text-purple-600">{quotation.status}</span></p>
              </div>
            </div>
          </div>

          {/* Client Bill To & Proposal Scope */}
          <div className="grid grid-cols-2 gap-6 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">PROPOSAL PREPARED FOR:</p>
              <p className="text-sm font-bold text-slate-900 mt-1">{quotation.client_name}</p>
              {quotation.client_company && <p className="font-semibold text-slate-700">{quotation.client_company}</p>}
              {quotation.client_email && <p className="text-slate-600">{quotation.client_email}</p>}
              {quotation.client_phone && <p className="text-slate-600">{quotation.client_phone}</p>}
              {quotation.client_address && <p className="text-slate-500 mt-0.5">{quotation.client_address}</p>}
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">PROJECT / SERVICE SCOPE:</p>
              <p className="text-sm font-bold text-purple-800 mt-1">{quotation.package_name || "Digital Marketing Services Scope"}</p>
              <p className="text-slate-600 mt-1"><span className="font-semibold">Payment Terms:</span> {quotation.payment_terms || "Monthly upfront billing"}</p>
              {quotation.total_monthly_credits > 0 && (
                <p className="text-purple-700 font-semibold mt-1">
                  Includes {quotation.total_monthly_credits} monthly agency execution credits
                </p>
              )}
            </div>
          </div>

          {/* Itemized Table */}
          <div className="border rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 border-b text-slate-700 font-bold uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Deliverable / Service Description</th>
                  <th className="px-4 py-3 text-center">Qty</th>
                  <th className="px-4 py-3 text-right">Unit Price</th>
                  <th className="px-4 py-3 text-right">Total Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800">
                {quotation.items && quotation.items.map((item, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-400 font-mono">{i + 1}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{item.title}</p>
                      {item.description && <p className="text-[11px] text-slate-500">{item.description}</p>}
                      {item.monthly_credits ? (
                        <span className="text-[10px] text-purple-600 font-semibold block mt-0.5">
                          {item.monthly_credits} credits/mo included
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-center font-medium">{item.qty}</td>
                    <td className="px-4 py-3 text-right font-mono">${item.unit_price.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold">${item.total.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Financial Summary Box */}
          <div className="flex justify-end">
            <div className="w-72 bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal Amount:</span>
                <span className="font-mono font-semibold">${quotation.subtotal.toFixed(2)}</span>
              </div>

              {quotation.total_savings > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>Bundled Savings:</span>
                  <span className="font-mono">-${quotation.total_savings.toFixed(2)}</span>
                </div>
              )}

              {quotation.tax_amount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>VAT / Tax ({quotation.tax_percent}%):</span>
                  <span className="font-mono">${quotation.tax_amount.toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between text-sm font-black text-slate-900 border-t pt-2 text-purple-800">
                <span>Total Amount:</span>
                <span className="font-mono">${quotation.total_amount.toFixed(2)} USD</span>
              </div>
            </div>
          </div>

          {/* Terms & Signatures */}
          <div className="border-t pt-6 grid grid-cols-2 gap-8 text-[11px] text-slate-500">
            <div>
              <p className="font-bold text-slate-800 uppercase tracking-wider mb-1">TERMS & CONDITIONS</p>
              <p>{quotation.terms || "Standard BG Digital Marketing Agency terms apply. Service delivery begins upon signed agreement and initial payment."}</p>
              {quotation.notes && (
                <p className="mt-2 text-slate-600 font-medium italic">Note: {quotation.notes}</p>
              )}
            </div>

            <div className="space-y-8 pt-4">
              <div className="flex justify-between">
                <div>
                  <div className="h-10 border-b border-slate-400 w-36"></div>
                  <p className="mt-1 font-semibold text-slate-700">BG Agency Authorized</p>
                </div>
                <div>
                  <div className="h-10 border-b border-slate-400 w-36"></div>
                  <p className="mt-1 font-semibold text-slate-700">Client Acceptance Signature</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
