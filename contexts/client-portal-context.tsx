"use client"

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react"
import {
  portalApi,
  PORTAL_KEY,
  getPortalToken,
  setPortalToken,
  clearPortalToken,
  type PortalClient,
  type PortalProject,
  type PortalContract,
  type PortalInvoice,
} from "@/lib/portal-api"

// ─── Notification type (exported) ────────────────────────────────────────────
export interface PortalNotification {
  id: string
  type: "project" | "billing" | "contract" | "request"
  title: string
  body: string
  ts: number
  read: boolean
}

export interface PortalRequest {
  id: number
  type: string
  title: string
  description: string | null
  status: string
  created_at: string
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const nKey = (type: string, id: number | string, status: string) => `${type}-${id}-${status}`

function detectChanges(
  prev: { projects: PortalProject[]; contracts: PortalContract[]; invoices: PortalInvoice[]; requests: PortalRequest[] },
  next: { projects: PortalProject[]; contracts: PortalContract[]; invoices: PortalInvoice[]; requests: PortalRequest[] },
  seenKeys: Set<string>
): PortalNotification[] {
  const notifs: PortalNotification[] = []
  const now = Date.now()

  // Project task changes
  for (const project of next.projects) {
    for (const task of project.tasks ?? []) {
      if (task.status === "review") {
        const k = nKey("task-review", task.id, task.status)
        if (!seenKeys.has(k)) {
          seenKeys.add(k)
          notifs.push({ id: `notif-${now}-${k}`, type: "project", title: "Task needs your review", body: `"${task.title}" in ${project.name} is waiting for your approval`, ts: now, read: false })
        }
      }
      if (task.status === "completed") {
        const k = nKey("task-done", task.id, task.status)
        if (!seenKeys.has(k)) {
          seenKeys.add(k)
          notifs.push({ id: `notif-${now}-${k}`, type: "project", title: "Task completed", body: `"${task.title}" in ${project.name} has been completed`, ts: now, read: false })
        }
      }
    }
    const prevProject = prev.projects.find(p => p.id === project.id)
    if (prevProject && prevProject.status !== project.status) {
      const k = nKey("project-status", project.id, project.status)
      if (!seenKeys.has(k)) {
        seenKeys.add(k)
        const lbl = project.status === "active" ? "is now active" : project.status === "on-hold" ? "has been put on hold" : project.status === "completed" ? "has been completed" : project.status
        notifs.push({ id: `notif-${now}-${k}`, type: "project", title: "Project update", body: `"${project.name}" ${lbl}`, ts: now, read: false })
      }
    }
  }

  // Contract changes
  for (const contract of next.contracts) {
    const prevContract = prev.contracts.find(c => c.id === contract.id)
    if (!prevContract) {
      const k = nKey("contract-new", contract.id, "new")
      if (!seenKeys.has(k)) {
        seenKeys.add(k)
        notifs.push({ id: `notif-${now}-${k}`, type: "contract", title: "New contract added", body: `"${contract.title}" has been added to your account`, ts: now, read: false })
      }
    }
    if (prevContract && prevContract.status !== contract.status) {
      const k = nKey("contract-status", contract.id, contract.status)
      if (!seenKeys.has(k)) {
        seenKeys.add(k)
        const lbl = contract.status === "active" ? "is now active" : contract.status === "completed" ? "has been completed" : contract.status === "cancelled" ? "has been cancelled" : `status: ${contract.status}`
        notifs.push({ id: `notif-${now}-${k}`, type: "contract", title: "Contract update", body: `"${contract.title}" ${lbl}`, ts: now, read: false })
      }
    }
  }

  // Invoice / billing changes
  for (const inv of next.invoices) {
    const prevInv = prev.invoices.find(i => i.id === inv.id)
    const label = inv.invoice_number ? `#${inv.invoice_number}` : `Invoice ${inv.id}`
    const fmtAmt = new Intl.NumberFormat("en-US", { style: "currency", currency: inv.currency ?? "USD", maximumFractionDigits: 0 }).format(inv.total_amount)
    if (!prevInv) {
      const k = nKey("invoice-new", inv.id, "new")
      if (!seenKeys.has(k)) {
        seenKeys.add(k)
        notifs.push({ id: `notif-${now}-${k}`, type: "billing", title: "New invoice received", body: `${label} for ${fmtAmt} is now available`, ts: now, read: false })
      }
    }
    if (prevInv && prevInv.status !== inv.status) {
      const k = nKey("invoice-status", inv.id, inv.status)
      if (!seenKeys.has(k)) {
        seenKeys.add(k)
        const lbl = inv.status === "paid" ? "has been marked as paid" : inv.status === "overdue" ? "is now overdue — please review" : inv.status === "sent" ? "has been sent" : `status changed to ${inv.status}`
        notifs.push({ id: `notif-${now}-${k}`, type: "billing", title: inv.status === "overdue" ? "Invoice overdue" : inv.status === "paid" ? "Invoice paid" : "Invoice update", body: `${label} ${lbl}`, ts: now, read: false })
      }
    }
  }

  // Work request status changes
  for (const req of next.requests) {
    const prevReq = prev.requests.find(r => r.id === req.id)
    if (prevReq && prevReq.status !== req.status) {
      const k = nKey("request-status", req.id, req.status)
      if (!seenKeys.has(k)) {
        seenKeys.add(k)
        const lbl =
          req.status === "in-progress" ? "is now in progress" :
          req.status === "completed"   ? "has been completed ✓" :
          req.status === "cancelled"   ? "has been cancelled" :
          req.status === "review"      ? "is ready for your review" :
          `status changed to ${req.status}`
        notifs.push({
          id: `notif-${now}-${k}`,
          type: "request",
          title: req.status === "completed" ? "Request completed" : req.status === "in-progress" ? "Request in progress" : "Request update",
          body: `"${req.title}" ${lbl}`,
          ts: now,
          read: false,
        })
      }
    }
  }

  return notifs
}

// ─── Types ────────────────────────────────────────────────────────────────────
interface PortalContextValue {
  // Auth
  token: string | null
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>
  logout: () => void

