"use client"

import { useState, useEffect, useCallback } from "react"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import {
  Loader2, Building2, Mail, Phone, Globe, MapPin, Briefcase, Package,
  Link2, KeyRound, CheckCircle2, XCircle, Copy, ExternalLink, Edit2,
  FileText, Receipt, AlertCircle, User, RefreshCw,
} from "lucide-react"
import { crmClientsApi, CrmClient } from "@/lib/crm-api"
import { usersApi } from "@/lib/admin-api"
import { formatDate } from "@/lib/utils"

// ─── Types ────────────────────────────────────────────────────────────────────

interface ClientFormModalProps {
  open: boolean
  onClose: () => void
  /** In view/edit mode, the system user id */
  userId?: number | null
  mode: "add" | "view" | "edit"
  onSuccess: () => void
}

const SOURCES = ['Website', 'Referral', 'LinkedIn', 'Cold Email', 'Event', 'Social Media', 'Direct', 'Other']

// ─── Helpers ──────────────────────────────────────────────────────────────────

function initials(name: string) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800) }}
      className="ml-1.5 text-muted-foreground hover:text-foreground transition-colors"
      title="Copy"
    >
      {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  )
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | null | undefined }) {
  if (!value) return null
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 text-muted-foreground flex-shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium break-all">{value}</p>
      </div>
    </div>
  )
}

// ─── Main Modal ───────────────────────────────────────────────────────────────

