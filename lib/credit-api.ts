import { apiClient } from './api-client';
import type { DeductTypeValue } from '@/lib/credit-constants';

// ── Types ──────────────────────────────────────────────────────────────────

export type DeductType = DeductTypeValue;

export interface CreditCatalogueItem {
  id: number;
  service_id: number | null;
  service_name: string | null;
  service_category: string | null;
  name: string;
  category: string | null;
  credit_cost: number;
  deduct_type: DeductType;
  auto_deduct_day: number;
  creates_deliverable: boolean;
  description: string | null;
  is_active: boolean;
  allow_overdraft: boolean;
  order_index: number;
}

export interface WalletSummary {
  allocated: number;
  rolled_over: number;
  topup: number;
  total: number;
  used: number;
  remaining: number;
  usage_pct: number;
}

export interface PendingTopup {
  id: number;
  credits_requested: number;
  amount_rm: number;
  reason: string | null;
  requested_by_name: string | null;
  created_at: string;
}

export interface ContractWallet {
  contract_id: number;
  contract_name: string;
  period_id: number;
  period_month: string;
  package_name: string | null;
  topup_rate: number;
  rollover: boolean;
  wallet: WalletSummary;
  auto_used: number;
  request_used: number;
  auto_deducted: boolean;
  pending_topups: PendingTopup[];
}

export interface CreditCheckResult {
  can_afford: boolean;
  remaining: number;
  cost: number;
  shortfall: number;
  shortfall_rm: number;
  topup_rate: number;
}

export interface CreditTopupRequest {
  id: number;
  contract_period_id: number;
  deliverable_id: number | null;
  requested_by: number;
  approved_by: number | null;
  credits_requested: number;
  amount_rm: number;
  status: 'pending' | 'approved' | 'rejected';
  reason: string | null;
  rejection_note: string | null;
  approved_at: string | null;
  created_at: string;
}

export interface CreditDeliverable {
  id: number;
  name: string;
  type: string;
  status: string;
  due_date: string | null;
  assigned_team: string | null;
  assigned_to: number | null;
  assigned_to_name: string | null;
  notes: string | null;
  request_date: string | null;
  requested_by: string | null;
  requested_by_name: string | null;
  contract_period_id: number;
  period_month: string | null;
  // Credit fields
  catalogue_id: number | null;
  catalogue_name: string | null;
  catalogue_category: string | null;
  credit_cost: number;
  deduct_type: DeductType;
  credits_deducted: boolean;
  is_topup: boolean;
  topup_amount: number | null;
  override_by: number | null;
  override_by_name: string | null;
  override_reason: string | null;
  // Legacy
  is_extra: boolean;
  is_carry_over: boolean;
  carry_over_note: string | null;
}

// ── Credit Catalogue API ───────────────────────────────────────────────────

export const creditCatalogueApi = {
  getAll: async (params?: { deduct_type?: DeductType; active_only?: boolean }) => {
    const q = new URLSearchParams();
    if (params?.deduct_type)  q.append('deduct_type', params.deduct_type);
    if (params?.active_only)  q.append('active_only', '1');
    const qs = q.toString();
    // Use /work/credit-catalogue (accessible to all staff) instead of /admin/credit-catalogue
    return apiClient.request<{ success: boolean; data: CreditCatalogueItem[] }>(
      `/work/credit-catalogue${qs ? `?${qs}` : ''}`
    );
  },

  create: async (data: Partial<CreditCatalogueItem>) =>
    apiClient.request<{ success: boolean; data: CreditCatalogueItem }>(
      '/admin/credit-catalogue', { method: 'POST', body: JSON.stringify(data) }
    ),

  update: async (id: number, data: Partial<CreditCatalogueItem>) =>
    apiClient.request<{ success: boolean; data: CreditCatalogueItem }>(
      `/admin/credit-catalogue/${id}`, { method: 'PATCH', body: JSON.stringify(data) }
    ),

  delete: async (id: number) =>
    apiClient.request<{ success: boolean }>(`/admin/credit-catalogue/${id}`, { method: 'DELETE' }),
};

