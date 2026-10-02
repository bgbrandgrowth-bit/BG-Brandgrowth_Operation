"use client"

import { useEffect, useState, useCallback } from "react"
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
  Plus, Search, Filter, Mail, Phone, Calendar, DollarSign, TrendingUp,
  User, Building2, Loader2, RefreshCw, X, Target,
} from "lucide-react"
import { formatCurrency, formatDate, cn } from "@/lib/utils"
import { leadsApi, crmServicesApi, crmPackagesApi, AdminService, AdminPackage, CrmLead, LeadStage } from "@/lib/crm-api"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { appAlert, appConfirm } from "@/lib/app-dialog"

const PIPELINE_STAGES: { id: LeadStage; name: string; color: string }[] = [
  { id: "new",         name: "New Leads",     color: "bg-blue-500" },
  { id: "qualified",   name: "Qualified",     color: "bg-purple-500" },
  { id: "proposal",    name: "Proposal Sent", color: "bg-yellow-500" },
  { id: "negotiation", name: "Negotiation",   color: "bg-orange-500" },
  { id: "won",         name: "Won",           color: "bg-green-500" },
  { id: "lost",        name: "Lost",          color: "bg-gray-400" },
]

const SOURCES    = ["Website", "Referral", "LinkedIn", "Cold Email", "Event", "Social Media", "Direct", "Other"]
const PRIORITIES = ["low", "medium", "high"]
const EMPTY_FORM = {
  company: "", contact_name: "", email: "", phone: "",
  stage: "new" as LeadStage, value: "", currency: "USD",
  source: "", service_type: "", source_type: "service" as "service" | "package",
  service_id: "", package_id: "",
  priority: "medium" as "low" | "medium" | "high",
  tags: "", expected_close_date: "", notes: "",
}

