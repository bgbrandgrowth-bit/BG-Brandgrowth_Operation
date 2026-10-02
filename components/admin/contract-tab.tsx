'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Contract, contractsApi } from '@/lib/admin-api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Loader2, Plus, Pencil, Trash2, Upload, FileText, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { addDays, addMonths, addYears, format, parseISO } from 'date-fns';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const CONTRACT_TYPES = [
  { value: 'intern_weekly',    label: 'Intern (Weekly)',    color: 'bg-purple-100 text-purple-700' },
  { value: 'intern_probation', label: 'Intern Probation',  color: 'bg-blue-100 text-blue-700' },
  { value: 'staff_probation',  label: 'Staff Probation',   color: 'bg-yellow-100 text-yellow-700' },
  { value: 'staff_fulltime',   label: 'Full-time Staff',   color: 'bg-green-100 text-green-700' },
  { value: 'staff_parttime',   label: 'Part-time Staff',   color: 'bg-orange-100 text-orange-700' },
];

const STATUS_COLORS: Record<string, string> = {
  active:     'bg-green-100 text-green-700',
  draft:      'bg-gray-100 text-gray-600',
  expired:    'bg-red-100 text-red-700',
  renewed:    'bg-blue-100 text-blue-700',
  terminated: 'bg-rose-100 text-rose-700',
};

function computeEndDate(type: string, start: string): string {
  const d = parseISO(start);
  switch (type) {
    case 'intern_weekly':    return format(addDays(d, 7), 'yyyy-MM-dd');
    case 'intern_probation': return format(addMonths(d, 3), 'yyyy-MM-dd');
    case 'staff_probation':  return format(addMonths(d, 3), 'yyyy-MM-dd');
    case 'staff_parttime':   return format(addMonths(d, 6), 'yyyy-MM-dd');
    default:                 return format(addYears(d, 1), 'yyyy-MM-dd');
  }
}

// ─── Form state ───────────────────────────────────────────────────────────────

interface FormState {
  contract_type: string;
  start_date: string;
  end_date: string;
  salary: string;
  allowance: string;
  currency: string;
  status: string;
  notes: string;
  notice_days: string;
}

const EMPTY_FORM: FormState = {
  contract_type: 'staff_fulltime',
  start_date: format(new Date(), 'yyyy-MM-dd'),
  end_date: '',
  salary: '',
  allowance: '',
  currency: 'USD',
  status: 'active',
  notes: '',
  notice_days: '30',
};

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  userId: number;
  editing?: boolean;
}