// ── Contract Wallet API ────────────────────────────────────────────────────

export const contractCreditApi = {
  /**
   * GET wallet summary for a contract + month (defaults to current month)
   */
  getWallet: async (contractId: number, month?: string) => {
    const q = month ? `?month=${month}` : '';
    return apiClient.request<{ success: boolean; data: ContractWallet }>(
      `/work/contracts/${contractId}/wallet${q}`
    );
  },

  /**
   * Check if there are enough credits for a cost in a given period
   */
  creditCheck: async (contractId: number, month: string, creditCost: number) =>
    apiClient.request<{ success: boolean; data: CreditCheckResult }>(
      `/work/contracts/${contractId}/credit-check`,
      { method: 'POST', body: JSON.stringify({ month, credit_cost: creditCost }) }
    ),

  /**
   * Request a top-up for a period
   */
  requestTopup: async (contractId: number, data: {
    month: string;
    credits: number;
    deliverable_id?: number;
    reason?: string;
  }) =>
    apiClient.request<{ success: boolean; data: CreditTopupRequest }>(
      `/work/contracts/${contractId}/topup`,
      { method: 'POST', body: JSON.stringify(data) }
    ),

  /**
   * Admin: approve a top-up request
   */
  approveTopup: async (topupId: number) =>
    apiClient.request<{ success: boolean }>(`/admin/topup/${topupId}/approve`, { method: 'POST' }),

  /**
   * Admin: reject a top-up request
   */
  rejectTopup: async (topupId: number, rejection_note?: string) =>
    apiClient.request<{ success: boolean }>(
      `/admin/topup/${topupId}/reject`,
      { method: 'POST', body: JSON.stringify({ rejection_note }) }
    ),

  /**
   * Override credit shortage for a deliverable (staff only)
   */
  overrideCredit: async (deliverableId: number, reason: string) =>
    apiClient.request<{ success: boolean }>(
      `/work/deliverables/${deliverableId}/override`,
      { method: 'POST', body: JSON.stringify({ reason }) }
    ),

  /**
   * Manually trigger auto-deduct for a contract period (admin/testing)
   */
  triggerAutoDeduct: async (contractId: number, month: string) =>
    apiClient.request<{ success: boolean; data: any }>(
      `/work/contracts/${contractId}/auto-deduct`,
      { method: 'POST', body: JSON.stringify({ month }) }
    ),
};

// ── Credit-Aware Deliverable API ───────────────────────────────────────────

export const creditDeliverableApi = {
  list: async (contractId: number, month?: string) => {
    const q = new URLSearchParams({ contract_id: String(contractId) });
    if (month) q.append('month', month);
    return apiClient.request<{ success: boolean; data: CreditDeliverable[] }>(
      `/work/deliverables?${q.toString()}`
    );
  },

  create: async (data: {
    crm_contract_id: number;
    contract_period_id: number;
    catalogue_id?: number;
    name: string;
    type?: string;
    status?: string;
    due_date?: string;
    assigned_to?: number;
    notes?: string;
    request_date?: string;
    credit_cost?: number;
    deliverable_template_id?: number;
    force_override?: boolean;
    override_reason?: string;
  }) =>
    apiClient.request<{ success: boolean; data: CreditDeliverable; credit_check?: CreditCheckResult }>(
      '/work/deliverables',
      { method: 'POST', body: JSON.stringify(data) }
    ),

  update: async (id: number, data: Partial<CreditDeliverable>) =>
    apiClient.request<{ success: boolean; data: CreditDeliverable }>(
      `/work/deliverables/${id}`,
      { method: 'PATCH', body: JSON.stringify(data) }
    ),

  delete: async (id: number) =>
    apiClient.request<{ success: boolean }>(`/work/deliverables/${id}`, { method: 'DELETE' }),
};
