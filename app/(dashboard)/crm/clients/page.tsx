"use client"

import { useEffect, useState, useCallback } from "react"
import Link from "next/link"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { appAlert, appConfirm } from "@/lib/app-dialog"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import {
  Building2, Plus, Search, Loader2, RefreshCw, Pencil, Trash2, Mail, Phone,
  Globe, MapPin, FileText, Receipt, X,
  ShieldCheck, Link2, Send, Copy, Check, KeyRound, Sparkles,
} from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { apiClient } from "@/lib/api-client"
import { crmServicesApi, crmPackagesApi, AdminService, AdminPackage } from "@/lib/crm-api"
import { formatCurrency, cn } from "@/lib/utils"
import { workContractsApi } from "@/lib/work-api"

const SOURCE_OPTIONS = ["Website", "Referral", "LinkedIn", "Cold Email", "Event", "Social Media", "Direct", "Other"]

// ─── Types ────────────────────────────────────────────────────────────────

interface CrmClient {
  id: number
  type: "lead" | "client"
  lead_id: number | null
  company_name: string
  contact_name: string | null
  email: string | null
  phone: string | null
  source: string | null
  service_type: string | null
  service_id: number | null
  package_id: number | null
  website: string | null
  industry: string | null
  country: string | null
  notes: string | null
  contracts_count: number
  invoices_count: number
  contracts: Array<{ id: number; title: string; status: string; value: number; contract_type: string }>
  created_at: string
  // portal
  has_account: boolean
  portal_active: boolean
  portal_expires_at: string | null
  telegram_connected: boolean
  telegram_chat_id: string | null
  user_id: number | null
}

const BLANK = {
  company_name: "", contact_name: "", email: "", phone: "",
  source: "", service_type: "", source_type: "service" as "service" | "package",
  service_id: "", package_id: "",
  type: "client" as "lead" | "client",
  website: "", industry: "", country: "", notes: "",
}

// ─── Form Modal ───────────────────────────────────────────────────────────

