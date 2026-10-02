"use client"

import { useEffect, useState, useCallback } from "react"
import Link from "next/link"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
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
import {
  Plus, DollarSign, TrendingUp, TrendingDown, Calendar, Download,
  Loader2, RefreshCw, X, Search, Send, Eye, Printer, Building2, FileText, Zap,
  Receipt,
} from "lucide-react"
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts"
import { formatCurrency, formatDate, cn } from "@/lib/utils"
import { invoicesApi, crmServicesApi, crmPackagesApi, crmClientsApi, CrmInvoice, InvoiceStatus, AdminService, AdminPackage, CrmClientDropdown } from "@/lib/crm-api"
import { appAlert, appConfirm } from "@/lib/app-dialog"

const STATUSES: InvoiceStatus[] = ["draft", "sent", "pending", "paid", "overdue", "cancelled"]
const EMPTY_FORM = {
  crm_client_id: "", client_name: "", service_id: "", package_id: "", source_type: "service" as "service" | "package",
  service: "", amount: "", tax_amount: "0",
  currency: "USD", status: "draft" as InvoiceStatus,
  issue_date: new Date().toISOString().slice(0, 10), due_date: "", notes: "",
}

export default function BillingPage() {
  const [invoices, setInvoices]     = useState<CrmInvoice[]>([])
  const [services, setServices]     = useState<AdminService[]>([])
  const [packages, setPackages]     = useState<AdminPackage[]>([])
  const [stats, setStats]           = useState<any>({})
  const [monthly, setMonthly]       = useState<any[]>([])
  const [loading, setLoading]       = useState(true)
  const [error, setError]           = useState<string | null>(null)
  const [search, setSearch]         = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [modalOpen, setModalOpen]   = useState(false)
  const [editInvoice, setEditInvoice] = useState<CrmInvoice | null>(null)
  const [viewInvoice, setViewInvoice] = useState<CrmInvoice | null>(null)
  const [saving, setSaving]         = useState(false)
  const [form, setForm]             = useState({ ...EMPTY_FORM })
  const [clients, setClients]       = useState<CrmClientDropdown[]>([])

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await invoicesApi.getList({
        search: search || undefined,
        status: filterStatus !== "all" ? filterStatus : undefined,
      })
      setInvoices(res.invoices ?? [])
      setStats(res.stats ?? {})
      setMonthly(res.monthly_revenue ?? [])
    } catch (e: any) { setError(e?.message ?? "Failed to load") }
    finally { setLoading(false) }
  }, [search, filterStatus])

  useEffect(() => { load() }, [load])
  useAutoRefresh(load, 30_000)
  useEffect(() => {
    crmServicesApi.getAll().then(setServices).catch(() => {})
    crmPackagesApi.getAll().then(setPackages).catch(() => {})
    crmClientsApi.getDropdown().then(setClients).catch(() => {})
  }, [])

  const openCreate = () => {
    crmServicesApi.getAll().then(setServices).catch(() => {})
    crmPackagesApi.getAll().then(setPackages).catch(() => {})
    setEditInvoice(null); setForm({ ...EMPTY_FORM }); setModalOpen(true)
  }
  const openEdit = (i: CrmInvoice) => {
    crmServicesApi.getAll().then(setServices).catch(() => {})
    crmPackagesApi.getAll().then(setPackages).catch(() => {})
    setEditInvoice(i)
    setForm({
      crm_client_id: i.crm_client_id ? String(i.crm_client_id) : "",
      client_name: i.client_name,
      service_id: i.service_id ? String(i.service_id) : "",
      package_id: i.package_id ? String(i.package_id) : "",
      source_type: i.package_id ? "package" : "service",
      service: i.service ?? "", amount: String(i.amount),
      tax_amount: String(i.tax_amount), currency: i.currency, status: i.status,
      issue_date: i.issue_date, due_date: i.due_date, notes: i.notes ?? "",
    })
    setModalOpen(true)
  }

  const handleSave = async () => {
    if (!form.client_name.trim() || !form.amount) return
    setSaving(true)
    try {
    const { source_type, crm_client_id, ...rest } = form
    const payload = {
        ...rest,
        crm_client_id: crm_client_id ? Number(crm_client_id) : undefined,
        service_id: source_type === "service" && form.service_id ? Number(form.service_id) : undefined,
        package_id: source_type === "package" && form.package_id ? Number(form.package_id) : undefined,
        amount: parseFloat(form.amount) || 0,
        tax_amount: parseFloat(form.tax_amount) || 0,
      }
      if (editInvoice) await invoicesApi.update(editInvoice.id, payload)
      else await invoicesApi.create(payload)
      setModalOpen(false); await load()
    } catch (e: any) { await appAlert(e?.message ?? "Failed to save") }
    finally { setSaving(false) }
  }

  const handleMarkPaid = async (invoice: CrmInvoice) => {
    try { await invoicesApi.markPaid(invoice.id); await load() } catch (e: any) { await appAlert(e?.message ?? "Failed to mark paid") }
  }

  const handleSend = async (invoice: CrmInvoice) => {
    try { await invoicesApi.send(invoice.id); await load() } catch (e: any) { await appAlert(e?.message ?? "Failed to send invoice") }
  }

  const handleDelete = async (invoice: CrmInvoice) => {
    if (!(await appConfirm(`Delete invoice ${invoice.invoice_number}?`))) return
    try { await invoicesApi.delete(invoice.id); await load() } catch (e: any) { await appAlert(e?.message ?? "Failed to delete invoice") }
  }

  const statusBadge = (s: InvoiceStatus) => {
    const map: Record<string, any> = { paid: "success", pending: "warning", sent: "info", overdue: "destructive", draft: "secondary", cancelled: "secondary" }
    return map[s] ?? "secondary"
  }

  const chartData = monthly.map(m => ({
    month: m.month?.slice(5) ?? m.month,
    Invoiced: Number(m.revenue),
    Collected: Number(m.collected),
  }))

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <Receipt className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-[15px] font-bold tracking-tight text-foreground leading-none">
                Billing & Invoices
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
                {invoices.length} Invoices
              </span>
            </div>
            <p className="text-[10.5px] text-muted-foreground mt-0.5 leading-tight">
              Track receivables, recurring billing cycles, client payment ledgers, and revenue collections
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="ghost" size="sm" onClick={load} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5 text-muted-foreground hover:text-foreground">
            <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button onClick={openCreate} size="sm" className="h-7 px-3 text-xs gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90">
            <Plus className="w-3.5 h-3.5" />
            <span>Create Invoice</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 flex items-center justify-between text-xs">
          <span className="text-destructive font-medium">{error}</span>
          <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={load}>Retry</Button>
        </div>
      )}

      {/* ── Compact Stats Chips ── */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {[
          { label: "Paid Volume", value: formatCurrency(stats.paid ?? 0), sub: "Collected", color: "text-emerald-600" },
          { label: "Draft Invoices", value: formatCurrency(stats.draft ?? 0), sub: "Pending Send", color: "text-blue-600" },
          { label: "Pending / Sent", value: formatCurrency((stats.pending ?? 0) + (stats.sent ?? 0)), sub: "Awaiting Pay", color: "text-foreground" },
          { label: "Overdue", value: formatCurrency(stats.overdue ?? 0), sub: "Needs Action", color: "text-destructive", warn: (stats.overdue ?? 0) > 0 },
          { label: "Total Invoices", value: String(stats.total_invoices ?? invoices.length), sub: "Ledger Entries", color: "text-foreground" },
        ].map(k => (
          <div key={k.label} className={cn(
            "flex items-center justify-between px-3 py-2 rounded-lg border bg-card border-border/60 shadow-2xs",
            k.warn && "bg-destructive/5 border-destructive/30"
          )}>
            <div className="flex flex-col leading-none">
              <span className={cn("text-sm font-bold tabular-nums", k.color)}>{k.value}</span>
              <span className="text-[9.5px] text-muted-foreground uppercase font-semibold mt-1">{k.label}</span>
            </div>
            <span className="text-[9.5px] text-muted-foreground/60 border-l pl-2 border-border/30">{k.sub}</span>
          </div>
        ))}
      </div>

      <div className="space-y-3">

          {chartData.length > 0 && (
            <Card>
              <CardHeader className="pb-2 pt-4 px-5">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-semibold">Revenue Collection</CardTitle>
                    <CardDescription className="text-xs">Invoiced vs collected (last 6 months)</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="px-5 pb-4">
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={chartData} barSize={32} margin={{ top: 0, right: 0, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v}`} />
                    <Tooltip formatter={(v: any) => formatCurrency(Number(v))} contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Invoiced" fill="#3b82f6" radius={[3,3,0,0]} />
                    <Bar dataKey="Collected" fill="#10b981" radius={[3,3,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search invoices…" value={search} onChange={e => setSearch(e.target.value)} />
              {search && <Button variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7" onClick={() => setSearch("")}><X className="h-3 w-3" /></Button>}
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {STATUSES.map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {loading && <div className="flex items-center justify-center h-40"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}

          {!loading && (
            <Card>
              <CardHeader>
                <CardTitle>Invoices</CardTitle>
                <CardDescription>All invoices and payment status</CardDescription>
              </CardHeader>
              <CardContent>
                {invoices.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <DollarSign className="h-12 w-12 mx-auto mb-4 opacity-30" />
                    <p>No invoices yet. Create your first invoice.</p>
                  </div>
                ) : (
                  <div className="rounded-md border">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b bg-muted/50">
                          <th className="text-left p-4 font-medium text-sm">Invoice #</th>
                          <th className="text-left p-4 font-medium text-sm">Client</th>
                          <th className="text-left p-4 font-medium text-sm">Contract / Service</th>
                          <th className="text-left p-4 font-medium text-sm">Amount</th>
                          <th className="text-left p-4 font-medium text-sm">Due Date</th>
                          <th className="text-left p-4 font-medium text-sm">Status</th>
                          <th className="text-left p-4 font-medium text-sm">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoices.map((inv) => (
                          <tr key={inv.id} className="border-b last:border-0 hover:bg-muted/50">
                            <td className="p-4 text-sm font-medium">{inv.invoice_number}</td>
                            <td className="p-4 text-sm font-medium">{inv.client_name}</td>
                            <td className="p-4 text-sm text-muted-foreground">
                              {inv.contract_title ? (
                                <span className="flex flex-col gap-0.5">
                                  <span className="flex items-center gap-1 font-medium text-foreground">
                                    <FileText className="h-3 w-3 text-blue-500 shrink-0" />
                                    {inv.contract_title}
                                  </span>
                                  {inv.notes?.startsWith("Auto-generated") && (
                                    <span className="flex items-center gap-1 text-xs text-blue-600">
                                      <Zap className="h-3 w-3" />Auto-generated
                                    </span>
                                  )}
                                </span>
                              ) : (
                                inv.service ?? <span className="italic">—</span>
                              )}
                            </td>
                            <td className="p-4 text-sm font-semibold">{formatCurrency(inv.total_amount)}</td>
                            <td className="p-4 text-sm flex items-center gap-1">
                              <Calendar className="h-3 w-3" />{formatDate(new Date(inv.due_date))}
                            </td>
                            <td className="p-4">
                              <Badge variant={statusBadge(inv.status)}>{inv.status}</Badge>
                            </td>
                            <td className="p-4">
                              <div className="flex gap-2">
                                <Button size="sm" variant="outline" onClick={() => setViewInvoice(inv)}>
                                  <Eye className="h-3 w-3 mr-1" />View
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => openEdit(inv)}>Edit</Button>
                                {inv.status === "draft" && (
                                  <Button size="sm" onClick={() => handleSend(inv)}>
                                    <Send className="h-3 w-3 mr-1" />Send
                                  </Button>
                                )}
                                {inv.status !== "paid" && inv.status !== "cancelled" && (
                                  <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white" onClick={() => handleMarkPaid(inv)}>Paid</Button>
                                )}
                                <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => handleDelete(inv)}>
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editInvoice ? "Edit Invoice" : "Create Invoice"}</DialogTitle>
            <DialogDescription>Fill in invoice details.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label>Link to Client <span className="text-muted-foreground text-xs">(required for portal visibility)</span></Label>
              <Select
                value={form.crm_client_id}
                onValueChange={v => {
                  const c = clients.find(cl => String(cl.id) === v)
                  setForm(f => ({ ...f, crm_client_id: v, client_name: c ? c.name : f.client_name }))
                }}
              >
                <SelectTrigger><SelectValue placeholder="Select a client…" /></SelectTrigger>
                <SelectContent>
                  {clients.map(c => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name}{c.contact_name ? ` — ${c.contact_name}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Client Name <span className="text-destructive">*</span></Label>
              <Input value={form.client_name} onChange={e => setForm(f => ({ ...f, client_name: e.target.value }))} placeholder="Client name" />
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
                          amount: svc ? String(svc.pricing_amount) : f.amount,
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
                  <Input value={form.service} onChange={e => setForm(f => ({ ...f, service: e.target.value }))} placeholder="Service description" />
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
                          amount: pkg ? String(pkg.price) : f.amount,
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
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Amount <span className="text-destructive">*</span></Label>
                <Input type="number" min="0" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="0.00" />
              </div>
              <div className="grid gap-2">
                <Label>Tax Amount</Label>
                <Input type="number" min="0" value={form.tax_amount} onChange={e => setForm(f => ({ ...f, tax_amount: e.target.value }))} placeholder="0.00" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as InvoiceStatus }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{STATUSES.map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Currency</Label>
                <Input value={form.currency} onChange={e => setForm(f => ({ ...f, currency: e.target.value }))} placeholder="USD" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label>Issue Date</Label><Input type="date" value={form.issue_date} onChange={e => setForm(f => ({ ...f, issue_date: e.target.value }))} /></div>
              <div className="grid gap-2"><Label>Due Date</Label><Input type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} /></div>
            </div>
            <div className="grid gap-2">
              <Label>Notes</Label>
              <Textarea rows={3} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || !form.client_name || !form.amount}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editInvoice ? "Save Changes" : "Create Invoice"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {viewInvoice && (
        <InvoiceViewModal
          invoice={viewInvoice}
          open={!!viewInvoice}
          onClose={() => setViewInvoice(null)}
          onMarkPaid={inv => { handleMarkPaid(inv) }}
          onSend={inv => { handleSend(inv) }}
        />
      )}
    </div>
  )
}

