import { apiClient } from "./api-client";

export const attendanceApi = {
  getToday: async () => {
    return await apiClient.request("/people/attendance/today");
  },
  getMySchedule: async () => {
    return await apiClient.request("/people/attendance/my-schedule");
  },
  getMyMonthlyStats: async () => {
    return await apiClient.request("/people/attendance/my-monthly-stats");
  },
  getRecords: async (params?: { start_date?: string; end_date?: string }) => {
    const q = new URLSearchParams();
    if (params?.start_date) q.append("start_date", params.start_date);
    if (params?.end_date) q.append("end_date", params.end_date);
    return await apiClient.request(`/people/attendance/records${q.toString() ? `?${q.toString()}` : ""}`);
  },
  checkIn: async () => {
    return await apiClient.request("/people/attendance/check-in", {
      method: "POST",
    });
  },
  checkOut: async () => {
    return await apiClient.request("/people/attendance/check-out", {
      method: "POST",
    });
  },
};

export const leaveRequestsApi = {
  getAll: async () => {
    return await apiClient.request("/people/leave-requests");
  },
  create: async (data: {
    type: string;
    start_date: string;
    end_date: string;
    reason?: string;
  }) => {
    return await apiClient.request("/people/leave-requests", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  update: async (id: number, data: {
    type?: string;
    start_date?: string;
    end_date?: string;
    status?: "pending" | "approved" | "rejected";
    reason?: string;
  }) => {
    return await apiClient.request(`/people/leave-requests/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },
};

export const holidaysApi = {
  getAll: async (year?: number) => {
    const params = year ? `?year=${year}` : "";
    return await apiClient.request(`/people/holidays${params}`);
  },
  getUpcoming: async () => {
    return await apiClient.request("/people/holidays/upcoming");
  },
  create: async (data: {
    name: string;
    date: string;
    type: string;
    description?: string;
    is_recurring?: boolean;
  }) => {
    return await apiClient.request("/people/holidays", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  update: async (id: number, data: {
    name?: string;
    date?: string;
    type?: string;
    description?: string;
    is_recurring?: boolean;
  }) => {
    return await apiClient.request(`/people/holidays/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },
  delete: async (id: number) => {
    return await apiClient.request(`/people/holidays/${id}`, {
      method: "DELETE",
    });
  },
};
