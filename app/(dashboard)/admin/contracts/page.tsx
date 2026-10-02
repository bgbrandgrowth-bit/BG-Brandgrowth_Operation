'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Contract, contractsApi } from '@/lib/admin-api';
import { ContractsExpiryBadge } from '@/components/admin/contracts-expiry-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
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
import { Loader2, Search, FileText, UserCircle, AlertTriangle, RefreshCw, X, Pencil, Trash2 } from 'lucide-react';
import { cn, getAvatarUrl } from '@/lib/utils';

// â”€â”€â”€ Edit form state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface EditForm {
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

const CONTRACT_TYPE_OPTIONS = [
  { value: 'intern_weekly',    label: 'Intern (Weekly)' },
  { value: 'intern_probation', label: 'Intern Probation' },
  { value: 'staff_probation',  label: 'Staff Probation' },
  { value: 'staff_fulltime',   label: 'Full-time Staff' },
  { value: 'staff_parttime',   label: 'Part-time Staff' },
];

const CURRENCIES = ['USD', 'EUR', 'GBP', 'KHR', 'THB', 'VND', 'SGD', 'MYR'];

// â”€â”€â”€ Constants â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const STATUS_COLORS: Record<string, string> = {
  active:     'bg-green-100 text-green-700 border-green-300',
  draft:      'bg-gray-100 text-gray-600 border-gray-300',
  expired:    'bg-red-100 text-red-700 border-red-300',
  renewed:    'bg-blue-100 text-blue-700 border-blue-300',
  terminated: 'bg-rose-100 text-rose-700 border-rose-300',
};

const TYPE_LABELS: Record<string, string> = {
  intern_weekly:    'Intern (Weekly)',
  intern_probation: 'Intern Probation',
  staff_probation:  'Staff Probation',
  staff_fulltime:   'Full-time',
  staff_parttime:   'Part-time',
};

function DaysCell({ contract }: { contract: Contract }) {
  if (!contract.end_date) return <span className="text-muted-foreground text-xs">Open-ended</span>;
  const d = contract.days_remaining ?? 0;

  if (contract.status !== 'active') {
    return <span className="text-muted-foreground text-xs">{contract.end_date}</span>;
  }
  if (d < 0) {
    return <span className="text-red-600 text-xs font-medium">Overdue {Math.abs(d)}d</span>;
  }
  if (d <= 7) {
    return <span className="text-red-600 text-xs font-semibold">{d}d left âš </span>;
  }
  if (d <= 30) {
    return <span className="text-orange-500 text-xs font-medium">{d}d left</span>;
  }
  return <span className="text-green-600 text-xs">{d}d left</span>;
}

// â”€â”€â”€ Stats card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface StatsCardProps {
  label: string;
  value: number;
  color: string;
  active: boolean;
  onClick: () => void;
}

function StatsCard({ label, value, color, active, onClick }: StatsCardProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'rounded-lg border px-3 py-2 text-left transition-all hover:shadow-sm',
        active ? 'ring-2 ring-primary border-primary bg-primary/5' : 'hover:border-muted-foreground/30',
        color
      )}
    >
      <div className="text-sm font-bold leading-none">{value}</div>
      <div className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider mt-1">{label}</div>
    </button>
  );
}

// â”€â”€â”€ Page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface Stats {
  total: number;
  active: number;
  expiring_soon: number;
  expired: number;
  draft: number;
}