export function ContractTab({ userId }: Props) {
  const editing = true; // Contract tab always allows CRUD independently
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Load ────────────────────────────────────────────────────────────────────

  const loadContracts = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await contractsApi.getAll(userId);
      setContracts(Array.isArray(data) ? data : data.data ?? []);
    } catch {
      setError('Failed to load contracts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadContracts(); }, [userId]);

  // ── Form helpers ────────────────────────────────────────────────────────────

  const setField = (key: keyof FormState, val: string) => {
    setForm(prev => {
      const next = { ...prev, [key]: val };
      // Auto-fill end_date when type or start_date changes
      if ((key === 'contract_type' || key === 'start_date') && next.start_date) {
        next.end_date = computeEndDate(next.contract_type, next.start_date);
      }
      return next;
    });
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, end_date: computeEndDate('staff_fulltime', EMPTY_FORM.start_date) });
    setShowForm(true);
  };

  const openEdit = (c: Contract) => {
    setEditingId(c.id);
    setForm({
      contract_type: c.contract_type,
      start_date: c.start_date,
      end_date: c.end_date ?? '',
      salary: c.salary ?? '',
      allowance: c.allowance ?? '',
      currency: c.currency,
      status: c.status,
      notes: c.notes ?? '',
      notice_days: String(c.notice_days),
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.contract_type || !form.start_date) {
      setError('Contract type and start date are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        contract_type: form.contract_type,
        start_date: form.start_date,
        end_date: form.end_date || undefined,
        salary: form.salary ? parseFloat(form.salary) : undefined,
        allowance: form.allowance ? parseFloat(form.allowance) : undefined,
        currency: form.currency || 'USD',
        status: form.status,
        notes: form.notes || undefined,
        notice_days: form.notice_days ? parseInt(form.notice_days) : 30,
      };

      if (editingId) {
        await contractsApi.update(userId, editingId, payload);
      } else {
        await contractsApi.create(userId, payload);
      }
      setShowForm(false);
      await loadContracts();
    } catch {
      setError('Failed to save contract.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await contractsApi.delete(userId, deleteId);
      setDeleteId(null);
      await loadContracts();
    } catch {
      setError('Failed to delete contract.');
    }
  };

  const handleUpload = async (contractId: number, file: File) => {
    setUploadingId(contractId);
    try {
      await contractsApi.uploadPdf(userId, contractId, file);
      await loadContracts();
    } catch {
      setError('Failed to upload file.');
    } finally {
      setUploadingId(null);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Contracts ({contracts.length})
        </h3>
        {editing && (
          <Button size="sm" variant="outline" onClick={openCreate}>
            <Plus className="h-4 w-4 mr-1" /> New Contract
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 flex items-center justify-between">
          {error}
          <button onClick={() => setError(null)}><X className="h-4 w-4" /></button>
        </div>
      )}

      {/* Inline form */}
      {showForm && (
        <div className="rounded-lg border bg-muted/20 p-4 space-y-3">
          <h4 className="font-medium text-sm">{editingId ? 'Edit Contract' : 'New Contract'}</h4>

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1">
              <Label htmlFor="ct-contract-type" className="text-xs">Contract Type</Label>
              <Select value={form.contract_type} onValueChange={v => setField('contract_type', v)}>
                <SelectTrigger id="ct-contract-type" className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CONTRACT_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="ct-start-date" className="text-xs">Start Date</Label>
              <Input id="ct-start-date" type="date" className="h-8 text-sm" value={form.start_date}
                onChange={e => setField('start_date', e.target.value)} />
            </div>

            <div className="space-y-1">
              <Label htmlFor="ct-end-date" className="text-xs">End Date</Label>
              <Input id="ct-end-date" type="date" className="h-8 text-sm" value={form.end_date}
                onChange={e => setField('end_date', e.target.value)} />
            </div>

            <div className="space-y-1">
              <Label htmlFor="ct-salary" className="text-xs">Salary</Label>
              <Input id="ct-salary" type="number" className="h-8 text-sm" placeholder="0.00" value={form.salary}
                onChange={e => setField('salary', e.target.value)} />
            </div>

            <div className="space-y-1">
              <Label htmlFor="ct-allowance" className="text-xs">Allowance</Label>
              <Input id="ct-allowance" type="number" className="h-8 text-sm" placeholder="0.00" value={form.allowance}
                onChange={e => setField('allowance', e.target.value)} />
            </div>

            <div className="space-y-1">
              <Label htmlFor="ct-currency" className="text-xs">Currency</Label>
              <Select value={form.currency} onValueChange={v => setField('currency', v)}>
                <SelectTrigger id="ct-currency" className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['USD','EUR','GBP','KHR','THB','VND','SGD','MYR'].map(c => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="ct-status" className="text-xs">Status</Label>
              <Select value={form.status} onValueChange={v => setField('status', v)}>
                <SelectTrigger id="ct-status" className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['draft','active','expired','renewed','terminated'].map(s => (
                    <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="ct-notice-days" className="text-xs">Notice Days</Label>
              <Input id="ct-notice-days" type="number" className="h-8 text-sm" value={form.notice_days}
                onChange={e => setField('notice_days', e.target.value)} />
            </div>

            <div className="col-span-2 space-y-1">
              <Label htmlFor="ct-notes" className="text-xs">Notes</Label>
              <Textarea id="ct-notes" className="text-sm resize-none" rows={2} value={form.notes}
                onChange={e => setField('notes', e.target.value)} />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              {editingId ? 'Update' : 'Create'}
            </Button>
          </div>
        </div>
      )}

      {/* Contract cards */}
      {contracts.length === 0 && !showForm ? (
        <div className="text-center py-10 text-muted-foreground text-sm">
          No contracts yet. Click <span className="font-medium text-foreground">"New Contract"</span> above to add one.
        </div>
      ) : (
        <div className="space-y-3">
          {contracts.map(contract => {
            const typeInfo = CONTRACT_TYPES.find(t => t.value === contract.contract_type);
            const expiring  = contract.is_expiring_soon;
            const expired   = contract.is_expired;

            return (
              <div
                key={contract.id}
                className={cn(
                  'rounded-lg border p-3 space-y-2 transition-colors',
                  expiring && contract.status === 'active'
                    ? 'border-orange-300 bg-orange-50'
                    : expired && contract.status !== 'expired'
                    ? 'border-red-200 bg-red-50'
                    : 'bg-card'
                )}
              >
                {/* Top row */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className={cn('text-xs', typeInfo?.color ?? '')} variant="outline">
                      {contract.label}
                    </Badge>
                    <Badge className={cn('text-xs', STATUS_COLORS[contract.status] ?? '')} variant="outline">
                      {contract.status}
                    </Badge>
                    {expiring && contract.status === 'active' && (
                      <Badge variant="outline" className="text-xs bg-orange-100 text-orange-700 border-orange-300">
                        ⚠ Expiring in {contract.days_remaining}d
                      </Badge>
                    )}
                  </div>
                  {editing && (
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(contract)}
                        className="text-muted-foreground hover:text-foreground transition-colors">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => setDeleteId(contract.id)}
                        className="text-muted-foreground hover:text-red-600 transition-colors">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Dates */}
                <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                  <div><span className="font-medium text-foreground">Start:</span> {contract.start_date}</div>
                  <div>
                    <span className="font-medium text-foreground">End:</span>{' '}
                    {contract.end_date ?? 'Open-ended'}
                  </div>
                  {contract.salary && (
                    <div>
                      <span className="font-medium text-foreground">Salary:</span>{' '}
                      {parseFloat(contract.salary).toLocaleString()} {contract.currency}
                    </div>
                  )}
                  {contract.allowance && (
                    <div>
                      <span className="font-medium text-foreground">Allowance:</span>{' '}
                      {parseFloat(contract.allowance).toLocaleString()} {contract.currency}
                    </div>
                  )}
                </div>

                {/* PDF */}
                <div className="flex items-center gap-2">
                  {contract.file_url ? (
                    <a href={contract.file_url} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-blue-600 hover:underline">
                      <FileText className="h-3.5 w-3.5" /> View PDF
                    </a>
                  ) : (
                    <span className="text-xs text-muted-foreground">No PDF attached</span>
                  )}
                  {editing && (
                    <>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf"
                        className="hidden"
                        onChange={e => {
                          const f = e.target.files?.[0];
                          if (f) handleUpload(contract.id, f);
                          e.target.value = '';
                        }}
                        id={`pdf-upload-${contract.id}`}
                      />
                      <label htmlFor={`pdf-upload-${contract.id}`}
                        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer transition-colors">
                        {uploadingId === contract.id
                          ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          : <Upload className="h-3.5 w-3.5" />}
                        Upload PDF
                      </label>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={open => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Contract?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the contract. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
