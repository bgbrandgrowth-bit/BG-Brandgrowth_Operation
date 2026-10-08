"use client"

// â”€â”€ FULL IMPLEMENTATION: connects to /work/approvals API â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  CheckCircle2,
  XCircle,
  Clock,
  MessageSquare,
  Eye,
  AlertCircle,
  Loader2,
  RefreshCw,
  Plus,
  X,
  AlertTriangle,
  Building2,
  FolderPlus,
  Layers,
} from "lucide-react"
import { formatDate } from "@/lib/utils"
import { approvalsApi } from "@/lib/work-api"
import { appAlert } from "@/lib/app-dialog"
import { ProjectFormModal } from "@/components/work/project-form-modal"

// â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface Approval {
  id: number
  type: string
  title: string
  description: string | null
  project_name: string | null
  client_name: string | null
  status: "pending" | "revision" | "approved" | "rejected"
  priority: "high" | "medium" | "low"
  revisions: number
  feedback: string | null
  files: string[] | null
  due_date: string | null
  approved_at: string | null
  created_at: string
  submitter: { id: number; name: string; email: string }
  approver: { id: number; name: string } | null
  task: { id: number; title: string } | null
  prod_task: { id: number; title: string; status: string } | null
  prod_deliverable: { id: number; name: string; status: string } | null
}

interface ApprovalStats {
  total: number
  pending: number
  revision: number
  approved: number
  rejected: number
  overdue: number
}

// â”€â”€â”€ Request Revision Modal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function RevisionModal({ id, open, onClose, onDone }: {
  id: number; open: boolean; onClose: () => void; onDone: () => void
}) {
  const [feedback, setFeedback] = useState("")
  const [saving, setSaving] = useState(false)

  const handleSubmit = async () => {
    if (!feedback.trim()) return
    setSaving(true)
    try {
      await approvalsApi.requestRevision(id, feedback)
      onDone(); onClose(); setFeedback("")
    } finally { setSaving(false) }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Request Revision</DialogTitle>
          <DialogDescription>Provide feedback on what needs to be changed</DialogDescription>
        </DialogHeader>
        <div className="py-2">
          <Label>Revision Notes *</Label>
          <Textarea className="mt-1" value={feedback} onChange={e => setFeedback(e.target.value)} rows={4} placeholder="Describe the changes needed..." />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving || !feedback.trim()} variant="outline" className="border-yellow-500 text-yellow-600 hover:bg-yellow-50">
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Send for Revision
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// â”€â”€â”€ Reject Modal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function RejectModal({ id, open, onClose, onDone }: {
  id: number; open: boolean; onClose: () => void; onDone: () => void
}) {
  const [feedback, setFeedback] = useState("")
  const [saving, setSaving] = useState(false)

  const handleSubmit = async () => {
    setSaving(true)
    try {
      await approvalsApi.reject(id, feedback || undefined)
      onDone(); onClose(); setFeedback("")
    } finally { setSaving(false) }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reject Submission</DialogTitle>
          <DialogDescription>Optionally provide a reason for rejection</DialogDescription>
        </DialogHeader>
        <div className="py-2">
          <Label>Reason (optional)</Label>
          <Textarea className="mt-1" value={feedback} onChange={e => setFeedback(e.target.value)} rows={3} placeholder="Why is this being rejected?" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving} variant="destructive">
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Reject
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}



// Contract type for dropdown

interface ContractOption {
  id: number
  title: string
  client_name: string
  status: string
  service: string | null
}

// Submit Approval Modal

