'use client';

import { useCallback, useEffect, useState } from 'react';
import { timeLogApi, TimeLogEntry, TimeLogSummary } from '@/lib/production-api';
import { Timer, Plus, Pencil, Trash2, ChevronDown, ChevronUp, Clock } from 'lucide-react';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtMinutes(m: number): string {
  const h = Math.floor(m / 60);
  const min = m % 60;
  if (h === 0) return `${min}m`;
  if (min === 0) return `${h}h`;
  return `${h}h ${min}m`;
}

// ─── Log Form ─────────────────────────────────────────────────────────────────

interface LogFormProps {
  initial?: { minutes: number; note: string; logged_at: string };
  onSave: (data: { minutes: number; note: string; logged_at: string }) => Promise<void>;
  onCancel: () => void;
}

function LogForm({ initial, onSave, onCancel }: LogFormProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [hours, setHours]       = useState(initial ? String(Math.floor(initial.minutes / 60)) : '');
  const [mins, setMins]         = useState(initial ? String(initial.minutes % 60) : '');
  const [note, setNote]         = useState(initial?.note ?? '');
  const [date, setDate]         = useState(initial?.logged_at ?? today);
  const [saving, setSaving]     = useState(false);
  const [err, setErr]           = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const totalMins = (parseInt(hours || '0') * 60) + parseInt(mins || '0');
    if (totalMins < 1) { setErr('Enter at least 1 minute.'); return; }
    if (totalMins > 1440) { setErr('Cannot log more than 24 hours at once.'); return; }
    setSaving(true);
    try {
      await onSave({ minutes: totalMins, note: note.trim(), logged_at: date });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-zinc-50 rounded-xl border border-zinc-200 p-3 space-y-2.5">
      <p className="text-xs font-semibold text-zinc-700">{initial ? 'Edit time entry' : 'Log time'}</p>

      {/* Duration row */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 flex-1">
          <input
            type="number"
            min={0}
            max={23}
            value={hours}
            onChange={e => setHours(e.target.value)}
            placeholder="0"
            className="w-14 rounded-lg border border-zinc-200 px-2 py-1.5 text-sm text-center focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none"
          />
          <span className="text-xs text-zinc-500">h</span>
          <input
            type="number"
            min={0}
            max={59}
            value={mins}
            onChange={e => setMins(e.target.value)}
            placeholder="0"
            className="w-14 rounded-lg border border-zinc-200 px-2 py-1.5 text-sm text-center focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none"
          />
          <span className="text-xs text-zinc-500">min</span>
        </div>

        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          className="rounded-lg border border-zinc-200 px-2 py-1.5 text-xs focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none"
        />
      </div>

      <input
        type="text"
        value={note}
        onChange={e => setNote(e.target.value)}
        placeholder="Note (optional)"
        maxLength={500}
        className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none"
      />

      {err && <p className="text-xs text-red-500">{err}</p>}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className="flex-1 h-8 rounded-lg bg-blue-500 text-white text-xs font-medium hover:bg-blue-600 disabled:opacity-50 transition-colors"
        >
          {saving ? 'Saving…' : (initial ? 'Update' : 'Log time')}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="h-8 px-3 rounded-lg border border-zinc-200 text-xs text-zinc-600 hover:bg-zinc-100 transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface TimeTrackingWidgetProps {
  taskId: number;
  currentUserId: number | null;
  compact?: boolean;
}

export function TimeTrackingWidget({ taskId, currentUserId, compact = false }: TimeTrackingWidgetProps) {
  const [summary, setSummary]   = useState<TimeLogSummary | null>(null);
  const [loading, setLoading]   = useState(true);
  const [showLog, setShowLog]   = useState(false);
  const [showList, setShowList] = useState(!compact);
  const [editing, setEditing]   = useState<TimeLogEntry | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await timeLogApi.list(taskId);
      setSummary(data as TimeLogSummary);
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => { load(); }, [load]);

  async function handleCreate(data: { minutes: number; note: string; logged_at: string }) {
    const entry = await timeLogApi.create(taskId, data);
    setSummary(prev => prev ? {
      logs: [entry as TimeLogEntry, ...prev.logs],
      total_minutes: prev.total_minutes + (entry as TimeLogEntry).minutes,
      total_hours: Math.round(((prev.total_minutes + (entry as TimeLogEntry).minutes) / 60) * 10) / 10,
    } : null);
    setShowLog(false);
    load(); // refresh totals from server
  }

  async function handleUpdate(data: { minutes: number; note: string; logged_at: string }) {
    if (!editing) return;
    const updated = await timeLogApi.update(editing.id, data);
    setSummary(prev => prev ? {
      ...prev,
      logs: prev.logs.map(l => l.id === editing.id ? updated as TimeLogEntry : l),
    } : null);
    setEditing(null);
    load();
  }

  async function handleDelete(id: number) {
    await timeLogApi.destroy(id);
    setSummary(prev => prev ? {
      ...prev,
      logs: prev.logs.filter(l => l.id !== id),
    } : null);
    load();
  }

  const logs = summary?.logs ?? [];
  const total = summary?.total_minutes ?? 0;

  return (
    <div className="space-y-2">
      {/* Summary bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setShowList(v => !v)}
          className="flex items-center gap-1.5 text-xs font-semibold text-zinc-600 uppercase tracking-wide hover:text-zinc-800 transition-colors"
        >
          <Timer className="h-3.5 w-3.5" />
          Time tracked
          <span className={`font-normal ${total > 0 ? 'text-blue-500' : 'text-zinc-400'}`}>
            {loading ? '…' : fmtMinutes(total)}
          </span>
          {showList ? <ChevronUp className="h-3 w-3 text-zinc-400" /> : <ChevronDown className="h-3 w-3 text-zinc-400" />}
        </button>

        <button
          onClick={() => { setShowLog(v => !v); setEditing(null); }}
          className="text-xs text-blue-500 hover:text-blue-600 flex items-center gap-1 transition-colors"
        >
          <Plus className="h-3 w-3" /> Log time
        </button>
      </div>

      {/* Log form */}
      {showLog && !editing && (
        <LogForm onSave={handleCreate} onCancel={() => setShowLog(false)} />
      )}

      {/* Edit form */}
      {editing && (
        <LogForm
          initial={{ minutes: editing.minutes, note: editing.note ?? '', logged_at: editing.logged_at }}
          onSave={handleUpdate}
          onCancel={() => setEditing(null)}
        />
      )}

      {/* Entries */}
      {showList && !loading && logs.length > 0 && (
        <div className="space-y-1">
          {logs.map(log => (
            <div key={log.id} className="flex items-start gap-2 p-2 rounded-lg hover:bg-zinc-50 group border border-transparent hover:border-zinc-100 transition-colors">
              <Clock className="h-3.5 w-3.5 text-zinc-400 mt-0.5 shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-xs font-semibold text-zinc-800">{fmtMinutes(log.minutes)}</span>
                  <span className="text-[11px] text-zinc-400">{log.user?.name}</span>
                  <span className="text-[11px] text-zinc-400">· {log.logged_at}</span>
                </div>
                {log.note && <p className="text-xs text-zinc-500 truncate">{log.note}</p>}
              </div>
              {log.user_id === currentUserId && (
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => { setEditing(log); setShowLog(false); }} className="p-0.5 text-zinc-400 hover:text-zinc-600 rounded">
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button onClick={() => handleDelete(log.id)} className="p-0.5 text-zinc-400 hover:text-red-500 rounded">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showList && !loading && logs.length === 0 && !showLog && (
        <p className="text-xs text-zinc-400 text-center py-1">No time logged yet</p>
      )}
    </div>
  );
}
