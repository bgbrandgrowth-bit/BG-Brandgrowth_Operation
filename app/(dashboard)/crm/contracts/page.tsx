"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Plus, Search, Filter, FileText, Calendar, DollarSign, Download, Send, Loader2, RefreshCw, X, Receipt, Building2, AlertTriangle, ArrowUpRight,
} from "lucide-react"
import { formatCurrency, formatDate, cn } from "@/lib/utils"
import { crmContractsApi, crmServicesApi, crmPackagesApi, CrmContract, ContractStatus, ContractType, AdminService, AdminPackage } from "@/lib/crm-api"
import { apiClient } from "@/lib/api-client"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { appAlert, appConfirm } from "@/lib/app-dialog"

interface CrmClientOption { id: number; company_name: string; contact_name: string; email: string | null }

const CONTRACT_TYPES: ContractType[]    = ["project", "monthly", "retainer", "one-time"]
const CONTRACT_STATUSES: ContractStatus[] = ["draft", "pending", "active", "completed", "cancelled", "expired"]
const CURRENCIES = ["USD", "MYR", "GBP", "EUR", "SGD", "AUD"]
const EMPTY_FORM = {
  title: "", client_name: "", crm_client_id: "", service_id: "", package_id: "", source_type: "service" as "service" | "package",
  service: "", value: "", currency: "USD",
  contract_type: "project" as ContractType, status: "draft" as ContractStatus,
  start_date: "", end_date: "", signed: false, current_milestone: "", progress: "0", notes: "",
}