function SubmitApprovalModal({ open, onClose, onDone }: {
  open: boolean; onClose: () => void; onDone: () => void
}) {
  const emptyForm = { type: "Design", title: "", description: "", contract_id: "", priority: "medium", due_date: "" }
  const [form, setForm] = useState(emptyForm)
  const [contracts, setContracts] = useState<ContractOption[]>([])
  const [contractsLoading, setContractsLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedContract = contracts.find(c => c.id === Number(form.contract_id)) ?? null

  useEffect(() => {
    if (!open) return
    setContractsLoading(true)
    approvalsApi.getActiveContracts()
      .then((res: any) => { if (res.success) setContracts(res.data) })
      .catch(() => {})
      .finally(() => setContractsLoading(false))
  }, [open])

  const handleSubmit = async () => {
    if (!form.title.trim()) { setError("Title is required"); return }
    if (!form.contract_id) { setError("Please select a client contract"); return }
    setSaving(true); setError(null)
    try {
      await approvalsApi.submitApproval({
        type: form.type,
        title: form.title,
        contract_id: Number(form.contract_id),
        client_name: selectedContract?.client_name,
        project_name: selectedContract?.title,
        priority: form.priority as any,
        due_date: form.due_date || undefined,
        description: form.description || undefined,
      })
      onDone(); onClose()
      setForm(emptyForm)
    } catch { setError("Failed to submit approval") } finally { setSaving(false) }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Submit for Approval</DialogTitle>
          <DialogDescription>Select an active contract — client name is filled automatically</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="space-y-1">
            <Label>Client Contract *</Label>
            <Select
              value={form.contract_id}
              onValueChange={v => setForm(f => ({ ...f, contract_id: v }))}
              disabled={contractsLoading}
            >
              <SelectTrigger>
                <SelectValue placeholder={contractsLoading ? "Loading contracts..." : "Select an active contract"} />
              </SelectTrigger>
              <SelectContent>
                {contracts.length === 0 && !contractsLoading && (
                  <SelectItem value="_none" disabled>No active contracts found</SelectItem>
                )}
                {contracts.map(c => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.client_name} — {c.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedContract && (
              <p className="text-xs text-muted-foreground mt-1">
                Service: {selectedContract.service ?? "—"} · Status: {selectedContract.status}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Type *</Label>
              <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Design">Design</SelectItem>
                  <SelectItem value="Video">Video</SelectItem>
                  <SelectItem value="Content">Content</SelectItem>
                  <SelectItem value="Poster">Poster</SelectItem>
                  <SelectItem value="Social Media">Social Media</SelectItem>
                  <SelectItem value="Project Request">Project Request</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Priority</Label>
              <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label>{form.type === "Project Request" ? "Project Title *" : "Deliverable Title *"}</Label>
            <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder={form.type === "Project Request" ? "e.g. Brand Relaunch Project" : "e.g. Homepage Hero Section Design"} />
          </div>

          {form.type === "Project Request" && (
            <div className="space-y-1">
              <Label>Project Description</Label>
              <Textarea
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Describe the project scope, goals, and deliverables..."
                rows={3}
              />
            </div>
          )}

          <div className="space-y-1">
            <Label>Due Date</Label>
            <Input type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving || !form.contract_id}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Submit for Approval
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// --- Main Page ---

export default function ApprovalsPage() {
  const router = useRouter()
  const [approvals, setApprovals] = useState<Approval[]>([])
  const [stats, setStats] = useState<ApprovalStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState<Record<number, string>>({})

  // Filters
  const [statusFilter, setStatusFilter] = useState("all")
  const [priorityFilter, setPriorityFilter] = useState("all")
  const [search, setSearch] = useState("")

  // Modals
  const [revisionModal, setRevisionModal] = useState<{ id: number } | null>(null)
  const [rejectModal, setRejectModal] = useState<{ id: number } | null>(null)
  const [submitModal, setSubmitModal] = useState(false)
  const [createProjectModal, setCreateProjectModal] = useState<Approval | null>(null)

  const loadApprovals = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await approvalsApi.getApprovals({
        status: statusFilter !== "all" ? statusFilter : undefined,
        priority: priorityFilter !== "all" ? priorityFilter : undefined,
        search: search || undefined,
      })
      if (res.success) { setApprovals(res.data); setStats(res.stats) }
      else setError("Failed to load approvals")
    } catch { setError("Failed to load approvals") }
    finally { setLoading(false) }
  }, [statusFilter, priorityFilter, search])

  useEffect(() => { loadApprovals() }, [loadApprovals])
  useAutoRefresh(loadApprovals, 30_000)

  const handleApprove = async (id: number) => {
    setActionLoading(prev => ({ ...prev, [id]: "approving" }))
    try {
      await approvalsApi.approve(id)
      loadApprovals()
    } catch { await appAlert("Failed to approve") }
    finally { setActionLoading(prev => { const n = { ...prev }; delete n[id]; return n }) }
  }

  const isOverdue = (a: Approval) =>
    a.status === "pending" && a.due_date && new Date(a.due_date).toDateString() < new Date().toDateString()

  return (
    <div className="flex min-h-screen bg-background">
      <main className="main-content">
        {/* Header */}
        <header className="border-b bg-card px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Approvals & Revisions</h1>
              <p className="text-sm text-muted-foreground">Review and approve client deliverables</p>
            </div>
            <div className="flex items-center gap-3">
              {stats && (
                <Badge variant="warning" className="h-8">
                  {stats.pending} Pending Review
                </Badge>
              )}
              <Button variant="outline" size="sm" onClick={loadApprovals} disabled={loading}>
                <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />Refresh
              </Button>
              <Button onClick={() => setSubmitModal(true)}>
                <Plus className="mr-2 h-4 w-4" />Submit for Approval
              </Button>
            </div>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-3 mt-4 flex-wrap">
            <Input placeholder="Search approvals..." value={search} onChange={e => setSearch(e.target.value)} className="max-w-xs h-9" />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-36 h-9"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="revision">Revision</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="w-36 h-9"><SelectValue placeholder="Priority" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priorities</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
            {(search || statusFilter !== "all" || priorityFilter !== "all") && (
              <Button variant="ghost" size="sm" onClick={() => { setSearch(""); setStatusFilter("all"); setPriorityFilter("all") }}>
                <X className="h-4 w-4 mr-1" />Clear
              </Button>
            )}
          </div>
        </header>

        <div className="p-6 space-y-6">
          {error && (
            <div className="flex items-center gap-2 p-4 rounded-lg bg-destructive/10 border border-destructive text-destructive text-sm">
              <AlertTriangle className="h-4 w-4" />{error}
            </div>
          )}

          {/* Stats Cards */}
          {stats && (
            <div className="grid gap-4 md:grid-cols-4">
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Pending Approval</CardTitle></CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.pending}</div>
                  <p className="text-xs text-muted-foreground mt-1">Awaiting review</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Needs Revision</CardTitle></CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.revision}</div>
                  <p className="text-xs text-muted-foreground mt-1">Sent back for changes</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Approved</CardTitle></CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">{stats.approved}</div>
                  <p className="text-xs text-muted-foreground mt-1">Ready to deliver</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Overdue</CardTitle></CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-destructive">{stats.overdue}</div>
                  <p className="text-xs text-muted-foreground mt-1">Past deadline</p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Loading */}
          {loading && (
            <div className="flex items-center justify-center py-24">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          )}

          {/* Empty state */}
          {!loading && approvals.length === 0 && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <CheckCircle2 className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold">No approvals found</h3>
              <p className="text-sm text-muted-foreground mb-4">Submit a deliverable for review to get started</p>
              <Button onClick={() => setSubmitModal(true)}>
                <Plus className="mr-2 h-4 w-4" />Submit for Approval
              </Button>
            </div>
          )}

          {/* Approval Queue */}
          {!loading && approvals.length > 0 && (
            <div className="space-y-4">
              {approvals.map((item) => {
                const overdue = isOverdue(item)
                const isBusy = !!actionLoading[item.id]
                return (
                  <Card
                    key={item.id}
                    className={`hover:shadow-md transition-shadow ${
                      item.status === "pending"  ? "border-l-4 border-l-yellow-500" :
                      item.status === "revision" ? "border-l-4 border-l-orange-500" :
                      item.status === "approved" ? "border-l-4 border-l-green-500" :
                                                   "border-l-4 border-l-red-500"
                    }`}
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2 flex-wrap">
                            <Badge variant="outline">{item.type}</Badge>
                            <CardTitle className="text-lg">{item.title}</CardTitle>
                            <Badge variant={
                              item.status === "approved" ? "success" :
                              item.status === "revision" ? "warning" :
                              item.status === "rejected" ? "destructive" : "secondary"
                            }>
                              {item.status === "pending"  && <Clock className="h-3 w-3 mr-1" />}
                              {item.status === "approved" && <CheckCircle2 className="h-3 w-3 mr-1" />}
                              {item.status === "revision" && <AlertCircle className="h-3 w-3 mr-1" />}
                              {item.status === "rejected" && <XCircle className="h-3 w-3 mr-1" />}
                              {item.status}
                            </Badge>
                            <Badge variant={
                              item.priority === "high" ? "destructive" :
                              item.priority === "medium" ? "warning" : "secondary"
                            }>{item.priority}</Badge>
                            {overdue && <Badge variant="destructive">Overdue</Badge>}
                          </div>
                          <CardDescription className="flex items-center gap-3 flex-wrap">
                            {(item.project_name || item.client_name) && (
                              <span>{[item.project_name, item.client_name].filter(Boolean).join(" â€¢ ")}</span>
                            )}                            {item.prod_deliverable && (
                              <span className="flex items-center gap-1 text-blue-600">
                                <Layers className="h-3 w-3" />{item.prod_deliverable.name}
                              </span>
                            )}
                            {item.prod_task && (
                              <span className="flex items-center gap-1 text-purple-600">
                                <CheckCircle2 className="h-3 w-3" />{item.prod_task.title}
                              </span>
                            )}                            <span>Submitted by {item.submitter?.name}</span>
                            {item.due_date && <span>Due: {formatDate(new Date(item.due_date))}</span>}
                          </CardDescription>
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      {/* Files */}
                      {item.files && item.files.length > 0 && (
                        <div>
                          <p className="text-sm font-medium mb-2">Attachments</p>
                          <div className="flex flex-wrap gap-2">
                            {item.files.map((file, idx) => (
                              <Button key={idx} variant="outline" size="sm">{file}</Button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Project Request description */}
                      {item.type === "Project Request" && item.description && (
                        <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                          <p className="text-xs font-semibold text-blue-700 mb-1 flex items-center gap-1">
                            <Building2 className="h-3 w-3" />Project Brief
                          </p>
                          <p className="text-sm text-blue-900">{item.description}</p>
                        </div>
                      )}

                      {/* Revision feedback */}
                      {item.status === "revision" && item.feedback && (
                        <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                          <p className="text-sm font-medium text-orange-900 mb-1">Revision Notes:</p>
                          <p className="text-sm text-orange-700">{item.feedback}</p>
                        </div>
                      )}

                      {/* Rejection feedback */}
                      {item.status === "rejected" && item.feedback && (
                        <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                          <p className="text-sm font-medium text-red-900 mb-1">Rejection Reason:</p>
                          <p className="text-sm text-red-700">{item.feedback}</p>
                        </div>
                      )}

                      {/* Approved info */}
                      {item.status === "approved" && (
                        <div className="p-3 bg-green-50 border border-green-200 rounded-lg flex items-center justify-between flex-wrap gap-3">
                          <p className="text-sm text-green-700">
                            ✓ Approved{item.approver ? ` by ${item.approver.name}` : ""}
                            {item.approved_at ? ` on ${formatDate(new Date(item.approved_at))}` : ""}
                          </p>
                          {item.type === "Project Request" && (
                            <Button
                              size="sm"
                              onClick={() => setCreateProjectModal(item)}
                              className="bg-blue-600 hover:bg-blue-700 text-white"
                            >
                              <FolderPlus className="mr-2 h-4 w-4" />Create Project
                            </Button>
                          )}
                        </div>
                      )}

                      {/* Footer meta + actions */}
                      <div className="flex items-center justify-between pt-3 border-t flex-wrap gap-3">
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <MessageSquare className="h-4 w-4" />Revision {item.revisions}
                          </span>
                          <span>Submitted {formatDate(new Date(item.created_at))}</span>
                        </div>

                        <div className="flex gap-2 flex-wrap">
                          {item.status === "pending" && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => setRevisionModal({ id: item.id })}
                              >
                                <AlertCircle className="mr-2 h-4 w-4 text-orange-600" />
                                Request Revision
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => setRejectModal({ id: item.id })}
                                className="text-destructive hover:text-destructive"
                              >
                                <XCircle className="mr-2 h-4 w-4" />
                                Reject
                              </Button>
                              <Button
                                size="sm"
                                disabled={isBusy}
                                onClick={() => handleApprove(item.id)}
                              >
                                {actionLoading[item.id] === "approving"
                                  ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  : <CheckCircle2 className="mr-2 h-4 w-4" />}
                                Approve
                              </Button>
                            </>
                          )}
                          {item.status === "revision" && (
                            <Button size="sm" variant="outline">
                              <Eye className="mr-2 h-4 w-4" />View Details
                            </Button>
                          )}
                          {item.status === "rejected" && (
                            <Button size="sm" variant="outline" disabled>
                              <XCircle className="mr-2 h-4 w-4 text-destructive" />Rejected
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      </main>

      {/* Modals */}
      {revisionModal && (
        <RevisionModal
          id={revisionModal.id}
          open={!!revisionModal}
          onClose={() => setRevisionModal(null)}
          onDone={loadApprovals}
        />
      )}
      {rejectModal && (
        <RejectModal
          id={rejectModal.id}
          open={!!rejectModal}
          onClose={() => setRejectModal(null)}
          onDone={loadApprovals}
        />
      )}
      <SubmitApprovalModal open={submitModal} onClose={() => setSubmitModal(false)} onDone={loadApprovals} />
      {createProjectModal && (
        <ProjectFormModal
          initialValues={{
            name:        createProjectModal.project_name || createProjectModal.title || "",
            description: createProjectModal.description || "",
          }}
          open={!!createProjectModal}
          onClose={() => setCreateProjectModal(null)}
          onSaved={() => { setCreateProjectModal(null); router.push("/work/projects") }}
        />
      )}
    </div>
  )
}
