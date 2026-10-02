import { apiClient } from '@/lib/api-client';

export const reportsApi = {
  // Dashboard analytics
  dashboard: async (month?: number, year?: number) => {
    const params = new URLSearchParams();
    if (month) params.append('month', month.toString());
    if (year) params.append('year', year.toString());
    return apiClient.request(`/people/reports/dashboard?${params.toString()}`);
  },

  // Individual employee report
  employeeReport: async (employeeId: string, startDate?: string, endDate?: string) => {
    const params = new URLSearchParams({ employee_id: employeeId });
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    return apiClient.request(`/people/reports/employee?${params.toString()}`);
  },

  // Department report
  departmentReport: async (department: string, startDate?: string, endDate?: string) => {
    const params = new URLSearchParams({ department });
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    return apiClient.request(`/people/reports/department?${params.toString()}`);
  },

  // Trends report
  trends: async (months?: number, department?: string) => {
    const params = new URLSearchParams();
    if (months) params.append('months', months.toString());
    if (department) params.append('department', department);
    return apiClient.request(`/people/reports/trends?${params.toString()}`);
  },

  // Attendance rates report
  attendanceRates: async (startDate?: string, endDate?: string) => {
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    return apiClient.request(`/people/reports/attendance-rates?${params.toString()}`);
  },

  // Export CSV
  exportCsv: async (reportType: 'employee' | 'department' | 'all', startDate?: string, endDate?: string) => {
    const params = new URLSearchParams({ type: reportType });
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    
    const token = apiClient.getToken();
    const { API_URL } = await import('./config');
    const url = `${API_URL}/api/people/reports/export-csv?${params.toString()}`;
    
    // Download file
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'text/csv',
      },
    });
    
    if (!response.ok) throw new Error('Export failed');
    
    const blob = await response.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = `attendance-report-${reportType}-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(downloadUrl);
  },
};
