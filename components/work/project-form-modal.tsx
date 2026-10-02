"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Building2, FileText, Loader2, Lock } from "lucide-react"
import { workContractsApi } from "@/lib/work-api"
import { apiClient } from "@/lib/api-client"

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ProjectFormValues {
  name: string
  description: string
  type: string
  monthly_revenue: string
  contract_start: string
  contract_end: string
  total_budget: string
  status: string
  crm_client_id: string
}

interface ProjectForEdit {
  id: number
  name: string
  description: string | null
  type: string
  monthly_revenue: string | null
  contract_start: string | null
  contract_end: string | null
  total_budget: string
  status: string
  crm_client_id: number | null
}

interface ContractOption {
  id: number
  title: string
  client_name: string
  crm_client_id: number | null
  company_name: string
  contact_name: string | null
  value: number
  currency: string
  contract_type: string
  status: string
  start_date: string | null
  end_date: string | null
  service: string | null
}

interface CrmClientOption {
  id: number
  company_name: string
  contact_name: string | null
}

interface ProjectFormModalProps {
  /** Pass an existing project to enter edit mode */
  project?: ProjectForEdit | null
  /** Pre-fill specific fields (e.g. when creating from an approval) */
  initialValues?: Partial<ProjectFormValues>
  /** Lock the CRM client — skips the client API fetch and shows a static badge */
  lockedClient?: { id: string; name: string }
  open: boolean
  onClose: () => void
  onSaved: () => void
}

// ─── Blank form ───────────────────────────────────────────────────────────────