  // Data
  client: PortalClient | null
  projects: PortalProject[]
  contracts: PortalContract[]
  invoices: PortalInvoice[]
  loading: boolean
  error: string | null

  // Notifications
  notifications: PortalNotification[]
  unreadCount: number
  markRead: (id: string) => void
  markAllRead: () => void
  pushNotification: (n: Omit<PortalNotification, "id" | "ts" | "read">) => void

  // Actions
  refreshAll: () => void
  refreshContracts: () => void
  refreshInvoices: () => void
  refreshRequests: () => void

  // Requests
  requests: PortalRequest[]
}

const PortalContext = createContext<PortalContextValue | null>(null)

// ─── Provider ─────────────────────────────────────────────────────────────────
export function ClientPortalProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null)
  const [client, setClient] = useState<PortalClient | null>(null)
  const [projects, setProjects] = useState<PortalProject[]>([])
  const [contracts, setContracts] = useState<PortalContract[]>([])
  const [invoices, setInvoices] = useState<PortalInvoice[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Notifications
  const [notifications, setNotifications] = useState<PortalNotification[]>([])
  const seenKeysRef    = useRef<Set<string>>(new Set())
  const prevDataRef    = useRef<{ projects: PortalProject[]; contracts: PortalContract[]; invoices: PortalInvoice[]; requests: PortalRequest[] }>({ projects: [], contracts: [], invoices: [], requests: [] })
  const isFirstLoadRef = useRef(true)
  const [requests, setRequests] = useState<PortalRequest[]>([])

  const pushNotification = useCallback((n: Omit<PortalNotification, "id" | "ts" | "read">) => {
    const notif: PortalNotification = { ...n, id: `notif-manual-${Date.now()}-${Math.random()}`, ts: Date.now(), read: false }
    setNotifications(prev => [notif, ...prev].slice(0, 50))
  }, [])

  // Hydrate token from localStorage on mount
  useEffect(() => {
    const t = getPortalToken()
    if (t) setToken(t)
  }, [])

  const unreadCount = notifications.filter(n => !n.read).length

  const markRead = useCallback((id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
  }, [])

  const markAllRead = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
  }, [])

  // ─── Initial full load (shows loading spinner) ──────────────────────────────
  const fetchAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // 3 parallel calls instead of 4 — contracts come from meRes.contracts
      const [meRes, invoicesRes, reqsRes] = await Promise.all([
        portalApi.me(),
        portalApi.invoices(),
        portalApi.myRequests(),
      ])
      const newProjects: PortalProject[]  = Array.isArray(meRes?.projects) ? meRes.projects : []
      const newContracts: PortalContract[] = Array.isArray(meRes?.contracts) ? meRes.contracts : []
      const newInvoices: PortalInvoice[]  = Array.isArray(invoicesRes?.invoices) ? invoicesRes.invoices : Array.isArray(invoicesRes) ? invoicesRes : []
      const newRequests: PortalRequest[]  = Array.isArray(reqsRes?.requests) ? reqsRes.requests : Array.isArray(reqsRes) ? reqsRes : []

      if (meRes?.client) setClient(meRes.client)
      setProjects(newProjects)
      setContracts(newContracts)
      setInvoices(newInvoices)
      setRequests(newRequests)

      if (isFirstLoadRef.current) {
        // Seed seen-keys so existing data doesn't fire notifications
        const seed = new Set<string>()
        for (const p of newProjects) {
          for (const t of p.tasks ?? []) { seed.add(nKey("task-review", t.id, t.status)); seed.add(nKey("task-done", t.id, t.status)) }
          seed.add(nKey("project-status", p.id, p.status))
        }
        for (const c of newContracts) { seed.add(nKey("contract-new", c.id, "new")); seed.add(nKey("contract-status", c.id, c.status)) }
        for (const i of newInvoices) { seed.add(nKey("invoice-new", i.id, "new")); seed.add(nKey("invoice-status", i.id, i.status)) }
        for (const r of newRequests) { seed.add(nKey("request-status", r.id, r.status)) }
        seenKeysRef.current = seed
        isFirstLoadRef.current = false
      }
      prevDataRef.current = { projects: newProjects, contracts: newContracts, invoices: newInvoices, requests: newRequests }
    } catch {
      setError("Failed to load portal data.")
    } finally {
      setLoading(false)
    }
  }, [])

  // ─── Silent background poll — no loading spinner ────────────────────────────
  const silentRefresh = useCallback(async () => {
    if (isFirstLoadRef.current) return
    try {
      // 3 parallel calls — contracts come from meRes.contracts
      const [meRes, invoicesRes, reqsRes] = await Promise.all([
        portalApi.me(),
        portalApi.invoices(),
        portalApi.myRequests(),
      ])
      const newProjects: PortalProject[]  = Array.isArray(meRes?.projects) ? meRes.projects : []
      const newContracts: PortalContract[] = Array.isArray(meRes?.contracts) ? meRes.contracts : []
      const newInvoices: PortalInvoice[]  = Array.isArray(invoicesRes?.invoices) ? invoicesRes.invoices : Array.isArray(invoicesRes) ? invoicesRes : []
      const newRequests: PortalRequest[]  = Array.isArray(reqsRes?.requests) ? reqsRes.requests : Array.isArray(reqsRes) ? reqsRes : []

      const newNotifs = detectChanges(prevDataRef.current, { projects: newProjects, contracts: newContracts, invoices: newInvoices, requests: newRequests }, seenKeysRef.current)

      if (meRes?.client) setClient(meRes.client)
      setProjects(newProjects)
      setContracts(newContracts)
      setInvoices(newInvoices)
      setRequests(newRequests)
      prevDataRef.current = { projects: newProjects, contracts: newContracts, invoices: newInvoices, requests: newRequests }

      if (newNotifs.length > 0) setNotifications(prev => [...newNotifs, ...prev].slice(0, 50))
    } catch { /* silently ignore — never interrupt the user */ }
  }, [])

  const refreshContracts = useCallback(async () => {
    try {
      const res = await portalApi.contracts()
      const list: PortalContract[] = res?.contracts ?? res ?? []
      const newNotifs = detectChanges({ ...prevDataRef.current }, { ...prevDataRef.current, contracts: list }, seenKeysRef.current)
      setContracts(list)
      prevDataRef.current.contracts = list
      if (newNotifs.length > 0) setNotifications(prev => [...newNotifs, ...prev].slice(0, 50))
    } catch {}
  }, [])

  const refreshInvoices = useCallback(async () => {
    try {
      const res = await portalApi.invoices()
      const list: PortalInvoice[] = res?.invoices ?? res ?? []
      const newNotifs = detectChanges({ ...prevDataRef.current }, { ...prevDataRef.current, invoices: list }, seenKeysRef.current)
      setInvoices(list)
      prevDataRef.current.invoices = list
      if (newNotifs.length > 0) setNotifications(prev => [...newNotifs, ...prev].slice(0, 50))
    } catch {}
  }, [])

  const refreshRequests = useCallback(async () => {
    try {
      const res = await portalApi.myRequests()
      const list: PortalRequest[] = res?.requests ?? []
      const newNotifs = detectChanges({ ...prevDataRef.current }, { ...prevDataRef.current, requests: list }, seenKeysRef.current)
      setRequests(list)
      prevDataRef.current.requests = list
      if (newNotifs.length > 0) setNotifications(prev => [...newNotifs, ...prev].slice(0, 50))
    } catch {}
  }, [])

  // Fetch on auth + start 30s polling
  useEffect(() => {
    if (!token) return
    fetchAll()
    const interval = setInterval(silentRefresh, 30_000)
    return () => clearInterval(interval)
  }, [token, fetchAll, silentRefresh])

  const login = useCallback(async (email: string, password: string) => {
    try {
      const res = await portalApi.auth({ email, password })
      const tok = res?.access_token ?? res?.token
      if (tok) { setPortalToken(tok); setToken(tok); return { success: true } }
      return { success: false, error: res?.message ?? "Invalid credentials" }
    } catch {
      return { success: false, error: "Network error. Please try again." }
    }
  }, [])

  const logout = useCallback(() => {
    clearPortalToken()
    setToken(null); setClient(null); setProjects([]); setContracts([]); setInvoices([])
    setNotifications([]); setRequests([]); seenKeysRef.current = new Set(); isFirstLoadRef.current = true
    setError(null)
  }, [])

  return (
    <PortalContext.Provider
      value={{
        token, isAuthenticated: !!token, login, logout,
        client, projects, contracts, invoices, loading, error,
        notifications, unreadCount, markRead, markAllRead, pushNotification,
        refreshAll: silentRefresh, refreshContracts, refreshInvoices, refreshRequests,
        requests,
      }}
    >
      {children}
    </PortalContext.Provider>
  )
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useClientPortal() {
  const ctx = useContext(PortalContext)
  if (!ctx) throw new Error("useClientPortal must be used within ClientPortalProvider")
  return ctx
}