export function ClientFormModal({ open, onClose, userId, mode: initialMode, onSuccess }: ClientFormModalProps) {
  const [mode, setMode]               = useState(initialMode)
  const [crmClient, setCrmClient]     = useState<CrmClient | null>(null)
  const [userInfo, setUserInfo]       = useState<any>(null)
  const [fetching, setFetching]       = useState(false)
  const [saving, setSaving]           = useState(false)
  const [error, setError]             = useState<string | null>(null)

  // invite / password state
  const [inviteResult, setInviteResult]   = useState<{ url: string; token: string; expires_at: string } | null>(null)
  const [genLoading, setGenLoading]       = useState(false)
  const [pwdOpen, setPwdOpen]             = useState(false)
  const [pwdLoading, setPwdLoading]       = useState(false)
  const [pwdResult, setPwdResult]         = useState<{ username: string; plain_password: string } | null>(null)
  const [pwdForm, setPwdForm]             = useState({ email: '', name: '', password: '' })

  // add / edit form
  const [form, setForm] = useState({
    company_name: '', contact_name: '', email: '', phone: '', source: '',
    service_type: '', website: '', industry: '', country: '', notes: '',
  })
  const [tempPassword, setTempPassword] = useState<string | null>(null)
  const [formErrors, setFormErrors]     = useState<Record<string, string>>({})

  // ── Fetch on open ────────────────────────────────────────────────────────
  const fetchClient = useCallback(async () => {
    if (!userId) return
    setFetching(true)
    setError(null)
    try {
      const [crmRes, userRes] = await Promise.all([
        crmClientsApi.getAll({ user_id: userId }),
        usersApi.getById(userId),
      ])
      const crm = crmRes[0] ?? null
      setCrmClient(crm)
      setUserInfo(userRes?.success ? userRes.data : null)
      if (crm) {
        setForm({
          company_name: crm.company_name,
          contact_name: crm.contact_name,
          email: crm.email ?? '',
          phone: crm.phone,
          source: crm.source,
          service_type: crm.service_type ?? '',
          website: crm.website ?? '',
          industry: crm.industry ?? '',
          country: crm.country ?? '',
          notes: crm.notes ?? '',
        })
        setPwdForm(f => ({ ...f, email: crm.email ?? '', name: crm.contact_name }))
      }
    } catch (e: any) {
      setError('Failed to load client information.')
    } finally {
      setFetching(false)
    }
  }, [userId])

  useEffect(() => {
    if (open) {
      setMode(initialMode)
      setError(null)
      setTempPassword(null)
      setInviteResult(null)
      setPwdResult(null)
      setPwdOpen(false)
      setFormErrors({})
      if (initialMode !== 'add') {
        fetchClient()
      } else {
        setCrmClient(null)
        setUserInfo(null)
        setForm({ company_name: '', contact_name: '', email: '', phone: '', source: '', service_type: '', website: '', industry: '', country: '', notes: '' })
      }
    }
  }, [open, initialMode, fetchClient])

  // ── Helpers ──────────────────────────────────────────────────────────────
  const set = (k: keyof typeof form, v: string) => setForm(f => ({ ...f, [k]: v }))
  const fe = (k: string, msg: string) => setFormErrors(e => ({ ...e, [k]: msg }))

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!form.company_name.trim()) errs.company_name = 'Required'
    if (!form.contact_name.trim()) errs.contact_name = 'Required'
    if (!form.phone.trim())        errs.phone        = 'Required'
    if (!form.source)              errs.source       = 'Required'
    setFormErrors(errs)
    return Object.keys(errs).length === 0
  }

  // ── Actions ──────────────────────────────────────────────────────────────
  const handleSubmitAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setSaving(true)
    setError(null)
    try {
      const res = await crmClientsApi.create({ ...form, type: 'client' })
      setTempPassword(res.temp_password ?? null)
      onSuccess()
      if (!res.temp_password) onClose()
    } catch (e: any) {
      setError(e.message || 'Failed to create client.')
    } finally {
      setSaving(false)
    }
  }

  const handleSubmitEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate() || !crmClient) return
    setSaving(true)
    setError(null)
    try {
      await crmClientsApi.update(crmClient.id, form)
      onSuccess()
      setMode('view')
      fetchClient()
    } catch (e: any) {
      setError(e.message || 'Failed to save changes.')
    } finally {
      setSaving(false)
    }
  }

  const handleGenerateInvite = async () => {
    if (!crmClient) return
    setGenLoading(true)
    setError(null)
    try {
      const res = await crmClientsApi.generateInvite(crmClient.id)
      setInviteResult({ url: res.portal_url, token: res.token, expires_at: res.expires_at })
      fetchClient() // refresh portal_active state
    } catch (e: any) {
      setError('Failed to generate magic link.')
    } finally {
      setGenLoading(false)
    }
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!crmClient) return
    setPwdLoading(true)
    setError(null)
    try {
      const res = await crmClientsApi.resetPassword(crmClient.id, {
        email: pwdForm.email || undefined,
        name: pwdForm.name || undefined,
        password: pwdForm.password || undefined,
      })
      setPwdResult({ username: res.username, plain_password: res.plain_password })
      fetchClient()
    } catch (e: any) {
      setError(e.message || 'Failed to update credentials.')
    } finally {
      setPwdLoading(false)
    }
  }

  const handleToggleActive = async () => {
    if (!userInfo) return
    try {
      await usersApi.update(userInfo.id, { is_active: !userInfo.is_active })
      fetchClient()
    } catch {}
  }

  // ── Render helpers ────────────────────────────────────────────────────────
  const title = mode === 'add' ? 'Add New Client' : mode === 'edit' ? 'Edit Client' : (crmClient?.company_name ?? 'Client Details')

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-0">

        {/* ── Header ─────────────────────────────────────────────────── */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-950/20 dark:to-pink-950/20 rounded-t-lg">
          <div className="flex items-start gap-4">
            {mode !== 'add' && (
              <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-bold text-lg flex-shrink-0 shadow-md">
                {crmClient ? initials(crmClient.contact_name) : '?'}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <DialogTitle className="text-xl font-bold truncate">{title}</DialogTitle>
                {mode === 'view' && crmClient && (
                  <Badge className="bg-purple-100 text-purple-700 border-0 text-xs">Client</Badge>
                )}
              </div>
              {mode === 'view' && crmClient && (
                <p className="text-sm text-muted-foreground mt-0.5 truncate">{crmClient.contact_name} · {crmClient.email}</p>
              )}
            </div>
            {mode === 'view' && crmClient && (
              <div className="flex items-center gap-2 flex-shrink-0">
                <Button variant="outline" size="sm" onClick={() => setMode('edit')}>
                  <Edit2 className="h-3.5 w-3.5 mr-1.5" />Edit
                </Button>
                <a href="/crm/clients" target="_blank" rel="noopener noreferrer">
                  <Button variant="ghost" size="sm">
                    <ExternalLink className="h-3.5 w-3.5 mr-1.5" />CRM
                  </Button>
                </a>
              </div>
            )}
          </div>
        </DialogHeader>

        {/* ── Error ──────────────────────────────────────────────────── */}
        {error && (
          <div className="mx-6 mt-4 flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {/* ── Loading ────────────────────────────────────────────────── */}
        {fetching && (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
          </div>
        )}

        {/* ════════════════ ADD MODE ════════════════════════════════════ */}
        {!fetching && mode === 'add' && !tempPassword && (
          <form onSubmit={handleSubmitAdd} className="p-6 space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Company Name <span className="text-destructive">*</span></Label>
                <Input value={form.company_name} onChange={e => set('company_name', e.target.value)} placeholder="BG Digital Agency" />
                {formErrors.company_name && <p className="text-xs text-destructive">{formErrors.company_name}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Contact Name <span className="text-destructive">*</span></Label>
                <Input value={form.contact_name} onChange={e => set('contact_name', e.target.value)} placeholder="John Smith" />
                {formErrors.contact_name && <p className="text-xs text-destructive">{formErrors.contact_name}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Email <span className="text-muted-foreground text-xs">(for portal login)</span></Label>
                <Input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="john@company.com" />
              </div>
              <div className="space-y-1.5">
                <Label>Phone <span className="text-destructive">*</span></Label>
                <Input value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+66 81 234 5678" />
                {formErrors.phone && <p className="text-xs text-destructive">{formErrors.phone}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Source <span className="text-destructive">*</span></Label>
                <select
                  value={form.source}
                  onChange={e => set('source', e.target.value)}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Select source…</option>
                  {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                {formErrors.source && <p className="text-xs text-destructive">{formErrors.source}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Service Type</Label>
                <Input value={form.service_type} onChange={e => set('service_type', e.target.value)} placeholder="Social Media, SEO…" />
              </div>
              <div className="space-y-1.5">
                <Label>Industry</Label>
                <Input value={form.industry} onChange={e => set('industry', e.target.value)} placeholder="Marketing, Retail…" />
              </div>
              <div className="space-y-1.5">
                <Label>Country</Label>
                <Input value={form.country} onChange={e => set('country', e.target.value)} placeholder="Thailand" />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Website</Label>
                <Input value={form.website} onChange={e => set('website', e.target.value)} placeholder="https://company.com" />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Notes</Label>
                <textarea
                  value={form.notes}
                  onChange={e => set('notes', e.target.value)}
                  rows={3}
                  placeholder="Additional notes…"
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground bg-muted/50 rounded-md px-3 py-2">
              If an email is provided, a portal login account will be created automatically with a temporary password.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Create Client
              </Button>
            </div>
          </form>
        )}

        {/* Temp password display after add */}
        {!fetching && mode === 'add' && tempPassword && (
          <div className="p-6 space-y-4">
            <div className="rounded-lg border border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-900 p-4">
              <div className="flex items-center gap-2 text-green-700 dark:text-green-400 font-semibold mb-2">
                <CheckCircle2 className="h-5 w-5" />
                Client account created!
              </div>
              <p className="text-sm text-muted-foreground mb-3">Share these credentials with the client — the password is only shown once.</p>
              <div className="space-y-2">
                <div className="flex items-center gap-2 bg-background rounded border px-3 py-2 text-sm">
                  <span className="text-muted-foreground w-20 flex-shrink-0">Login:</span>
                  <span className="font-mono">{form.email}</span>
                  <CopyButton text={form.email} />
                </div>
                <div className="flex items-center gap-2 bg-background rounded border px-3 py-2 text-sm">
                  <span className="text-muted-foreground w-20 flex-shrink-0">Password:</span>
                  <span className="font-mono font-bold">{tempPassword}</span>
                  <CopyButton text={tempPassword} />
                </div>
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={onClose}>Done</Button>
            </div>
          </div>
        )}

        {/* ════════════════ EDIT MODE ════════════════════════════════════ */}
        {!fetching && mode === 'edit' && crmClient && (
          <form onSubmit={handleSubmitEdit} className="p-6 space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Company Name <span className="text-destructive">*</span></Label>
                <Input value={form.company_name} onChange={e => set('company_name', e.target.value)} />
                {formErrors.company_name && <p className="text-xs text-destructive">{formErrors.company_name}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Contact Name <span className="text-destructive">*</span></Label>
                <Input value={form.contact_name} onChange={e => set('contact_name', e.target.value)} />
                {formErrors.contact_name && <p className="text-xs text-destructive">{formErrors.contact_name}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={e => set('email', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Phone <span className="text-destructive">*</span></Label>
                <Input value={form.phone} onChange={e => set('phone', e.target.value)} />
                {formErrors.phone && <p className="text-xs text-destructive">{formErrors.phone}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Source <span className="text-destructive">*</span></Label>
                <select
                  value={form.source}
                  onChange={e => set('source', e.target.value)}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Select…</option>
                  {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Service Type</Label>
                <Input value={form.service_type} onChange={e => set('service_type', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Industry</Label>
                <Input value={form.industry} onChange={e => set('industry', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Country</Label>
                <Input value={form.country} onChange={e => set('country', e.target.value)} />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Website</Label>
                <Input value={form.website} onChange={e => set('website', e.target.value)} />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Notes</Label>
                <textarea
                  value={form.notes}
                  onChange={e => set('notes', e.target.value)}
                  rows={3}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                />
              </div>
            </div>
            <div className="flex justify-between pt-2">
              <Button type="button" variant="outline" onClick={() => setMode('view')}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Save Changes
              </Button>
            </div>
          </form>
        )}

        {/* ════════════════ VIEW MODE ════════════════════════════════════ */}
        {!fetching && mode === 'view' && (
          <div className="p-6">
            {!crmClient && !fetching ? (
              /* User has client role but no CRM client record linked */
              <div className="space-y-4">
                <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-amber-800 dark:text-amber-300">No CRM record linked</p>
                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                      This user has the client role but no CRM client profile is linked. You can link them from the CRM / Clients page.
                    </p>
                  </div>
                </div>
                {userInfo && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-12 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-semibold text-base">
                        {initials(userInfo.name)}
                      </div>
                      <div>
                        <p className="font-semibold">{userInfo.name}</p>
                        <p className="text-sm text-muted-foreground">{userInfo.email}</p>
                      </div>
                      <div className="ml-auto flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Active</span>
                        <Switch checked={userInfo.is_active} onCheckedChange={handleToggleActive} />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : crmClient ? (
              <Tabs defaultValue="overview">
                <TabsList className="mb-4">
                  <TabsTrigger value="overview">Overview</TabsTrigger>
                  <TabsTrigger value="portal">Portal Access</TabsTrigger>
                  <TabsTrigger value="activity">Activity</TabsTrigger>
                </TabsList>

                {/* ── Overview ─────────────────────────────────────────── */}
                <TabsContent value="overview" className="space-y-5">
                  {/* Account toggle */}
                  {userInfo && (
                    <div className="flex items-center justify-between rounded-lg border px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-semibold text-sm">
                          {initials(userInfo.name)}
                        </div>
                        <div>
                          <p className="text-sm font-semibold">{userInfo.name}</p>
                          <p className="text-xs text-muted-foreground">Last login: {userInfo.last_login_at ? formatDate(userInfo.last_login_at) : 'Never'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">Active</span>
                        <Switch checked={!!userInfo.is_active} onCheckedChange={handleToggleActive} />
                      </div>
                    </div>
                  )}

                  {/* CRM info grid */}
                  <div className="grid grid-cols-2 gap-3">
                    <InfoRow icon={<Building2 className="h-4 w-4" />} label="Company" value={crmClient.company_name} />
                    <InfoRow icon={<User className="h-4 w-4" />} label="Contact" value={crmClient.contact_name} />
                    <InfoRow icon={<Mail className="h-4 w-4" />} label="Email" value={crmClient.email} />
                    <InfoRow icon={<Phone className="h-4 w-4" />} label="Phone" value={crmClient.phone} />
                    <InfoRow icon={<Briefcase className="h-4 w-4" />} label="Service" value={crmClient.service_type} />
                    <InfoRow icon={<Package className="h-4 w-4" />} label="Source" value={crmClient.source} />
                    <InfoRow icon={<MapPin className="h-4 w-4" />} label="Country" value={crmClient.country} />
                    <InfoRow icon={<Globe className="h-4 w-4" />} label="Industry" value={crmClient.industry} />
                    {crmClient.website && (
                      <div className="flex items-start gap-2.5 col-span-2">
                        <span className="mt-0.5 text-muted-foreground"><Globe className="h-4 w-4" /></span>
                        <div>
                          <p className="text-xs text-muted-foreground">Website</p>
                          <a href={crmClient.website} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary hover:underline break-all">{crmClient.website}</a>
                        </div>
                      </div>
                    )}
                    {crmClient.notes && (
                      <div className="col-span-2 rounded-md bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                        {crmClient.notes}
                      </div>
                    )}
                  </div>

                  {/* Joined date */}
                  <p className="text-xs text-muted-foreground">Client since {formatDate(crmClient.created_at)}</p>
                </TabsContent>

                {/* ── Portal Access ─────────────────────────────────────── */}
                <TabsContent value="portal" className="space-y-4">
                  {/* Status bar */}
                  <div className="flex items-center gap-3 rounded-lg border px-4 py-3">
                    <div className={`h-2.5 w-2.5 rounded-full ${crmClient.portal_active ? 'bg-green-500' : 'bg-slate-300'}`} />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{crmClient.portal_active ? 'Portal Active' : 'Portal Inactive'}</p>
                      {crmClient.portal_expires_at && (
                        <p className="text-xs text-muted-foreground">Expires {formatDate(crmClient.portal_expires_at)}</p>
                      )}
                    </div>
                    {crmClient.has_account && (
                      <Badge variant="outline" className="text-xs">Account created</Badge>
                    )}
                  </div>

                  {/* Login username */}
                  {crmClient.email && (
                    <div className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                      <Mail className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                      <span className="text-muted-foreground">Login:</span>
                      <span className="font-mono flex-1">{crmClient.email}</span>
                      <CopyButton text={crmClient.email} />
                    </div>
                  )}

                  {/* Generated invite result */}
                  {inviteResult && (
                    <div className="rounded-lg border border-green-200 bg-green-50 dark:bg-green-950/20 p-3 space-y-2">
                      <p className="text-xs font-semibold text-green-700 dark:text-green-400">Magic Link Generated</p>
                      <div className="flex items-center gap-2 bg-background rounded border px-3 py-2 text-xs font-mono break-all">
                        {inviteResult.url}
                        <CopyButton text={inviteResult.url} />
                      </div>
                      <p className="text-xs text-muted-foreground">Expires: {formatDate(inviteResult.expires_at)}</p>
                    </div>
                  )}

                  {/* Generate magic link */}
                  <Button className="w-full" onClick={handleGenerateInvite} disabled={genLoading}>
                    {genLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Link2 className="h-4 w-4 mr-2" />}
                    Generate Magic Link (90 days)
                  </Button>

                  {/* Password section */}
                  <div className="rounded-lg border">
                    <button
                      type="button"
                      onClick={() => setPwdOpen(o => !o)}
                      className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium hover:bg-muted/30 transition-colors"
                    >
                      <span className="flex items-center gap-2"><KeyRound className="h-4 w-4" /> Change Username / Password</span>
                      <span className="text-muted-foreground">{pwdOpen ? '▲' : '▼'}</span>
                    </button>
                    {pwdOpen && (
                      !pwdResult ? (
                        <form onSubmit={handleResetPassword} className="px-4 pb-4 space-y-3 border-t pt-3">
                          <div className="space-y-1.5">
                            <Label className="text-xs">Login Email</Label>
                            <Input type="email" value={pwdForm.email} onChange={e => setPwdForm(f => ({ ...f, email: e.target.value }))} placeholder={crmClient.email ?? 'email@example.com'} />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs">New Password <span className="text-muted-foreground">(leave blank to auto-generate)</span></Label>
                            <Input type="text" value={pwdForm.password} onChange={e => setPwdForm(f => ({ ...f, password: e.target.value }))} placeholder="Auto-generate if empty" />
                          </div>
                          <div className="flex justify-end">
                            <Button type="submit" size="sm" disabled={pwdLoading}>
                              {pwdLoading && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
                              Update Credentials
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className="px-4 pb-4 space-y-2 border-t pt-3">
                          <p className="text-xs text-muted-foreground">Share these with the client — password shown only once.</p>
                          <div className="flex items-center gap-2 bg-muted/40 rounded border px-3 py-2 text-sm">
                            <span className="text-muted-foreground w-20">Login:</span>
                            <span className="font-mono flex-1">{pwdResult.username}</span>
                            <CopyButton text={pwdResult.username} />
                          </div>
                          <div className="flex items-center gap-2 bg-muted/40 rounded border px-3 py-2 text-sm">
                            <span className="text-muted-foreground w-20">Password:</span>
                            <span className="font-mono font-bold flex-1">{pwdResult.plain_password}</span>
                            <CopyButton text={pwdResult.plain_password} />
                          </div>
                          <Button variant="outline" size="sm" className="w-full" onClick={() => { setPwdResult(null); setPwdForm(f => ({ ...f, password: '' })) }}>
                            <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Change Again
                          </Button>
                        </div>
                      )
                    )}
                  </div>

                  {/* Portal URL */}
                  <p className="text-xs text-center text-muted-foreground">
                    Portal URL:{' '}
                    <a href="/client-portal" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">
                      /client-portal <ExternalLink className="h-3 w-3" />
                    </a>
                  </p>
                </TabsContent>

                {/* ── Activity ──────────────────────────────────────────── */}
                <TabsContent value="activity" className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border p-4 text-center">
                      <FileText className="h-6 w-6 text-blue-500 mx-auto mb-1" />
                      <p className="text-2xl font-bold">{crmClient.contracts_count}</p>
                      <p className="text-xs text-muted-foreground">Contracts</p>
                    </div>
                    <div className="rounded-lg border p-4 text-center">
                      <Receipt className="h-6 w-6 text-green-500 mx-auto mb-1" />
                      <p className="text-2xl font-bold">{crmClient.invoices_count}</p>
                      <p className="text-xs text-muted-foreground">Invoices</p>
                    </div>
                  </div>
                  {crmClient.contracts && crmClient.contracts.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Recent Contracts</p>
                      {crmClient.contracts.slice(0, 3).map((c: any) => (
                        <div key={c.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                          <span className="truncate flex-1">{c.title}</span>
                          <Badge variant="outline" className="ml-2 text-xs flex-shrink-0">{c.status}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                  <a href="/crm/clients" target="_blank" className="block w-full">
                    <Button variant="outline" className="w-full">
                      <ExternalLink className="h-4 w-4 mr-2" />
                      View Full CRM Profile
                    </Button>
                  </a>
                </TabsContent>
              </Tabs>
            ) : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
