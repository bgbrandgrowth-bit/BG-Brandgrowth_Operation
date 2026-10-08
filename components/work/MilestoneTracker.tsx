'use client';

import { useCallback, useEffect, useState } from 'react';
import { milestoneApi, ProdMilestone, ProdDeliverable } from '@/lib/production-api';
import {
  Flag, Plus, Pencil, Trash2, ChevronDown, ChevronUp, Calendar, Layers,
} from 'lucide-react';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const STATUS_META: Record<
  ProdMilestone['status'],
  { label: string; dot: string; ring: string; card: string; badge: string; dateColor: string }
> = {
  pending:     { label: 'Pending',     dot: 'bg-zinc-300',    ring: 'ring-zinc-200',    card: 'bg-white border-gray-200 hover:border-gray-300',       badge: 'bg-zinc-100 text-zinc-500',          dateColor: 'text-gray-400'  },
  in_progress: { label: 'In Progress', dot: 'bg-blue-500',    ring: 'ring-blue-200',    card: 'bg-blue-50 border-blue-200',                           badge: 'bg-blue-100 text-blue-700',          dateColor: 'text-blue-500'  },
  completed:   { label: 'Completed',   dot: 'bg-emerald-500', ring: 'ring-emerald-200', card: 'bg-gray-50 border-gray-100',                           badge: 'bg-emerald-100 text-emerald-700',    dateColor: 'text-gray-400'  },
  blocked:     { label: 'Blocked',     dot: 'bg-red-400',     ring: 'ring-red-200',     card: 'bg-red-50 border-red-200',                             badge: 'bg-red-100 text-red-600',            dateColor: 'text-red-500'   },
};

