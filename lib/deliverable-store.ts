/**
 * Zustand store for shared deliverable state across components.
 * Provides optimistic updates so mutations are instant without full-page reloads.
 *
 * Usage:
 *   const { deliverables, addDeliverable, updateDeliverable, removeDeliverable } = useDeliverableStore()
 */

import { create } from "zustand"
import type { ProdDeliverable, ProdTask, ProdSubtask } from "./production-api"
import { productionApi } from "./production-api"

// ─── Types ────────────────────────────────────────────────────────────────────

interface DeliverableStore {
  // State
  deliverables: ProdDeliverable[]
  users: { id: number; name: string }[]
  loading: boolean
  currentContractId: number | null

  // Sync actions (fetch from server)
  fetchDeliverables: (contractId: number) => Promise<void>
  fetchUsers: () => Promise<void>

  // Optimistic deliverable mutations
  addDeliverable:    (d: ProdDeliverable) => void
  updateDeliverable: (id: number, patch: Partial<ProdDeliverable>) => void
  removeDeliverable: (id: number) => void

  // Optimistic task mutations
  addTask:    (deliverableId: number, task: ProdTask) => void
  updateTask: (deliverableId: number, taskId: number, patch: Partial<ProdTask>) => void
  removeTask: (deliverableId: number, taskId: number) => void

  // Optimistic subtask mutations
  updateSubtask: (deliverableId: number, taskId: number, subtaskId: number, patch: Partial<ProdSubtask>) => void
  removeSubtask: (deliverableId: number, taskId: number, subtaskId: number) => void

  // Reset
  reset: () => void
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useDeliverableStore = create<DeliverableStore>((set, get) => ({
  deliverables:      [],
  users:             [],
  loading:           false,
  currentContractId: null,

  // ── Fetch ──────────────────────────────────────────────────────────────────

  fetchDeliverables: async (contractId: number) => {
    set({ loading: true, currentContractId: contractId })
    try {
      const res = await productionApi.getBundle(contractId)
      const bundle = (res as any)?.data ?? res
      set({ deliverables: bundle?.deliverables ?? [], loading: false })
    } catch {
      set({ loading: false })
    }
  },

  fetchUsers: async () => {
    try {
      const res = await productionApi.getUsers()
      const data = (res as any)?.data ?? []
      set({ users: data.map((u: any) => ({ id: u.id, name: u.name })) })
    } catch {}
  },

  // ── Deliverable mutations ──────────────────────────────────────────────────

  addDeliverable: (d) =>
    set(s => ({ deliverables: [...s.deliverables, d] })),

  updateDeliverable: (id, patch) =>
    set(s => ({
      deliverables: s.deliverables.map(d => d.id === id ? { ...d, ...patch } : d),
    })),

  removeDeliverable: (id) =>
    set(s => ({ deliverables: s.deliverables.filter(d => d.id !== id) })),

  // ── Task mutations ─────────────────────────────────────────────────────────

  addTask: (deliverableId, task) =>
    set(s => ({
      deliverables: s.deliverables.map(d =>
        d.id === deliverableId
          ? { ...d, tasks: [...(d.tasks ?? []), task] }
          : d
      ),
    })),

  updateTask: (deliverableId, taskId, patch) =>
    set(s => ({
      deliverables: s.deliverables.map(d =>
        d.id === deliverableId
          ? {
              ...d,
              tasks: (d.tasks ?? []).map(t => t.id === taskId ? { ...t, ...patch } : t),
            }
          : d
      ),
    })),

  removeTask: (deliverableId, taskId) =>
    set(s => ({
      deliverables: s.deliverables.map(d =>
        d.id === deliverableId
          ? { ...d, tasks: (d.tasks ?? []).filter(t => t.id !== taskId) }
          : d
      ),
    })),

  // ── Subtask mutations ──────────────────────────────────────────────────────

  updateSubtask: (deliverableId, taskId, subtaskId, patch) =>
    set(s => ({
      deliverables: s.deliverables.map(d =>
        d.id === deliverableId
          ? {
              ...d,
              tasks: (d.tasks ?? []).map(t =>
                t.id === taskId
                  ? {
                      ...t,
                      subtasks: (t.subtasks ?? []).map(st =>
                        st.id === subtaskId ? { ...st, ...patch } : st
                      ),
                    }
                  : t
              ),
            }
          : d
      ),
    })),

  removeSubtask: (deliverableId, taskId, subtaskId) =>
    set(s => ({
      deliverables: s.deliverables.map(d =>
        d.id === deliverableId
          ? {
              ...d,
              tasks: (d.tasks ?? []).map(t =>
                t.id === taskId
                  ? { ...t, subtasks: (t.subtasks ?? []).filter(st => st.id !== subtaskId) }
                  : t
              ),
            }
          : d
      ),
    })),

  // ── Reset ──────────────────────────────────────────────────────────────────

  reset: () => set({ deliverables: [], loading: false, currentContractId: null }),
}))

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Optimistic update helper — applies patch immediately, rolls back if API fails.
 *
 * @example
 * await optimistic(
 *   () => store.updateDeliverable(id, { status }),
 *   () => productionApi.updateDeliverable(id, { status }),
 *   () => store.updateDeliverable(id, { status: prevStatus })
 * )
 */
export async function optimistic(
  applyFn: () => void,
  apiFn:   () => Promise<any>,
  rollbackFn: () => void,
): Promise<void> {
  applyFn()
  try {
    await apiFn()
  } catch {
    rollbackFn()
  }
}
