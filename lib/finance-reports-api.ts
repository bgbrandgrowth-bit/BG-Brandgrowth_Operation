import { apiClient } from "./api-client";

export const financeReportsApi = {
  getMonthlyReports: async () => {
    return await apiClient.request("/finance/reports/monthly", { method: "GET" });
  },

  getMonthlyReport: async (id: number) => {
    return await apiClient.request(`/finance/reports/monthly/${id}`, { method: "GET" });
  },

  generateMonthlyReport: async (month: number, year: number) => {
    return await apiClient.request("/finance/reports/monthly/generate", {
      method: "POST",
      body: JSON.stringify({ month, year }),
    });
  },

  updateMonthlyReport: async (id: number, data: any) => {
    return await apiClient.request(`/finance/reports/monthly/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  finalizeMonthlyReport: async (id: number) => {
    return await apiClient.request(`/finance/reports/monthly/${id}/finalize`, {
      method: "POST",
    });
  },
};

