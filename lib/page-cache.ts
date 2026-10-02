/**
 * Lightweight in-memory page-level cache.
 * Each page stores its fetched data here so that on revisit it can
 * render immediately with stale data while refreshing in the background.
 *
 * TTL: 10 minutes — matches the api-client GET cache.
 */

export const PAGE_CACHE_TTL_MS = 2 * 60 * 1000   // 2 minutes (interactive pages)
export const REPORT_CACHE_TTL_MS = 10 * 60 * 1000 // 10 minutes (report pages — data changes rarely mid-session)

type CacheEntry<T> = { data: T; timestamp: number }

const store = new Map<string, CacheEntry<any>>()

export function getPageCache<T>(key: string): T | null {
  const entry = store.get(key)
  if (!entry) return null
  return entry.data as T
}

export function isPageCacheFresh(key: string, ttl = PAGE_CACHE_TTL_MS): boolean {
  const entry = store.get(key)
  if (!entry) return false
  return Date.now() - entry.timestamp <= ttl
}

export function setPageCache<T>(key: string, data: T): void {
  store.set(key, { data, timestamp: Date.now() })
}

export function clearPageCache(key: string): void {
  store.delete(key)
}

// ── Named page cache keys ─────────────────────────────────────────────────
export const PAGE_KEYS = {
  // ── Interactive pages (2 min TTL) ──────────────────────────────────────────
  ATTENDANCE:          'attendance',
  LEAVE:               'leave',
  HOLIDAYS:            'holidays',
  TASKS:               'work_tasks',
  TEMPLATES:           'admin_templates',
  CONTRACTS:           'admin_contracts',
  ROLES:               'admin_roles',
  ORG:                 'admin_org',
  SERVICES:            'admin_services',
  CRM:                 'crm',
  DAILY_REPORTS:       'daily_reports',
  PROFILE:             'profile',
  WORK_CONTRACTS:      'work_contracts',
  // ── Report pages (10 min TTL) ───────────────────────────────────────────────
  REPORT_OPERATIONS:   'report_operations',
  REPORT_DIRECTOR:     'report_director',
  REPORT_DELIVERABLE:  'report_deliverable_detail',
  REPORT_DAILY_TASKS:  'report_daily_tasks',
  REPORT_MONTHLY_OPS:  'report_monthly_ops',
  REPORT_CONTRACT_UTIL:'report_contract_util',
} as const