// ─── Invoice View Modal ────────────────────────────────────────────────────

function InvoiceViewModal({ invoice, open, onClose, onMarkPaid, onSend }: {
  invoice: CrmInvoice
  open: boolean
  onClose: () => void
  onMarkPaid: (inv: CrmInvoice) => void
  onSend: (inv: CrmInvoice) => void
}) {
  const statusColor: Record<string, string> = {
    paid: "text-green-700 bg-green-50 border-green-200",
    overdue: "text-red-700 bg-red-50 border-red-200",
    sent: "text-blue-700 bg-blue-50 border-blue-200",
    pending: "text-yellow-700 bg-yellow-50 border-yellow-200",
    draft: "text-gray-600 bg-gray-50 border-gray-200",
    cancelled: "text-gray-500 bg-gray-50 border-gray-200",
  }

  const handlePrint = () => {
    const el = document.getElementById("invoice-print-area")
    if (!el) return
    const win = window.open("", "_blank", "width=900,height=700")
    if (!win) return
    win.document.write(`
      <html><head><title>Invoice ${invoice.invoice_number}</title>
      <style>
        body { font-family: system-ui, sans-serif; padding: 40px; color: #111; }
        .header { display: flex; justify-content: space-between; margin-bottom: 32px; }
        .label { font-size: 11px; color: #666; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 2px; }
        .value { font-size: 14px; font-weight: 500; }
        table { width: 100%; border-collapse: collapse; margin-top: 24px; }
        th { text-align: left; padding: 8px 12px; background: #f4f4f5; font-size: 12px; }
        td { padding: 8px 12px; border-bottom: 1px solid #e4e4e7; font-size: 13px; }
        .totals { margin-top: 16px; text-align: right; }
        .total-line { display: flex; justify-content: flex-end; gap: 32px; padding: 4px 0; font-size: 13px; }
        .grand-total { font-size: 18px; font-weight: 700; border-top: 2px solid #111; padding-top: 8px; margin-top: 4px; }
        .badge { display: inline-block; padding: 2px 10px; border-radius: 9999px; border: 1px solid; font-size: 12px; font-weight: 600; text-transform: uppercase; }
        .notes { margin-top: 32px; padding: 12px; background: #f9f9f9; border-radius: 6px; font-size: 12px; color: #555; }
      </style></head><body>${el.innerHTML}</body></html>`)
    win.document.close()
    win.focus()
    win.print()
    win.close()
  }

  const tax = Number(invoice.tax_amount) || 0
  const amount = Number(invoice.amount) || 0
  const total = Number(invoice.total_amount) || (amount + tax)

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg">Invoice {invoice.invoice_number}</DialogTitle>
            <div className="flex gap-2 mr-6">
              {invoice.status === "draft" && (
                <Button size="sm" onClick={() => { onSend(invoice); onClose() }}>
                  <Send className="h-3 w-3 mr-1" />Send
                </Button>
              )}
              {invoice.status !== "paid" && invoice.status !== "cancelled" && (
                <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white" onClick={() => { onMarkPaid(invoice); onClose() }}>
                  Mark Paid
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={handlePrint}>
                <Printer className="h-3 w-3 mr-1" />Print
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Printable area */}
        <div id="invoice-print-area" className="p-6 space-y-6">
          {/* Top header */}
          <div className="flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Building2 className="h-5 w-5 text-primary" />
                <span className="text-lg font-bold text-primary">BG Agency</span>
              </div>
              <p className="text-xs text-muted-foreground">Brand Growth Operations</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold tracking-tight">{invoice.invoice_number}</p>
              <span className={`inline-block mt-1 px-2 py-0.5 rounded-full border text-xs font-semibold uppercase ${statusColor[invoice.status] ?? "bg-muted"}`}>
                {invoice.status}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Bill To</p>
              <p className="font-semibold">{invoice.client_name}</p>
              {invoice.contract_title && (
                <p className="text-sm text-muted-foreground mt-0.5">Contract: {invoice.contract_title}</p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Issue Date</p>
                <p className="font-medium">{invoice.issue_date ? formatDate(new Date(invoice.issue_date)) : "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Due Date</p>
                <p className={`font-medium ${invoice.is_overdue ? "text-destructive" : ""}`}>
                  {invoice.due_date ? formatDate(new Date(invoice.due_date)) : "—"}
                </p>
              </div>
              {invoice.paid_date && (
                <div className="col-span-2">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Paid Date</p>
                  <p className="font-medium text-green-700">{formatDate(new Date(invoice.paid_date))}</p>
                </div>
              )}
            </div>
          </div>

          {/* Line items table */}
          <div>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/60">
                  <th className="text-left px-3 py-2 font-medium rounded-tl-md">Description</th>
                  <th className="text-right px-3 py-2 font-medium">Qty</th>
                  <th className="text-right px-3 py-2 font-medium">Unit Price</th>
                  <th className="text-right px-3 py-2 font-medium rounded-tr-md">Total</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items && invoice.items.length > 0 ? (
                  invoice.items.map((item, i) => (
                    <tr key={i} className="border-b">
                      <td className="px-3 py-2">{item.description}</td>
                      <td className="px-3 py-2 text-right">{item.quantity}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(item.unit_price)}</td>
                      <td className="px-3 py-2 text-right font-medium">{formatCurrency(item.total)}</td>
                    </tr>
                  ))
                ) : (
                  <tr className="border-b">
                    <td className="px-3 py-2">{invoice.service || "Services rendered"}</td>
                    <td className="px-3 py-2 text-right">1</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(amount)}</td>
                    <td className="px-3 py-2 text-right font-medium">{formatCurrency(amount)}</td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Totals */}
            <div className="flex justify-end mt-3">
              <div className="w-56 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{formatCurrency(amount)}</span>
                </div>
                {tax > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tax</span>
                    <span>{formatCurrency(tax)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-base border-t pt-2 mt-1">
                  <span>Total</span>
                  <span>{formatCurrency(total)} {invoice.currency}</span>
                </div>
              </div>
            </div>
          </div>

          {invoice.notes && (
            <div className="bg-muted/40 rounded-lg p-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Notes</p>
              <p className="text-sm">{invoice.notes}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