export default function LeadsPage() {
  const [pipeline, setPipeline] = useState<Record<string, CrmLead[]>>({})
  const [stats, setStats]       = useState<Record<string, { count: number; value: number }>>({})
  const [services, setServices] = useState<AdminService[]>([])
  const [packages, setPackages] = useState<AdminPackage[]>([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState<string | null>(null)
  const [search, setSearch]     = useState("")
  const [filterStage, setFilterStage] = useState("all")
  const [modalOpen, setModalOpen] = useState(false)
  const [editLead, setEditLead]   = useState<CrmLead | null>(null)
  const [saving, setSaving]       = useState(false)
  const [form, setForm]           = useState({ ...EMPTY_FORM })

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await leadsApi.getPipeline()
      setPipeline(res.pipeline ?? {})
      setStats(res.stats ?? {})
    } catch (e: any) { setError(e?.message ?? "Failed to load pipeline") }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])
  useAutoRefresh(load, 30_000)
  useEffect(() => { crmServicesApi.getAll().then(setServices).catch(() => {}) }, [])
  useEffect(() => { crmPackagesApi.getAll().then(setPackages).catch(() => {}) }, [])

  const filtered = Object.fromEntries(
    PIPELINE_STAGES.map(({ id }) => {
      let leads = pipeline[id] ?? []
      if (search) {
        const q = search.toLowerCase()
        leads = leads.filter(l => l.company.toLowerCase().includes(q) || l.contact_name.toLowerCase().includes(q))
      }
      return [id, leads]
    })
  )

  const visibleStages = filterStage === "all" ? PIPELINE_STAGES : PIPELINE_STAGES.filter(s => s.id === filterStage)
  const totalValue = stats.total?.value ?? 0
  const totalLeads = stats.total?.count ?? 0
  const avgValue   = totalLeads > 0 ? totalValue / totalLeads : 0
  const wonRate    = totalLeads > 0
    ? (((stats.won?.count ?? 0) + (stats.negotiation?.count ?? 0)) / totalLeads * 100).toFixed(1) : "0.0"

  const openCreate = (stage: LeadStage = "new") => {
    setEditLead(null); setForm({ ...EMPTY_FORM, stage }); setModalOpen(true)
  }
  const openEdit = (lead: CrmLead) => {
    setEditLead(lead)
    setForm({
      company: lead.company, contact_name: lead.contact_name,
      email: lead.email ?? "", phone: lead.phone ?? "",
      stage: lead.stage, value: String(lead.value), currency: lead.currency,
      source: lead.source ?? "", service_type: lead.service_type ?? "",
      source_type: lead.package_id ? "package" : "service",
      service_id: lead.service_id ? String(lead.service_id) : "",
      package_id: lead.package_id ? String(lead.package_id) : "",
      priority: lead.priority,
      tags: (lead.tags ?? []).join(", "), expected_close_date: lead.expected_close_date ?? "",
      notes: lead.notes ?? "",
    })
    setModalOpen(true)
  }

  const handleSave = async () => {
    if (!form.company.trim() || !form.contact_name.trim()) return
    setSaving(true)
    try {
      const payload = { ...form,
        value: parseFloat(form.value) || 0,
        tags: form.tags ? form.tags.split(",").map(t => t.trim()).filter(Boolean) : [],
        service_id: form.source_type === "service" && form.service_id && form.service_id !== "none" ? Number(form.service_id) : null,
        package_id: form.source_type === "package" && form.package_id && form.package_id !== "none" ? Number(form.package_id) : null,
      }
      if (editLead) await leadsApi.update(editLead.id, payload)
      else await leadsApi.create(payload)
      setModalOpen(false); await load()
    } catch (e: any) { await appAlert(e?.message ?? "Failed to save") }
    finally { setSaving(false) }
  }

  const handleDelete = async (lead: CrmLead) => {
    if (!(await appConfirm(`Delete lead "${lead.company}"?`))) return
    try { await leadsApi.delete(lead.id); await load() } catch (e: any) { await appAlert(e?.message ?? "Failed to delete lead") }
  }

  const handleMoveStage = async (lead: CrmLead, stage: LeadStage) => {
    try { await leadsApi.moveStage(lead.id, stage); await load() } catch {}
  }

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <Target className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-[15px] font-bold tracking-tight text-foreground leading-none">
                Leads Pipeline
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
                {totalLeads} Deals Active
              </span>
            </div>
            <p className="text-[10.5px] text-muted-foreground mt-0.5 leading-tight">
              Track and manage deal stages, win probabilities, and sales velocity
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="ghost" size="sm" onClick={load} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5 text-muted-foreground hover:text-foreground">
            <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button onClick={() => openCreate()} size="sm" className="h-7 px-3 text-xs gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90">
            <Plus className="w-3.5 h-3.5" />
            <span>Add Lead</span>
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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { label: "Total Pipeline", value: formatCurrency(totalValue), sub: "Across all stages" },
          { label: "Total Leads", value: String(totalLeads), sub: `${stats.new?.count ?? 0} new leads` },
          { label: "Avg Deal Size", value: formatCurrency(avgValue), sub: "Per lead average" },
          { label: "Win / Progress Rate", value: `${wonRate}%`, sub: "Negotiation + Won" },
        ].map(c => (
          <div key={c.label} className="flex items-center justify-between px-3 py-2 rounded-lg border bg-card border-border/60 shadow-2xs">
            <div className="flex flex-col leading-none">
              <span className="text-sm font-bold text-foreground tabular-nums">{c.value}</span>
              <span className="text-[9.5px] text-muted-foreground uppercase font-semibold mt-1">{c.label}</span>
            </div>
            <span className="text-[9.5px] text-muted-foreground/60 border-l pl-2 border-border/30">{c.sub}</span>
          </div>
        ))}
      </div>

      {/* ── Filter Bar ── */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input className="pl-8 h-8 text-xs" placeholder="Search leads…" value={search} onChange={e => setSearch(e.target.value)} />
          {search && (
            <Button variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6" onClick={() => setSearch("")}>
              <X className="h-3 w-3" />
            </Button>
          )}
        </div>
        <Select value={filterStage} onValueChange={setFilterStage}>
          <SelectTrigger className="w-40 h-8 text-xs"><Filter className="h-3.5 w-3.5 mr-1.5" /><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stages</SelectItem>
            {PIPELINE_STAGES.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

          {loading && <div className="flex items-center justify-center h-40"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}

          {!loading && (
            <div className="overflow-x-auto pb-4">
              <div className="flex gap-3 min-w-max">
                {visibleStages.map((stage) => {
                  const leads = filtered[stage.id] ?? []
                  const stageValue = leads.reduce((sum, l) => sum + (l.value ?? 0), 0)
                  return (
                    <div key={stage.id} className="w-[270px] flex-shrink-0">
                      <Card className="h-full">
                        <CardHeader className="pb-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className={`h-3 w-3 rounded-full ${stage.color}`} />
                              <CardTitle className="text-sm font-medium">{stage.name}</CardTitle>
                            </div>
                            <Badge variant="secondary">{leads.length}</Badge>
                          </div>
                          <CardDescription className="text-xs">{formatCurrency(stageValue)} total</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3 max-h-[calc(100vh-370px)] overflow-y-auto">
                          {leads.length === 0 && <p className="text-xs text-muted-foreground text-center py-6">No leads</p>}
                          {leads.map((lead) => (
                            <Card key={lead.id} className="p-4 hover:shadow-md transition-shadow cursor-pointer" onClick={() => openEdit(lead)}>
                              <div className="space-y-3">
                                <div className="flex items-start justify-between">
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                                      <h3 className="font-semibold text-sm truncate">{lead.company}</h3>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                      <User className="h-3 w-3 shrink-0" /><span className="truncate">{lead.contact_name}</span>
                                    </div>
                                  </div>
                                  <div onClick={e => { e.stopPropagation(); handleDelete(lead) }}>
                                    <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive ml-2">
                                      <X className="h-3 w-3" />
                                    </Button>
                                  </div>
                                </div>
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-1 text-sm font-semibold text-green-600">
                                    <DollarSign className="h-4 w-4" />{formatCurrency(lead.value ?? 0)}
                                  </div>
                                  <Badge variant={lead.priority === "high" ? "destructive" : lead.priority === "medium" ? "warning" : "secondary"}>
                                    {lead.priority}
                                  </Badge>
                                </div>
                                {(lead.tags ?? []).length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {(lead.tags ?? []).slice(0, 3).map(tag => <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>)}
                                    {(lead.tags ?? []).length > 3 && <Badge variant="outline" className="text-xs">+{(lead.tags ?? []).length - 3}</Badge>}
                                  </div>
                                )}
                                {(lead.email || lead.phone) && (
                                  <div className="space-y-1 pt-2 border-t">
                                    {lead.email && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Mail className="h-3 w-3 shrink-0" /><span className="truncate">{lead.email}</span></div>}
                                    {lead.phone && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Phone className="h-3 w-3 shrink-0" />{lead.phone}</div>}
                                  </div>
                                )}
                                <div className="flex items-center justify-between pt-2 border-t text-xs text-muted-foreground">
                                  <div className="flex items-center gap-1"><Calendar className="h-3 w-3" />{formatDate(new Date(lead.created_at))}</div>
                                  <span>{lead.source}</span>
                                </div>
                                {lead.service_type && (
                                  <div className="flex items-center gap-1">
                                    <Badge variant="outline" className="text-xs bg-indigo-50 text-indigo-700 border-indigo-200 w-full justify-center">{lead.service_type}</Badge>
                                  </div>
                                )}
                                {lead.package_id && (() => {
                                  const pkg = packages.find(p => p.id === lead.package_id)
                                  return pkg ? (
                                    <div className="flex items-center gap-1">
                                      <Badge variant="outline" className="text-xs bg-amber-50 text-amber-700 border-amber-200 w-full justify-center">{pkg.name}</Badge>
                                    </div>
                                  ) : null
                                })()}
                                <div onClick={e => e.stopPropagation()}>
                                  <Select value={lead.stage} onValueChange={v => handleMoveStage(lead, v as LeadStage)}>
                                    <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                      {PIPELINE_STAGES.map(s => <SelectItem key={s.id} value={s.id} className="text-xs">{s.name}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>
                            </Card>
                          ))}
                          <Button variant="ghost" className="w-full" size="sm" onClick={() => openCreate(stage.id)}>
                            <Plus className="h-4 w-4 mr-2" />Add Lead
                          </Button>
                        </CardContent>
                      </Card>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editLead ? "Edit Lead" : "Add New Lead"}</DialogTitle>
            <DialogDescription>Fill in the lead details below.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label>Company <span className="text-destructive">*</span></Label>
              <Input value={form.company} onChange={e => setForm(f => ({ ...f, company: e.target.value }))} placeholder="Company name" />
            </div>
            <div className="grid gap-2">
              <Label>Contact Name <span className="text-destructive">*</span></Label>
              <Input value={form.contact_name} onChange={e => setForm(f => ({ ...f, contact_name: e.target.value }))} placeholder="Full name" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
              <div className="grid gap-2">
                <Label>Phone</Label>
                <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Deal Value</Label>
                <Input type="number" min="0" value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} placeholder="0" />
              </div>
              <div className="grid gap-2">
                <Label>Stage</Label>
                <Select value={form.stage} onValueChange={v => setForm(f => ({ ...f, stage: v as LeadStage }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{PIPELINE_STAGES.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Priority</Label>
                <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v as any }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{PRIORITIES.map(p => <SelectItem key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Source</Label>
                <Select value={form.source} onValueChange={v => setForm(f => ({ ...f, source: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select source" /></SelectTrigger>
                  <SelectContent>{SOURCES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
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
                          service_type: svc?.name ?? f.service_type,
                          value: svc ? String(svc.pricing_amount) : f.value,
                        }))
                      }}
                    >
                      <SelectTrigger><SelectValue placeholder="Select a service…" /></SelectTrigger>
                      <SelectContent>
                        {services.map(s => (
                          <SelectItem key={s.id} value={String(s.id)}>
                            {s.name}
                            <span className="ml-2 text-xs text-muted-foreground">
                              — {formatCurrency(s.pricing_amount)}/{s.pricing_type === "monthly" ? "mo" : "proj"}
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
                            `${p.name} (${formatCurrency(p.price)}/${p.duration === "monthly" ? "mo" : "proj"})`
                          ).join(" · ")}
                        </div>
                      ) : null
                    })()}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">No services available.</p>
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
                          service_type: pkg?.name ?? f.service_type,
                          value: pkg ? String(pkg.price) : f.value,
                        }))
                      }}
                    >
                      <SelectTrigger><SelectValue placeholder="Select a package…" /></SelectTrigger>
                      <SelectContent>
                        {packages.map(p => (
                          <SelectItem key={p.id} value={String(p.id)}>
                            {p.is_popular ? "⭐ " : ""}{p.name}
                            <span className="ml-2 text-xs text-muted-foreground">
                              — {formatCurrency(p.price)}/{p.duration === "monthly" ? "mo" : "proj"}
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
            <div className="grid gap-2">
              <Label>Tags <span className="text-xs text-muted-foreground">(comma separated)</span></Label>
              <Input value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} placeholder="SEO, PPC, Content" />
            </div>
            <div className="grid gap-2">
              <Label>Expected Close Date</Label>
              <Input type="date" value={form.expected_close_date} onChange={e => setForm(f => ({ ...f, expected_close_date: e.target.value }))} />
            </div>
            <div className="grid gap-2">
              <Label>Notes</Label>
              <Textarea rows={3} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || !form.company || !form.contact_name}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editLead ? "Save Changes" : "Create Lead"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