function fmtDate(d: string | null): string {
  if (!d) return '';
  return new Date(d + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function parseLocalDate(dateStr: string | null | undefined): Date | null {
  if (!dateStr) return null;
  const raw = String(dateStr).slice(0, 10);
  const [y, m, d] = raw.split("-").map(Number);
  if (y && m && d) {
    return new Date(y, m - 1, d);
  }
  const parsed = new Date(dateStr);
  parsed.setHours(0, 0, 0, 0);
  return parsed;
}

function startOfDay(value: string | Date): Date {
  if (typeof value === 'string') {
    const parsed = parseLocalDate(value);
    if (parsed) return parsed;
  }
  const d = new Date(value);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isOverdue(milestone: ProdMilestone): boolean {
  return milestone.status !== 'completed' &&
    !!milestone.due_date &&
    startOfDay(milestone.due_date).getTime() < startOfDay(new Date()).getTime();
}

// ─── Milestone Form ───────────────────────────────────────────────────────────

interface MilestoneFormProps {
  initial?: Partial<ProdMilestone>;
  onSave: (data: { title: string; due_date: string; status: ProdMilestone['status']; description: string }) => Promise<void>;
  onCancel: () => void;
}

function MilestoneForm({ initial, onSave, onCancel }: MilestoneFormProps) {
  const [title, setTitle]   = useState(initial?.title ?? '');
  const [dueDate, setDue]   = useState(initial?.due_date ?? '');
  const [status, setStatus] = useState<ProdMilestone['status']>(initial?.status ?? 'pending');
  const [desc, setDesc]     = useState(initial?.description ?? '');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try { await onSave({ title: title.trim(), due_date: dueDate, status, description: desc.trim() }); }
    finally { setSaving(false); }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-blue-200 shadow-sm p-3 space-y-2.5">
      <p className="text-xs font-semibold text-gray-600">{initial?.id ? 'Edit milestone' : 'New milestone'}</p>
      <input
        type="text" value={title} onChange={e => setTitle(e.target.value)}
        placeholder="Milestone title *" required autoFocus
        className="w-full rounded-lg border border-gray-200 px-2.5 py-1.5 text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none"
      />
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[11px] text-gray-500 mb-0.5 block">Due date</label>
          <input type="date" value={dueDate} onChange={e => setDue(e.target.value)}
            className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-xs focus:border-blue-400 outline-none" />
        </div>
        <div>
          <label className="text-[11px] text-gray-500 mb-0.5 block">Status</label>
          <select value={status} onChange={e => setStatus(e.target.value as ProdMilestone['status'])}
            className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-xs focus:border-blue-400 outline-none bg-white">
            <option value="pending">Pending</option>
            <option value="in_progress">In progress</option>
            <option value="completed">Completed</option>
            <option value="blocked">Blocked</option>
          </select>
        </div>
      </div>
      <textarea value={desc} onChange={e => setDesc(e.target.value)}
        placeholder="Notes (optional)" rows={2}
        className="w-full resize-none rounded-lg border border-gray-200 px-2.5 py-1.5 text-sm focus:border-blue-400 outline-none" />
      <div className="flex gap-2 justify-end">
        <button type="button" onClick={onCancel}
          className="h-7 px-3 rounded-lg border border-gray-200 text-xs text-gray-600 hover:bg-gray-50 transition-colors">Cancel</button>
        <button type="submit" disabled={saving || !title.trim()}
          className="h-7 px-3 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors">
          {saving ? 'Saving…' : (initial?.id ? 'Update' : 'Add')}
        </button>
      </div>
    </form>
  );
}

// ─── Deliverable status → milestone status mapping ───────────────────────────

const DEL_STATUS_MAP: Record<string, ProdMilestone['status']> = {
  pending:     'pending',
  in_progress: 'in_progress',
  review:      'in_progress',
  done:        'completed',
  cancelled:   'blocked',
};

const DEL_TYPE_COLOR: Record<string, string> = {
  design : 'bg-violet-100 text-violet-700',
  video  : 'bg-red-100 text-red-700',
  post   : 'bg-blue-100 text-blue-700',
  ads    : 'bg-amber-100 text-amber-700',
  copy   : 'bg-green-100 text-green-700',
  other  : 'bg-gray-100 text-gray-500',
};

// ─── Main Component ───────────────────────────────────────────────────────────

interface MilestoneTrackerProps {
  contractId: number;
  contractStart?: string | null;
  contractEnd?: string | null;
  canEdit?: boolean;
  deliverables?: ProdDeliverable[];
  selectedMonth?: string | null;
}

export function MilestoneTracker({
  contractId, contractStart = null, contractEnd = null, canEdit = false, deliverables = [], selectedMonth = null,
}: MilestoneTrackerProps) {
  const [milestones, setMilestones] = useState<ProdMilestone[]>([]);
  const [loading, setLoading]       = useState(true);
  const [collapsed, setCollapsed]   = useState(false);
  const [showForm, setShowForm]     = useState(false);
  const [editing, setEditing]       = useState<ProdMilestone | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await milestoneApi.list(contractId, { month: selectedMonth ?? undefined });
      const list = Array.isArray(data) ? data : [];
      setMilestones(list);
    } finally {
      setLoading(false);
    }
  }, [contractId, selectedMonth]);

  useEffect(() => { load(); }, [load]);

  async function handleCreate(data: { title: string; due_date: string; status: ProdMilestone['status']; description: string }) {
    const created = await milestoneApi.create(contractId, data);
    setMilestones(prev => [...prev, created as ProdMilestone]);
    setShowForm(false);
  }

  async function handleUpdate(data: { title: string; due_date: string; status: ProdMilestone['status']; description: string }) {
    if (!editing) return;
    const updated = await milestoneApi.update(editing.id, data);
    setMilestones(prev => prev.map(m => m.id === editing.id ? updated as ProdMilestone : m));
    setEditing(null);
  }

  async function handleDelete(id: number) {
    await milestoneApi.destroy(id);
    setMilestones(prev => prev.filter(m => m.id !== id));
  }

  async function cycleStatus(m: ProdMilestone) {
    if (!canEdit) return;
    const order: ProdMilestone['status'][] = ['pending', 'in_progress', 'completed', 'blocked'];
    const next = order[(order.indexOf(m.status) + 1) % order.length];
    const updated = await milestoneApi.update(m.id, { status: next });
    setMilestones(prev => prev.map(x => x.id === m.id ? updated as ProdMilestone : x));
  }

  // Derive rows: deliverables first (scoped by selectedMonth and sorted by due_date), then manual milestones
  const deliverableRows = (selectedMonth && selectedMonth !== 'all'
    ? deliverables.filter(d => {
        if (selectedMonth === 'unscheduled') return !d.due_date;
        const dMonth = String(d.due_date || '').slice(0, 7);
        return dMonth === selectedMonth;
      })
    : deliverables)
    .slice()
    .sort((a, b) => {
      if (!a.due_date && !b.due_date) return (a.id - b.id);
      if (!a.due_date) return 1;
      if (!b.due_date) return -1;
      return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
    });

  const completedDel = deliverableRows.filter(d => d.status === 'done').length;
  const completedMil = milestones.filter(m => m.status === 'completed').length;
  const totalRows    = deliverableRows.length + milestones.length;
  const totalDone    = completedDel + completedMil;
  const pct          = totalRows ? Math.round((totalDone / totalRows) * 100) : 0;

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">

      {/* ── Header ─────────────────────────────────────────────────── */}
      <div
        className="flex items-center justify-between px-4 py-3 cursor-pointer select-none hover:bg-gray-50 transition-colors"
        onClick={() => setCollapsed(v => !v)}
      >
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-indigo-50 flex items-center justify-center flex-shrink-0">
            <Flag className="h-3.5 w-3.5 text-indigo-500" />
          </div>
          <span className="text-sm font-semibold text-gray-800">Milestones</span>
          {totalRows > 0 && (
            <>
              <div className="flex items-center gap-1.5">
                <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-emerald-500' : 'bg-blue-500'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-[11px] text-gray-400 tabular-nums">{pct}%</span>
              </div>
              <span className="text-[11px] text-gray-400">{totalDone}/{totalRows} done</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
          {canEdit && !collapsed && (
            <button
              onClick={() => { setShowForm(v => !v); setEditing(null); }}
              className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg transition-colors"
            >
              <Plus className="h-3 w-3" /> Add
            </button>
          )}
          <button onClick={() => setCollapsed(v => !v)} className="text-gray-400 hover:text-gray-600 p-0.5">
            {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* ── Body ───────────────────────────────────────────────────── */}
      {!collapsed && (
        <div className="border-t border-gray-100 px-4 pt-3 pb-4">

          {/* Add form */}
          {showForm && !editing && (
            <div className="mb-4">
              <MilestoneForm onSave={handleCreate} onCancel={() => setShowForm(false)} />
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-8">
              <div className="h-5 w-5 border-2 border-gray-200 border-t-blue-500 rounded-full animate-spin" />
            </div>
          ) : totalRows === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-gray-400">
              <Layers className="h-8 w-8 mb-2 opacity-20" />
              <p className="text-sm font-medium">No deliverables yet</p>
              <p className="text-xs mt-1">Add deliverables to see milestones auto-populate</p>
            </div>
          ) : (
            <div className="relative">
              {/* Vertical spine */}
              <div className="absolute left-[13px] top-3 bottom-3 w-px bg-gray-200" />

              <div className="space-y-2">

                {/* ── Auto rows from deliverables ── */}
                {deliverableRows.map((d, idx) => {
                  const milStatus  = DEL_STATUS_MAP[d.status] ?? 'pending';
                  const meta       = STATUS_META[milStatus];
                  const overdue    = milStatus !== 'completed' && !!d.due_date
                    && startOfDay(d.due_date).getTime() < startOfDay(new Date()).getTime();
                  const taskDone   = (d.tasks ?? []).filter(t => t.status === 'done').length;
                  const taskTotal  = (d.tasks ?? []).length;

                  return (
                    <div key={`d-${d.id}`} className="relative pl-8 group">
                      <div className={`absolute left-[7px] top-3.5 w-[13px] h-[13px] rounded-full z-10 ring-2 ring-offset-2 ring-offset-white ${meta.dot} ${meta.ring}`} />
                      <div className={`rounded-lg border px-3 py-2.5 transition-all ${overdue ? 'bg-red-50 border-red-200' : meta.card}`}>
                        <div className="flex items-start gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[10px] font-bold text-gray-400">#{idx + 1}</span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold uppercase ${DEL_TYPE_COLOR[d.type] ?? 'bg-gray-100 text-gray-500'}`}>
                                {d.type}
                              </span>
                              <span className={`text-sm font-semibold leading-snug ${
                                d.status === 'done' ? 'line-through text-gray-400' : 'text-gray-800'
                              }`}>{d.name}</span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${overdue ? 'bg-red-100 text-red-600' : meta.badge}`}>
                                {overdue ? 'Overdue' : meta.label}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                              {d.due_date && (
                                <span className={`flex items-center gap-1 text-[11px] font-medium ${
                                  overdue ? 'text-red-500' : meta.dateColor
                                }`}>
                                  <Calendar className="h-3 w-3" />
                                  {overdue && '⚠ '}{fmtDate(d.due_date)}
                                </span>
                              )}
                              {taskTotal > 0 && (
                                <span className="text-[11px] text-gray-400">
                                  {taskDone}/{taskTotal} tasks
                                </span>
                              )}
                              {d.assigned_to_name && (
                                <span className="text-[11px] text-gray-400">→ {d.assigned_to_name}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* ── Manual milestone rows ── */}
                {milestones.map((m, idx) => {
                  if (editing?.id === m.id) {
                    return (
                      <div key={m.id} className="relative pl-8">
                        <div className="absolute left-[7px] top-2 w-[13px] h-[13px] rounded-full bg-blue-500 ring-2 ring-blue-200 ring-offset-2 ring-offset-white z-10" />
                        <MilestoneForm initial={m} onSave={handleUpdate} onCancel={() => setEditing(null)} />
                      </div>
                    );
                  }

                  const meta    = STATUS_META[m.status];
                  const overdue = isOverdue(m);

                  return (
                    <div key={m.id} className="relative pl-8 group">
                      <button
                        onClick={() => cycleStatus(m)}
                        title={canEdit ? 'Click to advance status' : meta.label}
                        className={`absolute left-[7px] top-3.5 w-[13px] h-[13px] rounded-full z-10 ring-2 ring-offset-2 ring-offset-white transition-transform ${
                          canEdit ? 'hover:scale-125 cursor-pointer' : 'cursor-default'
                        } ${meta.dot} ${meta.ring}`}
                      />
                      <div className={`rounded-lg border px-3 py-2.5 transition-all ${overdue ? 'bg-red-50 border-red-200' : meta.card}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[10px] font-bold text-gray-400">#{deliverableRows.length + idx + 1}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold uppercase bg-indigo-50 text-indigo-600">milestone</span>
                              <span className={`text-sm font-semibold leading-snug ${
                                m.status === 'completed' ? 'line-through text-gray-400' : 'text-gray-800'
                              }`}>{m.title}</span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${overdue ? 'bg-red-100 text-red-600' : meta.badge}`}>
                                {overdue ? 'Overdue' : meta.label}
                              </span>
                            </div>
                            {m.description && (
                              <p className="text-xs text-gray-500 mt-1 leading-relaxed">{m.description}</p>
                            )}
                            {m.due_date && (
                              <div className="flex items-center gap-1 mt-1.5">
                                <Calendar className={`h-3 w-3 ${overdue ? 'text-red-400' : 'text-gray-400'}`} />
                                <span className={`text-[11px] font-medium ${overdue ? 'text-red-500' : meta.dateColor}`}>
                                  {overdue && '⚠ '}{fmtDate(m.due_date)}
                                </span>
                              </div>
                            )}
                          </div>
                          {canEdit && (
                            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                              <button onClick={() => { setEditing(m); setShowForm(false); }}
                                className="p-1.5 rounded-md text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors">
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button onClick={() => handleDelete(m.id)}
                                className="p-1.5 rounded-md text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