function ClientFormModal({ client, open, onClose, onSaved, existingClients }: {
  client: CrmClient | null; open: boolean; onClose: () => void; onSaved: () => void; existingClients: CrmClient[]
}) {
  const isEdit = !!client
  const [form, setForm] = useState({ ...BLANK })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [services, setServices] = useState<AdminService[]>([])
  const [packages, setPackages] = useState<AdminPackage[]>([])

  useEffect(() => { crmServicesApi.getAll().then(setServices).catch(() => {}) }, [])
  useEffect(() => { crmPackagesApi.getAll().then(setPackages).catch(() => {}) }, [])

  useEffect(() => {
    setForm(client ? {
      company_name: client.company_name,
      contact_name: client.contact_name ?? "",
      email: client.email ?? "",
      phone: client.phone ?? "",
      source: client.source ?? "",
      service_type: client.service_type ?? "",
      source_type: client.package_id ? "package" : "service",
      service_id: client.service_id ? String(client.service_id) : "",
      package_id: client.package_id ? String(client.package_id) : "",
      type: client.type ?? "client",
      website: client.website ?? "",
      industry: client.industry ?? "",
      country: client.country ?? "",
      notes: client.notes ?? "",
    } : { ...BLANK })
    setError(null)
  }, [client, open])

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))
  const normalizedName = form.company_name.trim().toLowerCase()
  const hasDuplicateName = !!normalizedName && existingClients.some(c =>
    c.company_name.trim().toLowerCase() === normalizedName && (!client || c.id !== client.id)
  )

  const handleSubmit = async () => {
    if (!form.company_name.trim())  { setError("Company name is required"); return }
    if (hasDuplicateName)           { setError("A client with this company name already exists"); return }
    if (!form.contact_name.trim())  { setError("Contact person is required"); return }
    if (!form.phone.trim())         { setError("Phone is required"); return }
    if (!form.source)               { setError("Source is required"); return }
    setSaving(true); setError(null)
    try {
      const payload = {
        company_name:  form.company_name.trim(),
        contact_name:  form.contact_name.trim(),
        email:         form.email.trim() || null,
        phone:         form.phone.trim(),
        source:        form.source,
        service_type:  form.service_type || null,
        service_id:    form.source_type === "service" && form.service_id && form.service_id !== "none" ? Number(form.service_id) : null,
        package_id:    form.source_type === "package" && form.package_id && form.package_id !== "none" ? Number(form.package_id) : null,
        type:          form.type,
        website:       form.website.trim() || null,
        industry:      form.industry.trim() || null,
        country:       form.country.trim() || null,
        notes:         form.notes.trim() || null,
      }
      if (isEdit && client) {
        await apiClient.request(`/crm/clients/${client.id}`, { method: "PUT", body: JSON.stringify(payload) })
      } else {
        await apiClient.request("/crm/clients", { method: "POST", body: JSON.stringify(payload) })
      }
      onSaved(); onClose()
    } catch (e: any) {
      setError(e?.message ?? "Failed to save client")
    } finally { setSaving(false) }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            {isEdit ? "Edit Client" : "Add New Client"}
          </DialogTitle>
          <DialogDescription>{isEdit ? "Update client information" : "Add a new CRM client record"}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {error && <p className="text-sm text-destructive bg-destructive/10 rounded px-3 py-2">{error}</p>}
          {/* Type */}
          <div className="space-y-1">
            <Label>Category <span className="text-destructive">*</span></Label>
            <Select value={form.type} onValueChange={v => set("type", v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="lead">Lead — prospect not yet won</SelectItem>
                <SelectItem value="client">Client — won / closed deal</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Company Name <span className="text-destructive">*</span></Label>
            <Input value={form.company_name} onChange={e => set("company_name", e.target.value)} placeholder="e.g. Acme Corp" />
            {hasDuplicateName && (
              <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-md px-2 py-1">
                A client with this name already exists. Open the existing record to update it.
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Contact Person <span className="text-destructive">*</span></Label>
              <Input value={form.contact_name} onChange={e => set("contact_name", e.target.value)} placeholder="Full name" />
            </div>
            <div className="space-y-1">
              <Label>Industry</Label>
              <Input value={form.industry} onChange={e => set("industry", e.target.value)} placeholder="e.g. Technology" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={e => set("email", e.target.value)} placeholder="client@company.com" />
            </div>
            <div className="space-y-1">
              <Label>Phone <span className="text-destructive">*</span></Label>
              <Input value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="+1 234 567 890" />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Source <span className="text-destructive">*</span></Label>
            <Select value={form.source} onValueChange={v => set("source", v)}>
              <SelectTrigger><SelectValue placeholder="How did you find this client?" /></SelectTrigger>
              <SelectContent>
                {SOURCE_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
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
                      setForm(f => ({ ...f, service_id: v, service_type: svc?.name ?? f.service_type }))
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
                      setForm(f => ({ ...f, package_id: v, service_type: pkg?.name ?? f.service_type }))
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
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Website</Label>
              <Input value={form.website} onChange={e => set("website", e.target.value)} placeholder="https://..." />
            </div>
            <div className="space-y-1">
              <Label>Country</Label>
              <Input value={form.country} onChange={e => set("country", e.target.value)} placeholder="e.g. USA" />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Notes</Label>
            <Textarea value={form.notes} onChange={e => set("notes", e.target.value)} rows={3} placeholder="Any notes about this client..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving || hasDuplicateName}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEdit ? "Save Changes" : "Add Client"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Portal Access Modal ─────────────────────────────────────────────────

function PortalAccessModal({ client, open, onClose, onRefresh }: {
  client: CrmClient; open: boolean; onClose: () => void; onRefresh: () => void
}) {
  // ── Invite link state
  const [inviteLoading, setInviteLoading] = useState(false)
  const [inviteResult, setInviteResult]   = useState<{ portal_url: string; token: string; expires_at: string } | null>(null)
  const [inviteError, setInviteError]     = useState<string | null>(null)
  const [copied, setCopied]               = useState<"portal" | "telegram" | null>(null)

  // ── Credential state
  const [credEmail, setCredEmail]       = useState(client.email ?? "")
  const [credName,  setCredName]        = useState(client.contact_name ?? client.company_name)
  const [credPwd,   setCredPwd]         = useState("")
  const [credLoading,setCredLoading]    = useState(false)
  const [credResult, setCredResult]     = useState<{ username: string; plain_password: string } | null>(null)
  const [credError,  setCredError]      = useState<string | null>(null)
  const [credCopied, setCredCopied]     = useState<"user" | "pass" | null>(null)
  const [showCreds,  setShowCreds]      = useState(false)

  useEffect(() => {
    if (!open) {
      setInviteResult(null); setInviteError(null); setCopied(null)
      setCredResult(null); setCredError(null); setCredPwd(""); setShowCreds(false)
    } else {
      setCredEmail(client.email ?? "")
      setCredName(client.contact_name ?? client.company_name)
    }
  }, [open, client])

  const telegramBotUsername = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? ""
  const telegramLink = inviteResult && telegramBotUsername
    ? `https://t.me/${telegramBotUsername}?start=${inviteResult.token}`
    : null

  const handleGenerateInvite = async () => {
    setInviteLoading(true); setInviteError(null)
    try {
      const res = await workContractsApi.generateClientInvite(client.id)
      if (res.success) { setInviteResult(res); onRefresh() }
      else setInviteError("Failed to generate invite link.")
    } catch { setInviteError("Failed to generate invite link.") }
    finally { setInviteLoading(false) }
  }

  const handleSetPassword = async () => {
    setCredLoading(true); setCredError(null); setCredResult(null)
    try {
      const res = await workContractsApi.resetClientPassword(client.id, {
        email:    credEmail  || undefined,
        name:     credName   || undefined,
        password: credPwd    || undefined,
      })
      if (res.success) { setCredResult({ username: res.username, plain_password: res.plain_password }); onRefresh() }
      else setCredError("Failed to update credentials.")
    } catch { setCredError("Failed to update credentials.") }
    finally { setCredLoading(false) }
  }

  const copy = async (text: string, key: "portal" | "telegram") => {
    await navigator.clipboard.writeText(text).catch(() => {})
    setCopied(key); setTimeout(() => setCopied(null), 2000)
  }
  const copyCred = async (text: string, key: "user" | "pass") => {
    await navigator.clipboard.writeText(text).catch(() => {})
    setCredCopied(key); setTimeout(() => setCredCopied(null), 2000)
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Client Portal Access
          </DialogTitle>
          <DialogDescription>
            Manage login credentials and access links for <strong>{client.company_name}</strong>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">

          {/* ── Status strip ── */}
          <div className="grid grid-cols-2 gap-2">
            <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
              client.portal_active ? "bg-emerald-50 border-emerald-200" : "bg-gray-50"
            }`}>
              <div className={`w-2 h-2 rounded-full ${
                client.portal_active ? "bg-emerald-500" : "bg-gray-300"
              }`} />
              <div>
                <p className="text-xs font-medium">{client.portal_active ? "Portal Active" : "Portal Inactive"}</p>
                {client.portal_active && client.portal_expires_at && (
                  <p className="text-[10px] text-gray-400">Expires {new Date(client.portal_expires_at).toLocaleDateString()}</p>
                )}
              </div>
            </div>
            <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
              client.telegram_connected ? "bg-blue-50 border-blue-200" : "bg-gray-50"
            }`}>
              <div className={`w-2 h-2 rounded-full ${
                client.telegram_connected ? "bg-blue-500" : "bg-gray-300"
              }`} />
              <div>
                <p className="text-xs font-medium">{client.telegram_connected ? "Telegram Connected" : "No Telegram"}</p>
                {client.has_account && (
                  <p className="text-[10px] text-gray-400">Account created</p>
                )}
              </div>
            </div>
          </div>

          {!client.email && (
            <div className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
              ⚠️ No email on file — add an email first to create a login account.
            </div>
          )}
          {client.email && (
            <p className="text-xs text-gray-500 flex items-center gap-1.5">
              <Mail className="h-3 w-3" />
              Login username: <span className="font-medium text-gray-800">{client.email}</span>
            </p>
          )}

          {inviteError && <p className="text-sm text-destructive">{inviteError}</p>}

          {/* ── Generated invite link result ── */}
          {inviteResult && (
            <div className="space-y-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200">
              <p className="text-xs font-semibold text-emerald-800">✓ Link generated — send to client:</p>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500 shrink-0 w-16">Web link:</span>
                  <input readOnly value={inviteResult.portal_url}
                    className="flex-1 text-xs bg-white border rounded px-2 py-1 font-mono truncate" />
                  <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0"
                    onClick={() => copy(inviteResult.portal_url, "portal")}>
                    {copied === "portal" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  </Button>
                </div>
                {telegramLink && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500 shrink-0 w-16">Telegram:</span>
                    <input readOnly value={telegramLink}
                      className="flex-1 text-xs bg-white border rounded px-2 py-1 font-mono truncate" />
                    <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0"
                      onClick={() => copy(telegramLink, "telegram")}>
                      {copied === "telegram" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    </Button>
                    <a href={telegramLink} target="_blank" rel="noopener noreferrer">
                      <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0">
                        <Send className="h-3 w-3 text-blue-600" />
                      </Button>
                    </a>
                  </div>
                )}
              </div>
              <p className="text-[10px] text-emerald-700">Valid for 90 days · Link expires {new Date(inviteResult.expires_at).toLocaleDateString()}</p>
            </div>
          )}

          {/* ── Generate invite button ── */}
          <Button
            onClick={handleGenerateInvite}
            disabled={inviteLoading || !client.email}
            className="w-full"
            variant={inviteResult ? "outline" : "default"}
          >
            {inviteLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            <Link2 className="mr-2 h-4 w-4" />
            {inviteResult ? "Regenerate Magic Link" : "Generate Magic Link (90 days)"}
          </Button>

          {/* ── Set / Reset password section ── */}
          <div className="border rounded-lg overflow-hidden">
            <button
              type="button"
              className="w-full flex items-center justify-between px-3 py-2.5 bg-gray-50 hover:bg-gray-100 text-sm font-medium text-gray-700 transition-colors"
              onClick={() => setShowCreds(v => !v)}
            >
              <span className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-gray-500" />
                {client.has_account ? "Change Username / Password" : "Create Login Account"}
              </span>
              <span className="text-gray-400 text-xs">{showCreds ? "▲" : "▼"}</span>
            </button>

            {showCreds && (
              <div className="px-3 py-3 space-y-3 border-t bg-white">
                <p className="text-xs text-gray-500">
                  {client.has_account
                    ? "Update the client's login email or set a new password."
                    : "Create a username (email) and password for this client to log in at /client-portal."}
                </p>

                <div className="space-y-1">
                  <Label className="text-xs">Username / Email</Label>
                  <Input
                    value={credEmail}
                    onChange={e => setCredEmail(e.target.value)}
                    placeholder={client.email ?? "client@example.com"}
                    className="h-8 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Display Name</Label>
                  <Input
                    value={credName}
                    onChange={e => setCredName(e.target.value)}
                    placeholder={client.contact_name ?? client.company_name}
                    className="h-8 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">
                    Password
                    <span className="text-gray-400 font-normal ml-1">(leave blank to auto-generate)</span>
                  </Label>
                  <Input
                    type="password"
                    value={credPwd}
                    onChange={e => setCredPwd(e.target.value)}
                    placeholder="Min. 6 characters or leave blank"
                    className="h-8 text-sm"
                  />
                </div>

                {credError && <p className="text-xs text-destructive">{credError}</p>}

                {credResult && (
                  <div className="rounded-md bg-emerald-50 border border-emerald-200 p-3 space-y-2">
                    <p className="text-xs font-semibold text-emerald-800">✓ Credentials ready — share with client:</p>
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-500 w-20 shrink-0">Username:</span>
                        <code className="text-xs bg-white border rounded px-2 py-0.5 flex-1 truncate">{credResult.username}</code>
                        <Button size="icon" variant="ghost" className="h-6 w-6 shrink-0"
                          onClick={() => copyCred(credResult.username, "user")}>
                          {credCopied === "user" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                        </Button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-500 w-20 shrink-0">Password:</span>
                        <code className="text-xs bg-white border rounded px-2 py-0.5 flex-1 font-bold text-primary">{credResult.plain_password}</code>
                        <Button size="icon" variant="ghost" className="h-6 w-6 shrink-0"
                          onClick={() => copyCred(credResult.plain_password, "pass")}>
                          {credCopied === "pass" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                        </Button>
                      </div>
                    </div>
                    <p className="text-[10px] text-emerald-700">⚠️ Password shown once — copy it now before closing.</p>
                  </div>
                )}

                <Button
                  size="sm"
                  className="w-full"
                  disabled={credLoading || !credEmail.trim()}
                  onClick={handleSetPassword}
                >
                  {credLoading && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                  <KeyRound className="mr-2 h-3.5 w-3.5" />
                  {credResult ? "Update Again" : client.has_account ? "Update Credentials" : "Create Account"}
                </Button>
              </div>
            )}
          </div>

          {/* Portal URL hint */}
          <p className="text-[11px] text-gray-400 text-center">
            Client portal URL:{" "}
            <a href="/client-portal" target="_blank" className="underline text-primary">
              {typeof window !== "undefined" ? window.location.origin : ""}/client-portal
            </a>
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────

export default function CrmClientsPage() {
  const [clients, setClients]   = useState<CrmClient[]>([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState<string | null>(null)
  const [search, setSearch]     = useState("")
  const [typeFilter, setTypeFilter] = useState<"all" | "lead" | "client">("all")
  const [sortBy, setSortBy] = useState<"recent" | "name" | "contracts" | "invoices">("recent")
  const [viewMode, setViewMode] = useState<"cards" | "list">("list")
  const [packages, setPackages] = useState<AdminPackage[]>([])
  const [modalOpen, setModalOpen]       = useState(false)
  const [editClient, setEditClient]     = useState<CrmClient | null>(null)
  const [portalClient, setPortalClient] = useState<CrmClient | null>(null)

  useEffect(() => { crmPackagesApi.getAll().then(setPackages).catch(() => {}) }, [])

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const params = new URLSearchParams()
      if (search) params.set("search", search)
      if (typeFilter !== "all") params.set("type", typeFilter)
      const qs = params.toString() ? `?${params.toString()}` : ""
      const res: any = await apiClient.request(`/crm/clients${qs}`)
      setClients(res.data ?? [])
    } catch (e: any) { setError(e?.message ?? "Failed to load clients") }
    finally { setLoading(false) }
  }, [search, typeFilter])

  useEffect(() => { load() }, [load])
  useAutoRefresh(load, 30_000)

  const openCreate = () => { setEditClient(null); setModalOpen(true) }
  const openEdit   = (c: CrmClient) => { setEditClient(c); setModalOpen(true) }

  const handleDelete = async (c: CrmClient) => {
    if (!(await appConfirm(`Delete "${c.company_name}"? This cannot be undone.`))) return
    try {
      await apiClient.request(`/crm/clients/${c.id}`, { method: "DELETE" })
      await load()
    } catch (e: any) { await appAlert(e?.message ?? "Failed to delete") }
  }

  const totalContracts = clients.reduce((s, c) => s + c.contracts_count, 0)
  const totalInvoices  = clients.reduce((s, c) => s + c.invoices_count, 0)
  const leadsCount   = clients.filter(c => c.type === "lead").length
  const clientsCount = clients.filter(c => c.type === "client").length
  const visibleClients = [...clients].sort((a, b) => {
    if (sortBy === "name") return a.company_name.localeCompare(b.company_name)
    if (sortBy === "contracts") return b.contracts_count - a.contracts_count
    if (sortBy === "invoices") return b.invoices_count - a.invoices_count
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  })

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-[15px] font-bold tracking-tight text-foreground leading-none">
                Clients Directory
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
                {clients.length} Accounts
              </span>
            </div>
            <p className="text-[10.5px] text-muted-foreground mt-0.5 leading-tight">
              Manage enterprise clients, leads, contact channels, and client portal authentication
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
            <span>Add Client</span>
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
          { label: "Total Accounts", value: String(clients.length), sub: "Directory Total" },
          { label: "Corporate Clients", value: String(clientsCount), sub: "Active Retainers" },
          { label: "Active Leads", value: String(leadsCount), sub: "In Pipeline" },
          { label: "Total Contracts", value: String(totalContracts), sub: "Agreements" },
          { label: "Total Invoices", value: String(totalInvoices), sub: "Ledger Entries" },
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
          {/* Controls */}
          <Card className="border-slate-200/80 shadow-sm">
            <CardContent className="pt-3 pb-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative max-w-sm w-full">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search clients…"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="pl-9 h-9"
                  />
                  {search && (
                    <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="flex rounded-lg border bg-background overflow-hidden text-sm">
                  {(["all", "lead", "client"] as const).map(t => (
                    <button
                      key={t}
                      onClick={() => setTypeFilter(t)}
                      className={`px-4 py-1.5 font-medium transition-colors ${
                        typeFilter === t
                          ? t === "lead" ? "bg-cyan-600 text-white" : t === "client" ? "bg-emerald-600 text-white" : "bg-slate-900 text-white"
                          : "bg-transparent hover:bg-muted text-muted-foreground"
                      }`}
                    >
                      {t === "all" ? "All" : t === "lead" ? "Leads" : "Clients"}
                    </button>
                  ))}
                </div>

                <Select value={sortBy} onValueChange={(v: "recent" | "name" | "contracts" | "invoices") => setSortBy(v)}>
                  <SelectTrigger className="w-[180px] h-9">
                    <SelectValue placeholder="Sort" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="recent">Sort: Recently Added</SelectItem>
                    <SelectItem value="name">Sort: Company Name</SelectItem>
                    <SelectItem value="contracts">Sort: Most Contracts</SelectItem>
                    <SelectItem value="invoices">Sort: Most Invoices</SelectItem>
                  </SelectContent>
                </Select>

                <div className="ml-auto flex rounded-lg border overflow-hidden">
                  <button
                    onClick={() => setViewMode("cards")}
                    className={`px-3 py-1.5 text-sm font-medium ${viewMode === "cards" ? "bg-slate-900 text-white" : "bg-background text-muted-foreground hover:bg-muted"}`}
                  >
                    Cards
                  </button>
                  <button
                    onClick={() => setViewMode("list")}
                    className={`px-3 py-1.5 text-sm font-medium ${viewMode === "list" ? "bg-slate-900 text-white" : "bg-background text-muted-foreground hover:bg-muted"}`}
                  >
                    List
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded-md border bg-slate-50 px-2 py-1 text-slate-600">{visibleClients.length} shown</span>
                  <span className="rounded-md border bg-slate-50 px-2 py-1 text-slate-600">{totalContracts} contracts</span>
                  <span className="rounded-md border bg-slate-50 px-2 py-1 text-slate-600">{totalInvoices} invoices</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Error */}
          {error && (
            <div className="p-4 rounded-lg bg-destructive/10 border border-destructive text-destructive text-sm">{error}</div>
          )}

          {/* Loading */}
          {loading && (
            <div className="flex justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          )}

          {/* Empty */}
          {!loading && clients.length === 0 && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <Building2 className="h-14 w-14 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-1">No clients yet</h3>
              <p className="text-sm text-muted-foreground mb-4">Add your first CRM client to link contracts and invoices.</p>
              <Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" />Add Client</Button>
            </div>
          )}

          {/* Client grid */}
          {!loading && clients.length > 0 && viewMode === "cards" && (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {visibleClients.map(client => (
                <Card
                  key={client.id}
                  className={`hover:shadow-md transition-shadow border-l-4 ${
                    client.type === "client" ? "border-l-emerald-500" : "border-l-cyan-500"
                  } bg-white`}
                >
                  <CardHeader className="pb-2 px-4 pt-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-slate-900 to-slate-700 flex items-center justify-center text-white font-bold text-xs shrink-0">
                          {client.company_name.substring(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <CardTitle className="text-base leading-tight truncate">{client.company_name}</CardTitle>
                            <Badge className={`text-[11px] shrink-0 ${
                              client.type === "client"
                                ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100"
                                : "bg-cyan-100 text-cyan-700 hover:bg-cyan-100"
                            }`}>
                              {client.type === "client" ? "Client" : "Lead"}
                            </Badge>
                          </div>
                          {client.contact_name && (
                            <p className="text-xs text-muted-foreground truncate">{client.contact_name}</p>
                          )}
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {client.industry && (
                              <Badge variant="outline" className="text-[11px] bg-slate-50 text-slate-700 border-slate-200">{client.industry}</Badge>
                            )}
                            {client.source && (
                              <Badge className="text-[11px] bg-slate-100 text-slate-700 hover:bg-slate-100">{client.source}</Badge>
                            )}
                            {client.service_type && (
                              <Badge className="text-[11px] bg-teal-100 text-teal-700 hover:bg-teal-100">{client.service_type}</Badge>
                            )}
                            {client.package_id && (() => {
                              const pkg = packages.find(p => p.id === client.package_id)
                              return pkg ? (
                                <Badge className="text-[11px] bg-teal-50 text-teal-700 hover:bg-teal-50 border border-teal-200">{pkg.name}</Badge>
                              ) : null
                            })()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost" size="icon" className={`h-8 w-8 ${
                            client.portal_active ? "text-emerald-600" : client.has_account ? "text-cyan-600" : "text-gray-400"
                          }`}
                          title="Manage Portal Access"
                          onClick={() => setPortalClient(client)}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(client)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => handleDelete(client)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 px-4 pb-3">
                    {/* Contact details */}
                    <div className="grid grid-cols-1 gap-1.5 text-xs">
                      {client.email && (
                        <a href={`mailto:${client.email}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
                          <Mail className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{client.email}</span>
                        </a>
                      )}
                      {client.phone && (
                        <a href={`tel:${client.phone}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
                          <Phone className="h-3.5 w-3.5 shrink-0" />
                          <span>{client.phone}</span>
                        </a>
                      )}
                      {client.website && (
                        <a href={client.website} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
                          <Globe className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{client.website.replace(/^https?:\/\//, "")}</span>
                        </a>
                      )}
                      {client.country && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span>{client.country}</span>
                        </div>
                      )}
                    </div>

                    {/* Stats row */}
                    <div className="flex flex-wrap gap-2 pt-2 border-t">
                      <Link href="/crm/contracts" className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-cyan-700 transition-colors">
                        <FileText className="h-3.5 w-3.5" />
                        <span>{client.contracts_count} contract{client.contracts_count !== 1 ? "s" : ""}</span>
                      </Link>
                      <Link href="/crm/billing" className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-emerald-700 transition-colors">
                        <Receipt className="h-3.5 w-3.5" />
                        <span>{client.invoices_count} invoice{client.invoices_count !== 1 ? "s" : ""}</span>
                      </Link>
                      {/* Portal access status badges */}
                      {client.portal_active && (
                        <span className="flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                          <ShieldCheck className="h-3 w-3" />Portal
                        </span>
                      )}
                      {client.telegram_connected && (
                        <span className="flex items-center gap-1 text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5">
                          <Send className="h-3 w-3" />Telegram
                        </span>
                      )}
                    </div>

                    {/* Notes */}
                    {client.notes && (
                      <p className="text-xs text-muted-foreground bg-slate-50 rounded px-2.5 py-1.5 line-clamp-1 border border-slate-200">
                        {client.notes}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {!loading && clients.length > 0 && viewMode === "list" && (
            <Card className="border-slate-200/80">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50/80 border-b">
                      <tr>
                        <th className="text-left font-semibold px-3 py-2.5">Company</th>
                        <th className="text-left font-semibold px-3 py-2.5">Contact</th>
                        <th className="text-left font-semibold px-3 py-2.5">Service</th>
                        <th className="text-left font-semibold px-3 py-2.5">Pipeline</th>
                        <th className="text-left font-semibold px-3 py-2.5">Portal</th>
                        <th className="text-right font-semibold px-3 py-2.5">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleClients.map(client => (
                        <tr key={client.id} className="border-b last:border-b-0 hover:bg-slate-50/60">
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-[11px] font-semibold text-white">
                                {client.company_name.substring(0, 2).toUpperCase()}
                              </span>
                              <div>
                                <p className="font-medium leading-tight">{client.company_name}</p>
                                <p className="text-[11px] text-muted-foreground flex items-center gap-1"><Sparkles className="h-3 w-3" />{client.source || "Direct"}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-[13px]">{client.contact_name || "-"}</p>
                            {client.email && <p className="text-[11px] text-muted-foreground truncate max-w-[220px]">{client.email}</p>}
                            {client.phone && <p className="text-[11px] text-muted-foreground">{client.phone}</p>}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap gap-1">
                              <Badge className={client.type === "client" ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100" : "bg-cyan-100 text-cyan-700 hover:bg-cyan-100"}>
                                {client.type === "client" ? "Client" : "Lead"}
                              </Badge>
                              {client.service_type && <Badge className="bg-teal-100 text-teal-700 hover:bg-teal-100">{client.service_type}</Badge>}
                              {client.country && <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200">{client.country}</Badge>}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-3 text-xs">
                              <Link href="/crm/contracts" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
                                <FileText className="h-3 w-3" />{client.contracts_count}
                              </Link>
                              <Link href="/crm/billing" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
                                <Receipt className="h-3 w-3" />{client.invoices_count}
                              </Link>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            {client.portal_active ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-700 border border-emerald-200">
                                <ShieldCheck className="h-3 w-3" />Active
                              </span>
                            ) : client.has_account ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-cyan-50 px-2 py-1 text-xs text-cyan-700 border border-cyan-200">
                                <ShieldCheck className="h-3 w-3" />Account
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600 border">Not setup</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost" size="icon" className={`h-7 w-7 ${
                                  client.portal_active ? "text-emerald-600" : client.has_account ? "text-cyan-600" : "text-gray-400"
                                }`}
                                title="Manage Portal Access"
                                onClick={() => setPortalClient(client)}
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(client)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleDelete(client)}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

      <ClientFormModal
        client={editClient}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={load}
        existingClients={clients}
      />

      {portalClient && (
        <PortalAccessModal
          client={portalClient}
          open={!!portalClient}
          onClose={() => setPortalClient(null)}
          onRefresh={load}
        />
      )}
    </div>
  )
}
