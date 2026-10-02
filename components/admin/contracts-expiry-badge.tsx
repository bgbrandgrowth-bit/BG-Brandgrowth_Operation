'use client';

import { useAlerts } from '@/contexts/alerts-context';
import { AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Shows a compact badge with the total count of contract issues
 * (expired + expiring soon). Uses the shared AlertsContext to avoid
 * duplicate API polling — the context already polls every 5 minutes.
 */
export function ContractsExpiryBadge() {
  const { countFor } = useAlerts();
  const count = countFor('/admin/contracts');

  if (count === 0) return null;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        'bg-orange-100 text-orange-700 border border-orange-300'
      )}
      title={`${count} contract issue${count !== 1 ? 's' : ''} need attention`}
    >
      <AlertTriangle className="h-3 w-3" />
      {count}
    </span>
  );
}