export default function ContractsPage() {
  const [contracts, setContracts]   = useState<CrmContract[]>([])
  const [services, setServices]     = useState<AdminService[]>([])
  const [packages, setPackages]     = useState<AdminPackage[]>([])
  const [clients, setClients]       = useState<CrmClientOption[]>([])
  const [stats, setStats]           = useState<any>({})
  const [loading, setLoading]       = useState(true)
  const [error, setError]           = useState<string | null>(null)
  const [search, setSearch]         = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [modalOpen, setModalOpen]   = useState(false)
  const [editContract, setEditContract] = useState<CrmContract | null>(null)
  const [saving, setSaving]         = useState(false)
  const [form, setForm]             = useState({ ...EMPTY_FORM })
  const [autoInvoiceMsg, setAutoInvoiceMsg] = useState<{ num: string; contractTitle: string; error: string | null } | null>(null)
  const [generatingInvoice, setGeneratingInvoice] = useState<number | null>(null)
  const [newContractAlert, setNewContractAlert] = useState<{ count: number; names: string[] } | null>(null)
  const prevContractIdsRef = useRef<Set<number>>(new Set())

  const handleGenerateInvoice = async (contract: CrmContract) => {
    setGeneratingInvoice(contract.id)
    try {
      const res = await crmContractsApi.generateInvoice(contract.id)
      setAutoInvoiceMsg({ num: res.invoice.invoice_number, contractTitle: contract.client_name, error: null })
      await load()
    } catch (e: any) {
      setAutoInvoiceMsg({ num: "", contractTitle: contract.client_name, error: e?.message ?? "Failed to generate invoice" })
    } finally {
      setGeneratingInvoice(null)
    }
  }

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError(null)
    try {
      const res = await crmContractsApi.getList({ search: search || undefined, status: filterStatus !== "all" ? filterStatus : undefined })
      const incoming: CrmContract[] = res.contracts ?? []
      setContracts(incoming)
      setStats(res.stats ?? {})

      // Detect new contracts since last poll
      if (prevContractIdsRef.current.size > 0) {
        const newOnes = incoming.filter(c => !prevContractIdsRef.current.has(c.id))
        if (newOnes.length > 0) {
          setNewContractAlert({ count: newOnes.length, names: newOnes.map(c => c.client_name) })
        }
      }
      prevContractIdsRef.current = new Set(incoming.map(c => c.id))
    } catch (e: any) { if (!silent) setError(e?.message ?? "Failed to load") }
    finally { if (!silent) setLoading(false) }
  }, [search, filterStatus])

  useEffect(() => { load() }, [load])

  // Auto-refresh every 30 s to pick up new purchases from client portal
  useEffect(() => {
    const id = setInterval(() => load(true), 30_000)
    return () => clearInterval(id)
  }, [load])
  useAutoRefresh(load)

  const loadDropdowns = () => {
    crmServicesApi.getAll().then(setServices).catch(() => {})
    crmPackagesApi.getAll().then(setPackages).catch(() => {})
    apiClient.request('/crm/clients').then((r: any) => setClients(r.data ?? [])).catch(() => {})
  }

  const openCreate = () => {
    loadDropdowns()
    setEditContract(null); setForm({ ...EMPTY_FORM }); setModalOpen(true)
  }
  const openEdit = (c: CrmContract) => {
    loadDropdowns()
    setEditContract(c)
    setForm({
      title: c.title, client_name: c.client_name,
      crm_client_id: c.crm_client_id ? String(c.crm_client_id) : "",
      service_id: c.service_id ? String(c.service_id) : "",
      package_id: c.package_id ? String(c.package_id) : "",
      source_type: c.package_id ? "package" : "service",
      service: c.service ?? "",
      value: String(c.value), currency: c.currency,
      contract_type: c.contract_type, status: c.status,
      start_date: c.start_date ?? "", end_date: c.end_date ?? "",
      signed: c.signed, current_milestone: c.current_milestone ?? "",
      progress: String(c.progress), notes: c.notes ?? "",
    })
    setModalOpen(true)
  }

  const isMonthly = form.contract_type === "monthly" || form.contract_type === "retainer"

  // Auto-suffix title with "Month YYYY" when start_date is set for monthly/retainer
  const applyMonthSuffix = (title: string, startDate: string, type: string) => {
    if ((type !== "monthly" && type !== "retainer") || !startDate) return title
    const base = title.replace(/\s*[-–]\s*[A-Za-z]+ \d{4}$/, "").trim()
    const d = new Date(startDate + "T00:00:00")
    const suffix = d.toLocaleString("en-US", { month: "long", year: "numeric" })
    return base ? `${base} - ${suffix}` : base
  }

  const handleSave = async () => {
    if (!form.title.trim()) { await appAlert("Contract title is required"); return }
    if (!form.client_name.trim()) { await appAlert("Please select a CRM client"); return }
    if (isMonthly && !form.start_date) { await appAlert("Start Date is required for monthly/retainer contracts"); return }
    if (isMonthly && !form.end_date) { await appAlert("End Date is required for monthly/retainer contracts"); return }
    setSaving(true)
    try {
      const { source_type, crm_client_id, ...rest } = form
      const payload = {
        ...rest,
        crm_client_id: crm_client_id ? Number(crm_client_id) : null,
        service_id: source_type === "service" && form.service_id ? Number(form.service_id) : undefined,
        package_id: source_type === "package" && form.package_id ? Number(form.package_id) : undefined,
        value: parseFloat(form.value) || 0,
        progress: parseInt(form.progress) || 0,
      }
      if (editContract) {
        await crmContractsApi.update(editContract.id, payload)
      } else {
        const created = await crmContractsApi.create(payload)
        if ((created as any).auto_invoice_error) {
          // Backend created the contract but invoice failed — warn the user
          setAutoInvoiceMsg({ num: "", contractTitle: form.title, error: (created as any).auto_invoice_error })
        } else {
          const firstInv = (created as any).invoices_summary?.[0]
          if (firstInv) {
            setAutoInvoiceMsg({ num: firstInv.invoice_number, contractTitle: form.title, error: null })
          }
        }
      }
      setModalOpen(false); await load()
    } catch (e: any) { await appAlert(e?.message ?? "Failed to save") }
    finally { setSaving(false) }
  }

  const handleDelete = async (c: CrmContract) => {
    if (!(await appConfirm(`Delete contract "${c.title}"?`))) return
    try { await crmContractsApi.delete(c.id); await load() } catch (e: any) { await appAlert(e?.message ?? "Failed to delete contract") }
  }

  const statusBadge = (status: ContractStatus) => {
    const map: Record<string, any> = {
      active: "success", pending: "warning", completed: "info", draft: "secondary", cancelled: "destructive", expired: "secondary",
    }
    return map[status] ?? "secondary"
  }

  const totalValue = contracts.reduce((acc, c) => acc + (Number(c.value) || 0), 0)
  const activeCount = contracts.filter(c => c.status === "active").length
  const pendingCount = contracts.filter(c => c.status === "pending" || c.status === "draft").length

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-[15px] font-bold tracking-tight text-foreground leading-none">
                Contracts & Retainer Agreements
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
                {contracts.length} Agreements
              </span>
            </div>
            <p className="text-[10.5px] text-muted-foreground mt-0.5 leading-tight">
              Manage client retainer agreements, service package credit allocations, and scope documents
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="ghost" size="sm" onClick={() => load()} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5 text-muted-foreground hover:text-foreground">
            <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button onClick={openCreate} size="sm" className="h-7 px-3 text-xs gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90">
            <Plus className="w-3.5 h-3.5" />
            <span>New Contract</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 flex items-center justify-between text-xs">
          <span className="text-destructive font-medium">{error}</span>
          <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => load()}>Retry</Button>
        </div>
      )}

      {/* ── Compact Stats Chips ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { label: "Total Contracts", value: String(contracts.length), sub: "All Agreements" },
          { label: "Active Retainers", value: String(activeCount), sub: "In Progress" },
          { label: "Total Value", value: formatCurrency(totalValue), sub: "Contract Volume" },
          { label: "Pending Review", value: String(pendingCount), sub: "Draft / Pending" },
        ].map(k => (
          <div key={k.label} className="flex items-center justify-between px-3 py-2 rounded-lg border bg-card border-border/60 shadow-2xs">
            <div className="flex flex-col leading-none">
              <span className="text-sm font-bold text-foreground tabular-nums">{k.value}</span>
              <span className="text-[9.5px] text-muted-foreground uppercase font-semibold mt-1">{k.label}</span>
            </div>
            <span className="text-[9.5px] text-muted-foreground/60 border-l pl-2 border-border/30">{k.sub}</span>
          </div>
        ))}
      </div>

      <div className="space-y-3">
          {error && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 flex items-center justify-between">
              <span className="text-sm text-destructive">{error}</span>
              <Button variant="ghost" size="sm" onClick={() => load()}>Retry</Button>
            </div>
          )}

          {newContractAlert && (
            <div className="bg-blue-50 border border-blue-300 rounded-lg p-4 flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-600 text-sm font-bold shrink-0">
                {newContractAlert.count}
              </span>
              <div className="flex-1">
                <p className="text-sm font-semibold text-blue-800">
                  {newContractAlert.count === 1
                    ? `New contract from ${newContractAlert.names[0]}`
                    : `${newContractAlert.count} new contracts received`}
                </p>
                <p className="text-xs text-blue-600 mt-0.5">
                  {newContractAlert.count === 1
                    ? "A client submitted a purchase request via the portal."
                    : `From: ${newContractAlert.names.slice(0, 3).join(", ")}${newContractAlert.names.length > 3 ? " & more" : ""}`}
                </p>
              </div>
              <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => setNewContractAlert(null)}>
                <X className="h-3 w-3" />
              </Button>
            </div>
          )}

          {autoInvoiceMsg && (
            <div className={`border rounded-lg p-4 flex items-center justify-between ${
              autoInvoiceMsg.error
                ? "bg-amber-50 border-amber-200 text-amber-800"
                : "bg-green-50 border-green-200 text-green-800"
            }`}>
              <div className="flex items-center gap-2">
                <Receipt className={`h-4 w-4 shrink-0 ${autoInvoiceMsg.error ? "text-amber-600" : "text-green-600"}`} />
                {autoInvoiceMsg.error ? (
                  <span className="text-sm">
                    Contract <strong>{autoInvoiceMsg.contractTitle}</strong> was created, but auto-invoice failed:{" "}
                    <span className="font-mono text-xs">{autoInvoiceMsg.error}</span>. You can create the invoice manually in Billing.
                  </span>
                ) : (
                  <span className="text-sm">
                    Contract <strong>{autoInvoiceMsg.contractTitle}</strong> created — Invoice{" "}
                    <strong>{autoInvoiceMsg.num}</strong> was auto-generated as a <strong>draft</strong>.
                    Go to Billing to review, edit or send it.
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 ml-4 shrink-0">
                {!autoInvoiceMsg.error && (
                  <Link href="/crm/billing">
                    <Button size="sm" variant="outline" className="h-7 text-xs border-green-300 text-green-700 hover:bg-green-100">
                      View Invoice →
                    </Button>
                  </Link>
                )}
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setAutoInvoiceMsg(null)}>
                  <X className="h-3 w-3" />
                </Button>
              </div>
            </div>
          )}

          {/* GAP 6: Renewal reminder alert */}
          {!loading && (stats.expiring_soon ?? 0) > 0 && (
            <div className="bg-amber-50 border border-amber-300 rounded-lg p-4 flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-amber-800">
                  {stats.expiring_soon} contract{stats.expiring_soon > 1 ? "s" : ""} expiring within 30 days
                </p>
                <p className="text-xs text-amber-700 mt-0.5">
                  Renewal reminders have been sent to the production inbox. Review below and follow up with clients.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="border-amber-400 text-amber-700 hover:bg-amber-100 shrink-0"
                onClick={() => setFilterStatus("active")}
              >
                View Active
              </Button>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-4">
            {[
              { label: "Active Contracts",   value: String(stats.active ?? 0),                   sub: "Currently running" },
              { label: "Total Value",        value: formatCurrency(stats.total_value ?? 0),       sub: "Active contracts" },
              { label: "Pending Signature",  value: String(stats.pending ?? 0),                   sub: "Awaiting client" },
              { label: "Expiring Soon",      value: String(stats.expiring_soon ?? 0),             sub: "Within 30 days" },
            ].map(c => (
              <Card key={c.label}>
                <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">{c.label}</CardTitle></CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{c.value}</div>
                  <p className="text-xs text-muted-foreground mt-1">{c.sub}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search contracts…" value={search} onChange={e => setSearch(e.target.value)} />
              {search && <Button variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7" onClick={() => setSearch("")}><X className="h-3 w-3" /></Button>}
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-44"><Filter className="h-4 w-4 mr-2" /><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {CONTRACT_STATUSES.map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {loading && <div className="flex items-center justify-center h-40"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}

          {!loading && (
            <Card>
              <CardHeader>
                <CardTitle>All Contracts</CardTitle>
                <CardDescription>Overview of client contracts and agreements</CardDescription>
              </CardHeader>
              <CardContent>
                {contracts.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <FileText className="h-12 w-12 mx-auto mb-4 opacity-30" />
                    <p>No contracts yet. Create your first contract.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {contracts.map((contract) => (
                      <Card key={contract.id} className="hover:shadow-md transition-shadow">
                        <CardContent className="pt-6">
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-2 flex-wrap">
                                <h3 className="text-lg font-semibold flex items-center gap-2">
                                  {contract.crm_client_id && <Building2 className="h-4 w-4 text-blue-500 shrink-0" />}
                                  {contract.client_name}
                                </h3>
                                <Badge variant={statusBadge(contract.status)}>{contract.status}</Badge>
                                <Badge variant="outline">{contract.contract_type}</Badge>
                                {contract.signed && <Badge variant="success" className="text-xs"><FileText className="h-3 w-3 mr-1" />Signed</Badge>}
                                {!contract.crm_client_id && <Badge variant="secondary" className="text-xs text-amber-600 border-amber-300 bg-amber-50">No CRM link</Badge>}
                              </div>
                              <p className="text-sm text-muted-foreground">{contract.title}{contract.service ? ` — ${contract.service}` : ""}</p>
                            </div>
                            <div className="flex items-center gap-2 ml-4">
                              {contract.status === "draft" && contract.crm_client_id && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="border-blue-300 text-blue-700 hover:bg-blue-50"
                                  onClick={() => crmContractsApi.update(contract.id, { status: "pending" }).then(() => load())}
                                  title="Makes this contract visible to the client in their portal"
                                >
                                  <ArrowUpRight className="mr-2 h-4 w-4" />Send Proposal
                                </Button>
                              )}
                              {!contract.signed && contract.status === "pending" && (
                                <Button size="sm" onClick={() => crmContractsApi.update(contract.id, { signed: true, status: "active" }).then(() => load())}>
                                  <Send className="mr-2 h-4 w-4" />Mark as Signed
                                </Button>
                              )}
                              <Button size="sm" variant="outline" onClick={() => openEdit(contract)}>
                                <FileText className="mr-2 h-4 w-4" />Edit
                              </Button>
                              <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => handleDelete(contract)}>
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                          <div className="grid gap-4 md:grid-cols-4">
                            <div>
                              <p className="text-xs text-muted-foreground mb-1">Contract Value</p>
                              <p className="text-lg font-bold">{formatCurrency(contract.value)}</p>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground mb-1">Start Date</p>
                              <p className="text-sm font-medium flex items-center gap-1">
                                <Calendar className="h-3 w-3" />{contract.start_date ? formatDate(new Date(contract.start_date)) : "—"}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground mb-1">End Date</p>
                              <span className="text-sm font-medium flex items-center gap-1">
                                <Calendar className="h-3 w-3" />{contract.end_date ? formatDate(new Date(contract.end_date)) : "—"}
                                {contract.days_remaining !== null && contract.days_remaining !== undefined && contract.days_remaining <= 30 && contract.days_remaining >= 0 && (
                                  <Badge variant="warning" className="ml-1 text-xs">{contract.days_remaining}d left</Badge>
                                )}
                              </span>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground mb-1">Progress</p>
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                                  <div className="h-full bg-primary rounded-full" style={{ width: `${contract.progress}%` }} />
                                </div>
                                <span className="text-xs font-medium">{contract.progress}%</span>
                              </div>
                            </div>
                          </div>
                          {contract.current_milestone && (
                            <div className="mt-3 pt-3 border-t">
                              <Badge variant="outline" className="text-xs">{contract.current_milestone}</Badge>
                            </div>
                          )}

                          {/* Invoice row */}
                          <div className="mt-3 pt-3 border-t flex items-center justify-between flex-wrap gap-2">
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              <Receipt className="h-3 w-3" />Invoices
                            </p>
                            {(contract.invoices_summary ?? []).length === 0 ? (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                disabled={generatingInvoice === contract.id}
                                onClick={() => handleGenerateInvoice(contract)}
                              >
                                {generatingInvoice === contract.id
                                  ? <><Loader2 className="h-3 w-3 mr-1 animate-spin" />Generating…</>
                                  : <><Plus className="h-3 w-3 mr-1" />Generate Invoice</>
                                }
                              </Button>
                            ) : (
                              <div className="flex items-center gap-2 flex-wrap">
                                {(contract.invoices_summary ?? []).map(inv => (
                                  <Link key={inv.id} href="/crm/billing">
                                    <span className="inline-flex items-center gap-1 text-xs border rounded-full px-2 py-0.5 hover:bg-muted cursor-pointer">
                                      <Receipt className="h-3 w-3" />
                                      {inv.invoice_number}
                                      <Badge variant={
                                        inv.status === "paid" ? "success" :
                                        inv.status === "overdue" ? "destructive" :
                                        inv.status === "sent" || inv.status === "pending" ? "warning" : "secondary"
                                      } className="text-[10px] h-4 px-1 ml-1">{inv.status}</Badge>
                                    </span>
                                  </Link>
                                ))}
                                <Link href="/crm/billing">
                                  <Button size="sm" variant="ghost" className="h-7 text-xs">+ New Invoice</Button>
                                </Link>
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editContract ? "Edit Contract" : "New Contract"}</DialogTitle>
            <DialogDescription>
              {editContract
                ? "Update contract details."
                : "Fill in contract details. A draft invoice will be auto-generated immediately upon saving."}
            </DialogDescription>
            {!editContract && (
              <div className="flex items-center gap-2 text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-md px-3 py-2 mt-1">
                <Receipt className="h-3.5 w-3.5 shrink-0" />
                <span>An invoice is auto-created as <strong>draft</strong> when the contract is saved. You can review it in Billing.</span>
              </div>
            )}
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label>Contract Title <span className="text-destructive">*</span></Label>
              <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Website Redesign" />
            </div>
            <div className="grid gap-2">
              <Label>Client <span className="text-destructive">*</span></Label>
              {clients.length > 0 ? (
                <>
                  <Select
                    value={form.crm_client_id || "none"}
                    onValueChange={v => {
                      if (v === "none") {
                        setForm(f => ({ ...f, crm_client_id: "", client_name: "" }))
                      } else {
                        const c = clients.find(cl => String(cl.id) === v)
                        setForm(f => ({ ...f, crm_client_id: v, client_name: c?.company_name ?? f.client_name }))
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a CRM client…">
                        {form.crm_client_id
                          ? (() => { const c = clients.find(cl => String(cl.id) === form.crm_client_id); return c ? <span className="flex items-center gap-2"><Building2 className="h-4 w-4 text-blue-500" />{c.company_name}</span> : null })()
                          : null}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Select client —</SelectItem>
                      {clients.map(c => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          <span className="flex flex-col">
                            <span className="font-medium">{c.company_name}</span>
                            {c.contact_name && <span className="text-xs text-muted-foreground">{c.contact_name}{c.email ? ` · ${c.email}` : ""}</span>}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {form.crm_client_id && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground bg-blue-50 border border-blue-200 rounded px-3 py-1.5">
                      <Building2 className="h-3 w-3 text-blue-500 shrink-0" />
                      <span>Display name: <strong>{form.client_name}</strong></span>
                      <Input
                        className="h-6 text-xs border-0 bg-transparent p-0 ml-1 flex-1 focus-visible:ring-0"
                        value={form.client_name}
                        onChange={e => setForm(f => ({ ...f, client_name: e.target.value }))}
                        placeholder="Override display name…"
                      />
                    </div>
                  )}
                  {!form.crm_client_id && (
                    <p className="text-xs text-amber-600">⚠ Please select a CRM client above, or add the client in CRM first.</p>
                  )}
                </>
              ) : (
                <Input value={form.client_name} onChange={e => setForm(f => ({ ...f, client_name: e.target.value }))} placeholder="Client company name" />
              )}
            </div>
            <div className="grid gap-2">
              <Label>Service / Package</Label>
              {/* Source type toggle */}
              <div className="flex rounded-lg border overflow-hidden mb-1">
                <button
                  type="button"
                  onClick={() => setForm(f => ({ ...f, source_type: "service", package_id: "" }))}
                  className={`flex-1 py-1.5 text-sm font-medium transition-colors ${
                    form.source_type === "service"
                      ? "bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground hover:bg-muted"
                  }`}
                >
                  Single Service
                </button>
                <button
                  type="button"
                  onClick={() => setForm(f => ({ ...f, source_type: "package", service_id: "" }))}
                  className={`flex-1 py-1.5 text-sm font-medium transition-colors ${
                    form.source_type === "package"
                      ? "bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground hover:bg-muted"
                  }`}
                >
                  Package
                </button>
              </div>

              {form.source_type === "service" ? (
                services.length > 0 ? (
                  <>
                    <Select
                      value={form.service_id}
                      onValueChange={v => {
                        const svc = services.find(s => String(s.id) === v)
                        setForm(f => ({
                          ...f,
                          service_id: v,
                          service: svc?.name ?? f.service,
                          value: svc ? String(svc.pricing_amount) : f.value,
                          contract_type: svc?.pricing_type === 'monthly' ? 'monthly' : f.contract_type,
                        }))
                      }}
                    >
                      <SelectTrigger><SelectValue placeholder="Select a service…" /></SelectTrigger>
                      <SelectContent>
                        {services.map(s => (
                          <SelectItem key={s.id} value={String(s.id)}>
                            {s.name}
                            <span className="ml-2 text-xs text-muted-foreground">
                              — {formatCurrency(s.pricing_amount)}/{s.pricing_type === 'monthly' ? 'mo' : 'proj'}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {form.service_id && (() => {
                      const svc = services.find(s => String(s.id) === form.service_id)
                      return svc?.packages?.length ? (
                        <div className="text-xs text-muted-foreground bg-muted/50 rounded-md px-3 py-2">
                          <span className="font-medium">Included in packages:</span>{" "}
                          {svc.packages.map(p =>
                            `${p.name} (${formatCurrency(p.price)}/${p.duration === 'monthly' ? 'mo' : 'proj'})`
                          ).join(" · ")}
                        </div>
                      ) : null
                    })()}
                  </>
                ) : (
                  <Input value={form.service} onChange={e => setForm(f => ({ ...f, service: e.target.value }))} placeholder="Service or project description" />
                )
              ) : (
                packages.length > 0 ? (
                  <>
                    <Select
                      value={form.package_id}
                      onValueChange={v => {
                        const pkg = packages.find(p => String(p.id) === v)
                        setForm(f => ({
                          ...f,
                          package_id: v,
                          service: pkg?.name ?? f.service,
                          value: pkg ? String(pkg.price) : f.value,
                          contract_type: pkg?.duration === 'monthly' ? 'monthly' : 'project',
                        }))
                      }}
                    >
                      <SelectTrigger><SelectValue placeholder="Select a package…" /></SelectTrigger>
                      <SelectContent>
                        {packages.map(p => (
                          <SelectItem key={p.id} value={String(p.id)}>
                            {p.is_popular ? "⭐ " : ""}{p.name}
                            <span className="ml-2 text-xs text-muted-foreground">
                              — {formatCurrency(p.price)}/{p.duration === 'monthly' ? 'mo' : 'proj'}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {form.package_id && (() => {
                      const pkg = packages.find(p => String(p.id) === form.package_id)
                      return pkg?.services?.length ? (
                        <div className="text-xs text-muted-foreground bg-muted/50 rounded-md px-3 py-2">
                          <span className="font-medium">Includes:</span>{" "}
                          {pkg.services.map(s => s.name).join(" · ")}
                        </div>
                      ) : null
                    })()}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">No packages available.</p>
                )
              )}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="grid gap-2">
                <Label>Value</Label>
                <Input type="number" min="0" value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} placeholder="0" />
              </div>
              <div className="grid gap-2">
                <Label>Currency</Label>
                <Select value={form.currency} onValueChange={v => setForm(f => ({ ...f, currency: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Type</Label>
                <Select value={form.contract_type} onValueChange={v => setForm(f => ({
                  ...f,
                  contract_type: v as ContractType,
                  title: applyMonthSuffix(f.title, f.start_date, v),
                }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CONTRACT_TYPES.map(t => <SelectItem key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {editContract && (
                <div className="grid gap-2">
                  <Label>Status</Label>
                  <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as ContractStatus }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{CONTRACT_STATUSES.map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              )}
              <div className="grid gap-2">
                <Label>Progress (%)</Label>
                <Input type="number" min="0" max="100" value={form.progress} onChange={e => setForm(f => ({ ...f, progress: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Start Date {isMonthly && <span className="text-destructive">*</span>}</Label>
                <Input
                  type="date"
                  value={form.start_date}
                  onChange={e => setForm(f => ({
                    ...f,
                    start_date: e.target.value,
                    title: applyMonthSuffix(f.title, e.target.value, f.contract_type),
                  }))}
                />
              </div>
              <div className="grid gap-2">
                <Label>End Date {isMonthly && <span className="text-destructive">*</span>}</Label>
                <Input type="date" value={form.end_date} onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))} />
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Current Milestone</Label>
              <Input value={form.current_milestone} onChange={e => setForm(f => ({ ...f, current_milestone: e.target.value }))} placeholder="e.g. Development phase" />
            </div>
            <div className="grid gap-2">
              <Label>Notes</Label>
              <Textarea rows={3} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="signed"
                checked={form.signed}
                onCheckedChange={v => setForm(f => ({ ...f, signed: v === true }))}
              />
              <Label htmlFor="signed" className="cursor-pointer font-normal">Contract is signed by client</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || !form.title || !form.client_name}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editContract ? "Save Changes" : "Create Contract & Auto-Invoice"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
