'use client';

import { useEffect, useState, useCallback } from 'react';
import { activityLogApi, ActivityLogEntry } from '@/lib/production-api';
import { Clock, PlusCircle, Pencil, Trash2, CheckCircle2, XCircle,
         RotateCcw, MessageSquare, Paperclip, Timer, RefreshCw } from 'lucide-react';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7)  return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

const ACTION_META: Record<string, { label: string; Icon: React.ElementType; color: string }> = {
  created:              { label: 'Created',          Icon: PlusCircle,     color: 'text-emerald-500' },
  updated:              { label: 'Updated',          Icon: Pencil,         color: 'text-blue-500'    },
  deleted:              { label: 'Deleted',          Icon: Trash2,         color: 'text-red-500'     },
  approved:             { label: 'Approved',         Icon: CheckCircle2,   color: 'text-green-600'   },
  rejected:             { label: 'Rejected',         Icon: XCircle,        color: 'text-red-500'     },
  restored:             { label: 'Restored',         Icon: RotateCcw,      color: 'text-purple-500'  },
  commented:            { label: 'Commented',        Icon: MessageSquare,  color: 'text-sky-500'     },
  attachment_uploaded:  { label: 'File uploaded',    Icon: Paperclip,      color: 'text-orange-500'  },
  time_logged:          { label: 'Time logged',      Icon: Timer,          color: 'text-amber-500'   },
  permanently_deleted:  { label: 'Permanently deleted', Icon: Trash2,      color: 'text-red-700'     },
};

function ActionPill({ action }: { action: string }) {
  const meta = ACTION_META[action] ?? { label: action, Icon: RefreshCw, color: 'text-zinc-400' };
  const { Icon, color, label } = meta;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${color}`}>
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

function ChangeDiff({ before, after }: { before: Record<string, unknown> | null; after: Record<string, unknown> | null }) {
  if (!before && !after) return null;

  const keys = Array.from(new Set([
    ...Object.keys(before ?? {}),
    ...Object.keys(after ?? {}),
  ])).filter(k => !['updated_at', 'created_at', 'deleted_at'].includes(k));

  const changed = keys.filter(k => {
    const b = JSON.stringify((before ?? {})[k]);
    const a = JSON.stringify((after ?? {})[k]);
    return b !== a;
  });

  if (!changed.length) return null;

  return (
    <div className="mt-1 space-y-0.5">
      {changed.map(k => (
        <div key={k} className="flex items-start gap-1 text-xs text-zinc-500">
          <span className="font-mono text-zinc-400 shrink-0">{k}:</span>
          {before && (before)[k] !== undefined && (
            <span className="line-through text-red-400 max-w-[120px] truncate">
              {String((before)[k] ?? '—')}
            </span>
          )}
          {after && (after)[k] !== undefined && (
            <span className="text-emerald-600 max-w-[120px] truncate">
              → {String((after)[k] ?? '—')}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface ActivityFeedProps {
  /** Pass 'CrmContract' or 'ProdDeliverable' etc. */
  modelType: string;
  modelId: number;
  className?: string;
}

export function ActivityFeed({ modelType, modelId, className = '' }: ActivityFeedProps) {
  const [logs, setLogs]     = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await activityLogApi.forModel(modelType, modelId);
      setLogs(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  }, [modelType, modelId]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div className={`flex items-center justify-center py-12 ${className}`}>
        <div className="h-5 w-5 border-2 border-zinc-300 border-t-blue-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!logs.length) {
    return (
      <div className={`flex flex-col items-center justify-center py-12 text-zinc-400 ${className}`}>
        <Clock className="h-8 w-8 mb-2 opacity-40" />
        <p className="text-sm">No activity yet</p>
      </div>
    );
  }

  return (
    <div className={`space-y-0 ${className}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-zinc-500 uppercase tracking-wide">
          Activity · {logs.length} events
        </span>
        <button onClick={load} className="text-xs text-zinc-400 hover:text-zinc-600 flex items-center gap-1">
          <RefreshCw className="h-3 w-3" /> Refresh
        </button>
      </div>

      <div className="relative">
        {/* Vertical connector line */}
        <div className="absolute left-3.5 top-0 bottom-0 w-px bg-zinc-100" />

        <div className="space-y-1">
          {logs.map((log) => {
            const isExp = !!expanded[log.id];
            const hasDiff = (log.before && Object.keys(log.before).length > 0) ||
                            (log.after  && Object.keys(log.after).length  > 0);

            return (
              <div key={log.id} className="relative pl-8">
                {/* Dot */}
                <div className="absolute left-2.5 top-3.5 h-2 w-2 rounded-full bg-zinc-300 ring-2 ring-white" />

                <div className="bg-white rounded-lg border border-zinc-100 px-3 py-2 hover:border-zinc-200 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <ActionPill action={log.action} />
                        <span className="text-xs text-zinc-600 truncate">
                          <span className="font-medium text-zinc-800">{log.user_name ?? 'System'}</span>
                          {log.model_label && (
                            <> · <span className="text-zinc-500">{log.model_label}</span></>
                          )}
                        </span>
                      </div>

                      {isExp && hasDiff && (
                        <ChangeDiff before={log.before} after={log.after} />
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[11px] text-zinc-400 whitespace-nowrap">
                        {relativeTime(log.created_at)}
                      </span>
                      {hasDiff && (
                        <button
                          onClick={() => setExpanded(e => ({ ...e, [log.id]: !e[log.id] }))}
                          className="text-zinc-300 hover:text-zinc-500 transition-colors"
                          title={isExp ? 'Collapse' : 'Show diff'}
                        >
                          <svg className={`h-3.5 w-3.5 transition-transform ${isExp ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
