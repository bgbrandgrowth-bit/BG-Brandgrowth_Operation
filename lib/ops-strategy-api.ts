import { apiClient } from "@/lib/api-client";

export type StrategyRiskLevel = "low" | "medium" | "high" | "critical";

export interface StrategyDashboardItem {
  id: number;
  title: string;
  description: string | null;
  status: "new" | "approved" | "converted" | "rejected";
  source: "client_portal" | "telegram" | "internal" | "system";
  requested_by: string | null;
  priority: "low" | "medium" | "high" | "urgent" | null;
  due_date: string | null;
  service_name: string | null;
  contract: {
    id: number;
    title: string | null;
    client_name: string | null;
    status: string | null;
  };
  strategy: {
    intake_state: string;
    planning_state: string;
    capacity_state: string;
    decision_state: string | null;
    readiness_state: string;
    risk_level: StrategyRiskLevel;
    risk_flags: string[];
    workload_points: number;
    estimated_hours: number;
    recommended_assignee_id: number | null;
    recommended_assignee_name: string | null;
    decision_notes: string | null;
  };
  recommendation: {
    assignee_id: number | null;
    assignee_name: string | null;
    reason: string;
  };
}

export interface StrategyDashboardResponse {
  kpis: {
    incoming_total: number;
    new_intake: number;
    in_planning: number;
    ready_for_execution: number;
    high_risk: number;
    workload_points: number;
    estimated_hours: number;
    available_staff: number;
    at_capacity_staff: number;
  };
  items: StrategyDashboardItem[];
  staff_capacity: {
    id: number;
    name: string;
    open_tasks: number;
    on_leave: boolean;
    capacity_state: string;
  }[];
  state_options: {
    intake: string[];
    planning: string[];
    capacity: string[];
    decision: string[];
    readiness: string[];
    risk_level: StrategyRiskLevel[];
  };
}

export const opsStrategyApi = {
  dashboard: (params?: { status?: string; source?: string; contract_id?: number; search?: string }) => {
    const q = new URLSearchParams();
    if (params?.status) q.append("status", params.status);
    if (params?.source) q.append("source", params.source);
    if (params?.contract_id) q.append("contract_id", String(params.contract_id));
    if (params?.search) q.append("search", params.search);

    const qs = q.toString();
    return apiClient.request<StrategyDashboardResponse>(`/work/strategy/dashboard${qs ? `?${qs}` : ""}`);
  },

  updateDecision: (
    inboxId: number,
    data: Partial<{
      intake_state: string;
      planning_state: string;
      capacity_state: string;
      decision_state: string;
      readiness_state: string;
      risk_level: StrategyRiskLevel;
      risk_flags: string[];
      workload_points: number;
      estimated_hours: number;
      recommended_assignee_id: number | null;
      decision_notes: string;
    }>
  ) =>
    apiClient.request(`/work/strategy/inbox/${inboxId}/decision`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  applyAction: (
    inboxId: number,
    data: {
      action:
        | "approve"
        | "approve_with_adjustment"
        | "defer"
        | "escalate"
        | "reject"
        | "split_required"
        | "reassign_required"
        | "ready_for_conversion"
        | "ready_for_execution"
        | "handoff_complete";
      notes?: string;
      recommended_assignee_id?: number | null;
    }
  ) =>
    apiClient.request(`/work/strategy/inbox/${inboxId}/action`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
};