export default function ContractsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [contracts, setContracts] = useState<Contract[]>([]);
  const [stats, setStats]         = useState<Stats>({ total: 0, active: 0, expiring_soon: 0, expired: 0, draft: 0 });
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState<string | null>(null);

  // Filters
  const [search, setSearch]             = useState(searchParams.get('search') ?? '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') ?? '');
  const [typeFilter, setTypeFilter]     = useState(searchParams.get('contract_type') ?? '');
  const [expiringSoon, setExpiringSoon] = useState(searchParams.get('expiring_soon') === '1');

  // Pagination
  const [page, setPage]         = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal]       = useState(0);
  const perPage = 25;

  // Alert banner dismiss
  const [alertDismissed, setAlertDismissed] = useState(false);

  // Edit dialog
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [editForm, setEditForm]               = useState<EditForm | null>(null);
  const [editSaving, setEditSaving]           = useState(false);
  const [editError, setEditError]             = useState<string | null>(null);

  // Delete confirmation
  const [deletingContract, setDeletingContract] = useState<Contract | null>(null);
  const [deleteLoading, setDeleteLoading]       = useState(false);

  // Reset dismiss when stats change (new data loaded)
  useEffect(() => { setAlertDismissed(false); }, [stats.expiring_soon, stats.expired]);

  // â”€â”€ Fetch â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await contractsApi.getOverview({
        search:        search || undefined,
        status:        statusFilter || undefined,
        contract_type: typeFilter || undefined,
        expiring_soon: expiringSoon || undefined,
        per_page:      perPage,
        page,
      });
      setContracts(Array.isArray(data.contracts) ? data.contracts : []);
      setStats(data.stats ?? { total: 0, active: 0, expiring_soon: 0, expired: 0, draft: 0 });
      setLastPage(data.meta?.last_page ?? 1);
      setTotal(data.meta?.total ?? 0);
    } catch {
      setError('Failed to load contracts. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, typeFilter, expiringSoon, page]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Reset to page 1 on filter change
  useEffect(() => { setPage(1); }, [search, statusFilter, typeFilter, expiringSoon]);

  // â”€â”€ Edit helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  const openEdit = (contract: Contract) => {
    setEditingContract(contract);
    setEditError(null);
    setEditForm({
      contract_type: contract.contract_type,
      start_date:    contract.start_date,
      end_date:      contract.end_date ?? '',
      salary:        contract.salary ?? '',
      allowance:     contract.allowance ?? '',
      currency:      contract.currency,
      status:        contract.status,
      notes:         contract.notes ?? '',
      notice_days:   String(contract.notice_days),
    });
  };

  const handleEditSave = async () => {
    if (!editingContract || !editForm) return;
    setEditSaving(true);
    setEditError(null);
    try {
      await contractsApi.update(editingContract.user_id, editingContract.id, {
        contract_type: editForm.contract_type,
        start_date:    editForm.start_date,
        end_date:      editForm.end_date || null,
        salary:        editForm.salary ? parseFloat(editForm.salary) : null,
        allowance:     editForm.allowance ? parseFloat(editForm.allowance) : null,
        currency:      editForm.currency,
        status:        editForm.status,
        notes:         editForm.notes || undefined,
        notice_days:   editForm.notice_days ? parseInt(editForm.notice_days) : 30,
      });
      setEditingContract(null);
      setEditForm(null);
      fetchData();
    } catch {
      setEditError('Failed to save. Please try again.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingContract) return;
    setDeleteLoading(true);
    try {
      await contractsApi.delete(deletingContract.user_id, deletingContract.id);
      setDeletingContract(null);
      fetchData();
    } catch {
      setError('Failed to delete contract.');
    } finally {
      setDeleteLoading(false);
    }
  };

  // â”€â”€ Render â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  return (
    <div className="w-full p-3 md:p-4 space-y-3">

      {/* ── Page Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-border/40">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm md:text-base font-bold text-foreground leading-tight">Staff Contracts &amp; Renewals</h1>
            <ContractsExpiryBadge />
          </div>
          <p className="text-[11px] text-muted-foreground">{total} contract{total !== 1 ? 's' : ''} total · employment agreements &amp; notice periods</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => fetchData()} className="h-7 px-2.5 text-xs gap-1.5">
          <RefreshCw className="h-3 w-3" /> Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        <StatsCard label="Total" value={stats.total} color="bg-card/80"
          active={!statusFilter && !expiringSoon}
          onClick={() => { setStatusFilter(''); setExpiringSoon(false); }} />
        <StatsCard label="Active" value={stats.active} color="bg-green-500/10 text-green-700 dark:text-green-300"
          active={statusFilter === 'active' && !expiringSoon}
          onClick={() => { setStatusFilter('active'); setExpiringSoon(false); }} />
        <StatsCard label="Expiring Soon" value={stats.expiring_soon} color="bg-orange-500/10 text-orange-700 dark:text-orange-300"
          active={expiringSoon}
          onClick={() => { setExpiringSoon(v => !v); setStatusFilter(''); }} />
        <StatsCard label="Expired" value={stats.expired} color="bg-red-500/10 text-red-700 dark:text-red-300"
          active={statusFilter === 'expired'}
          onClick={() => { setStatusFilter('expired'); setExpiringSoon(false); }} />
        <StatsCard label="Draft" value={stats.draft} color="bg-muted/60 text-muted-foreground"
          active={statusFilter === 'draft'}
          onClick={() => { setStatusFilter('draft'); setExpiringSoon(false); }} />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search name or ID..."
            className="pl-8 h-9"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <Select value={typeFilter || '__all__'} onValueChange={v => setTypeFilter(v === '__all__' ? '' : v)}>
          <SelectTrigger className="h-9 w-44">
            <SelectValue placeholder="All Types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All Types</SelectItem>
            {Object.entries(TYPE_LABELS).map(([v, l]) => (
              <SelectItem key={v} value={v}>{l}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={statusFilter || '__all__'} onValueChange={v => setStatusFilter(v === '__all__' ? '' : v)}>
          <SelectTrigger className="h-9 w-36">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All Status</SelectItem>
            {['active','draft','expired','renewed','terminated'].map(s => (
              <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          variant={expiringSoon ? 'default' : 'outline'}
          size="sm"
          className="h-9 gap-1"
          onClick={() => setExpiringSoon(v => !v)}
        >
          <AlertTriangle className="h-4 w-4" /> Expiring Soon
        </Button>
      </div>

      {/* Expiring / Expired alert banner */}
      {!alertDismissed && !loading && (stats.expiring_soon > 0 || stats.expired > 0) && (
        <div className={`relative flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${
          stats.expiring_soon > 0 && stats.expired > 0
            ? 'bg-red-50 border-red-300 text-red-800'
            : stats.expired > 0
            ? 'bg-red-50 border-red-300 text-red-800'
            : 'bg-orange-50 border-orange-300 text-orange-800'
        }`}>
          <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <div className="flex-1">
            <p className="font-semibold">Contract Attention Required</p>
            <ul className="mt-1 space-y-0.5 text-xs">
              {stats.expired > 0 && (
                <li>
                  <button
                    className="underline underline-offset-2 hover:opacity-75"
                    onClick={() => { setStatusFilter('expired'); setExpiringSoon(false); setAlertDismissed(true); }}
                  >
                    {stats.expired} contract{stats.expired !== 1 ? 's' : ''} have expired
                  </button>
                </li>
              )}
              {stats.expiring_soon > 0 && (
                <li>
                  <button
                    className="underline underline-offset-2 hover:opacity-75"
                    onClick={() => { setExpiringSoon(true); setStatusFilter(''); setAlertDismissed(true); }}
                  >
                    {stats.expiring_soon} active contract{stats.expiring_soon !== 1 ? 's' : ''} expiring within 30 days
                  </button>
                </li>
              )}
            </ul>
          </div>
          <button
            onClick={() => setAlertDismissed(true)}
            className="text-current opacity-60 hover:opacity-100 transition-opacity"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Start Date</TableHead>
              <TableHead>End Date / Remaining</TableHead>
              <TableHead>Salary / Allowance</TableHead>
              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                </TableCell>
              </TableRow>
            ) : contracts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-12 text-muted-foreground text-sm">
                  No contracts found.
                </TableCell>
              </TableRow>
            ) : (
              contracts.map(contract => (
                <TableRow
                  key={contract.id}
                  className={cn(
                    contract.is_expiring_soon && contract.status === 'active'
                      ? 'bg-orange-50/50'
                      : ''
                  )}
                >
                  {/* Employee */}
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getAvatarUrl(contract.user) ? (
                        <img src={getAvatarUrl(contract.user)!} alt="" className="h-7 w-7 rounded-full object-cover" />
                      ) : (
                        <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center text-xs font-medium">
                          {contract.user?.name?.[0] ?? '?'}
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-medium leading-none">{contract.user?.name}</p>
                        <p className="text-xs text-muted-foreground">{contract.user?.employee_id}</p>
                      </div>
                    </div>
                  </TableCell>

                  {/* Type */}
                  <TableCell>
                    <span className="text-xs">{TYPE_LABELS[contract.contract_type] ?? contract.contract_type}</span>
                  </TableCell>

                  {/* Status */}
                  <TableCell>
                    <Badge variant="outline" className={cn('text-xs', STATUS_COLORS[contract.status] ?? '')}>
                      {contract.status}
                    </Badge>
                  </TableCell>

                  {/* Start */}
                  <TableCell className="text-xs text-muted-foreground">{contract.start_date}</TableCell>

                  {/* Days remaining */}
                  <TableCell><DaysCell contract={contract} /></TableCell>

                  {/* Salary + Allowance */}
                  <TableCell className="text-xs text-muted-foreground">
                    <div className="space-y-0.5">
                      {contract.salary
                        ? <div>{parseFloat(contract.salary).toLocaleString()} <span className="text-muted-foreground/70">{contract.currency}</span></div>
                        : <div>â€”</div>}
                      {contract.allowance && parseFloat(contract.allowance) > 0 && (
                        <div className="text-muted-foreground/70">
                          +{parseFloat(contract.allowance).toLocaleString()} allowance
                        </div>
                      )}
                    </div>
                  </TableCell>

                  {/* Actions */}
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {contract.file_url && (
                        <a href={contract.file_url} target="_blank" rel="noopener noreferrer"
                          title="View PDF"
                          className="text-muted-foreground hover:text-blue-600 transition-colors p-1">
                          <FileText className="h-4 w-4" />
                        </a>
                      )}
                      <button
                        title="Edit contract"
                        onClick={() => openEdit(contract)}
                        className="text-muted-foreground hover:text-foreground transition-colors p-1"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        title="Delete contract"
                        onClick={() => setDeletingContract(contract)}
                        className="text-muted-foreground hover:text-red-600 transition-colors p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        title="View User"
                        onClick={() => router.push(`/admin/users?user=${contract.user_id}&tab=contract`)}
                        className="text-muted-foreground hover:text-foreground transition-colors p-1"
                      >
                        <UserCircle className="h-4 w-4" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {lastPage > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            Page {page} of {lastPage} â€” {total} total
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage(p => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}

    {/* Edit Contract Dialog */}
    {editForm && (
      <Dialog open={!!editingContract} onOpenChange={open => { if (!open) { setEditingContract(null); setEditForm(null); } }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Contract â€” {editingContract?.user?.name}</DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="col-span-2 space-y-1">
              <Label htmlFor="ce-contract-type" className="text-xs">Contract Type</Label>
              <Select value={editForm.contract_type} onValueChange={v => setEditForm(f => f && ({ ...f, contract_type: v }))}>
                <SelectTrigger id="ce-contract-type" className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CONTRACT_TYPE_OPTIONS.map(t => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="ce-start-date" className="text-xs">Start Date</Label>
              <Input id="ce-start-date" type="date" className="h-8 text-sm" value={editForm.start_date}
                onChange={e => setEditForm(f => f && ({ ...f, start_date: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ce-end-date" className="text-xs">End Date</Label>
              <Input id="ce-end-date" type="date" className="h-8 text-sm" value={editForm.end_date}
                onChange={e => setEditForm(f => f && ({ ...f, end_date: e.target.value }))} />
            </div>

            <div className="space-y-1">
              <Label htmlFor="ce-salary" className="text-xs">Salary</Label>
              <Input id="ce-salary" type="number" className="h-8 text-sm" placeholder="0.00" value={editForm.salary}
                onChange={e => setEditForm(f => f && ({ ...f, salary: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ce-allowance" className="text-xs">Allowance</Label>
              <Input id="ce-allowance" type="number" className="h-8 text-sm" placeholder="0.00" value={editForm.allowance}
                onChange={e => setEditForm(f => f && ({ ...f, allowance: e.target.value }))} />
            </div>

            <div className="space-y-1">
              <Label htmlFor="ce-currency" className="text-xs">Currency</Label>
              <Select value={editForm.currency} onValueChange={v => setEditForm(f => f && ({ ...f, currency: v }))}>
                <SelectTrigger id="ce-currency" className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="ce-status" className="text-xs">Status</Label>
              <Select value={editForm.status} onValueChange={v => setEditForm(f => f && ({ ...f, status: v }))}>
                <SelectTrigger id="ce-status" className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['draft','active','expired','renewed','terminated'].map(s => (
                    <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="ce-notice-days" className="text-xs">Notice Days</Label>
              <Input id="ce-notice-days" type="number" className="h-8 text-sm" value={editForm.notice_days}
                onChange={e => setEditForm(f => f && ({ ...f, notice_days: e.target.value }))} />
            </div>

            <div className="col-span-2 space-y-1">
              <Label htmlFor="ce-notes" className="text-xs">Notes</Label>
              <Textarea id="ce-notes" className="text-sm resize-none" rows={2} value={editForm.notes}
                onChange={e => setEditForm(f => f && ({ ...f, notes: e.target.value }))} />
            </div>
          </div>

          {editError && (
            <p className="text-xs text-red-600">{editError}</p>
          )}

          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => { setEditingContract(null); setEditForm(null); }}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleEditSave} disabled={editSaving}>
              {editSaving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )}

    {/* â”€â”€ Delete Confirmation â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
    <AlertDialog open={!!deletingContract} onOpenChange={open => !open && setDeletingContract(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Contract?</AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently delete the{' '}
            {deletingContract && (TYPE_LABELS[deletingContract.contract_type] ?? deletingContract.contract_type)}{' '}
            contract for <strong>{deletingContract?.user?.name}</strong>. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={deleteLoading}
            className="bg-red-600 hover:bg-red-700"
          >
            {deleteLoading && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </div>
  );
}