const BLANK: ProjectFormValues = {
  name: "",
  description: "",
  type: "one-time",
  monthly_revenue: "",
  contract_start: "",
  contract_end: "",
  total_budget: "",
  status: "active",
  crm_client_id: "",
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ProjectFormModal({
  project,
  initialValues,
  lockedClient,
  open,
  onClose,
  onSaved,
}: ProjectFormModalProps) {
  const isEdit = !!project

  const [form, setForm]                   = useState<ProjectFormValues>(BLANK)
  const [saving, setSaving]               = useState(false)
  const [error, setError]                 = useState<string | null>(null)
  const [clients, setClients]             = useState<CrmClientOption[]>([])
  const [contracts, setContracts]         = useState<ContractOption[]>([])
  const [selectedContractId, setSelected] = useState<string>("")
  const [loadingContracts, setLoadingContracts] = useState(false)

  // ── Load clients + contracts (create mode only) ────────────────────────
  useEffect(() => {
    if (!open) return
    // Skip clients fetch when a client is pre-locked (e.g. client portal)
    if (!lockedClient) {
      apiClient.request("/crm/clients")
        .then((r: any) => setClients(r.data ?? []))
        .catch(() => {})
    }

    if (!isEdit) {
      setLoadingContracts(true)
      workContractsApi.getCrmContracts()
        .then(r => setContracts((r as any).data ?? []))
        .catch(() => {})
        .finally(() => setLoadingContracts(false))
    }
  }, [open, isEdit])

  // ── Reset form when modal opens / project changes ─────────────────────
  useEffect(() => {
    if (!open) return
    setSelected("")
    setError(null)
    if (project) {
      setForm({
        name:            project.name,
        description:     project.description ?? "",
        type:            project.type,
        monthly_revenue: project.monthly_revenue ?? "",
        contract_start:  project.contract_start ?? "",
        contract_end:    project.contract_end ?? "",
        total_budget:    project.total_budget,
        status:          project.status,
        crm_client_id:   project.crm_client_id ? String(project.crm_client_id) : "",
      })
    } else {
      setForm({ ...BLANK, ...initialValues })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, project])

  // ── Auto-fill from selected contract ──────────────────────────────────
  const handleContractSelect = (contractId: string) => {
    setSelected(contractId)
    if (!contractId || contractId === "none") {
      setForm(f => ({
        ...f,
        crm_client_id: "", name: "", contract_start: "",
        contract_end: "", total_budget: "", monthly_revenue: "", type: "one-time",
      }))
      return
    }
    const c = contracts.find(ct => String(ct.id) === contractId)
    if (!c) return
    const projectType = c.contract_type === "monthly" || c.contract_type === "retainer"
      ? "monthly" : "one-time"
    setForm(f => ({
      ...f,
      name:            f.name || c.company_name,
      crm_client_id:   c.crm_client_id ? String(c.crm_client_id) : f.crm_client_id,
      type:            projectType,
      contract_start:  c.start_date ?? f.contract_start,
      contract_end:    c.end_date   ?? f.contract_end,
      total_budget:    c.value > 0  ? String(c.value) : f.total_budget,
      monthly_revenue: projectType === "monthly" && c.value > 0
        ? String(c.value) : f.monthly_revenue,
      description:     f.description || (c.service ? `Service: ${c.service}` : ""),
    }))
  }

  // ── Submit ─────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!form.name.trim()) { setError("Name is required"); return }
    setSaving(true); setError(null)
    try {
      const payload: any = {
        name:           form.name,
        description:    form.description || undefined,
        type:           form.type,
        contract_start: form.contract_start || undefined,
        contract_end:   form.contract_end   || undefined,
        total_budget:   form.total_budget ? Number(form.total_budget) : 0,
        status:         form.status,
        crm_client_id:  form.crm_client_id ? Number(form.crm_client_id) : null,
      }
      if (form.type === "monthly") {
        payload.monthly_revenue = form.monthly_revenue ? Number(form.monthly_revenue) : 0
      }
      if (isEdit && project) {
        await workContractsApi.updateProject(project.id, payload)
      } else {
        await workContractsApi.createProject(payload)
      }
      onSaved()
      onClose()
    } catch {
      setError("Failed to save project")
    } finally {
      setSaving(false)
    }
  }

  const selectedContract = contracts.find(c => String(c.id) === selectedContractId)

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Project" : "New Project"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update project details" : "Create a new customer project"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {error && <p className="text-sm text-destructive">{error}</p>}

          {/* ── Contract picker (create mode only) ───────────────── */}
          {!isEdit && (
            <div className="space-y-1">
              <Label className="flex items-center gap-1">
                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                Import from CRM Contract
                {loadingContracts && <Loader2 className="h-3 w-3 animate-spin ml-1" />}
              </Label>
              <Select
                value={selectedContractId || "none"}
                onValueChange={handleContractSelect}
                disabled={loadingContracts}
              >
                <SelectTrigger>
                  <SelectValue placeholder={
                    loadingContracts ? "Loading contracts…" : "Select a contract to auto-fill…"
                  } />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Start from scratch —</SelectItem>
                  {contracts.map(c => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      <span className="flex flex-col">
                        <span className="font-medium">{c.company_name}</span>
                        <span className="text-xs text-muted-foreground">
                          {c.title} · {c.contract_type} · {c.currency} {c.value.toLocaleString()}
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedContract && (
                <div className="flex items-center gap-2 text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-md px-3 py-2">
                  <Building2 className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    <strong>{selectedContract.company_name}</strong> · Contract:{" "}
                    <strong>{selectedContract.title}</strong>
                    {selectedContract.service && <> · {selectedContract.service}</>}
                    {" "}· Status:{" "}
                    <span className="capitalize">{selectedContract.status}</span>
                  </span>
                </div>
              )}
            </div>
          )}

          {/* ── CRM Client ───────────────────────────────────────── */}
          <div className="space-y-1">
            <Label>Link to CRM Client</Label>
            {lockedClient ? (
              <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-input bg-muted/50 text-sm">
                <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="font-medium text-foreground">{lockedClient.name}</span>
                <span className="text-xs text-muted-foreground ml-auto">Auto-linked</span>
              </div>
            ) : (
              <Select
                value={form.crm_client_id || "none"}
                onValueChange={v => setForm(f => ({ ...f, crm_client_id: v === "none" ? "" : v }))}
              >
                <SelectTrigger><SelectValue placeholder="Select client (optional)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— No client —</SelectItem>
                  {clients.map(c => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.company_name}{c.contact_name ? ` · ${c.contact_name}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* ── Name ─────────────────────────────────────────────── */}
          <div className="space-y-1">
            <Label>Project / Customer Name *</Label>
            <Input
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="e.g. TechCorp Website"
            />
          </div>

          {/* ── Type + Status ─────────────────────────────────────── */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Type</Label>
              <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="one-time">One-Time</SelectItem>
                  <SelectItem value="monthly">Monthly Retainer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="on-hold">On Hold</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* ── Monthly revenue (monthly type only) ───────────────── */}
          {form.type === "monthly" && (
            <div className="space-y-1">
              <Label>Monthly Revenue (USD)</Label>
              <Input
                type="number" min="0"
                value={form.monthly_revenue}
                onChange={e => setForm(f => ({ ...f, monthly_revenue: e.target.value }))}
                placeholder="3200"
              />
            </div>
          )}

          {/* ── Budget ───────────────────────────────────────────── */}
          <div className="space-y-1">
            <Label>Total Budget (USD)</Label>
            <Input
              type="number" min="0"
              value={form.total_budget}
              onChange={e => setForm(f => ({ ...f, total_budget: e.target.value }))}
              placeholder="25000"
            />
          </div>

          {/* ── Dates ────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Contract Start</Label>
              <Input
                type="date"
                value={form.contract_start}
                onChange={e => setForm(f => ({ ...f, contract_start: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Contract End</Label>
              <Input
                type="date"
                value={form.contract_end}
                onChange={e => setForm(f => ({ ...f, contract_end: e.target.value }))}
              />
            </div>
          </div>

          {/* ── Description ──────────────────────────────────────── */}
          <div className="space-y-1">
            <Label>Description</Label>
            <Textarea
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              rows={2}
              placeholder="Optional notes..."
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEdit ? "Save Changes" : "Create Project"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
