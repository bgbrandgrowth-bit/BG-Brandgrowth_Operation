'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { format } from 'date-fns';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageSkeleton } from '@/components/ui/skeleton-loader';
import { apiClient } from '@/lib/api-client';
import { API_URL } from '@/lib/config';
import * as XLSX from 'xlsx';
import {
  Download,
  ChevronLeft,
  ChevronRight,
  Users,
  UserCheck,
  Clock,
  AlertCircle,
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  Calendar,
  Loader2,
  Search,
} from 'lucide-react';

interface DateColumn {
  date: string;
  day: number;
  weekday: string;
  is_weekend: boolean;
}

interface DayEntry {
  status: string;
  date: string;
  check_in?: string | null;
  check_out?: string | null;
  hours?: number;
  leave_type?: string;
  late_minutes?: number;
}

interface EmployeeRow {
  user_id: number;
  name: string;
  department: string;
  position: string;
  days: Record<string, DayEntry>;
  summary: Record<string, number>;
}

interface RegisterData {
  period: { month: number; year: number; start_date: string; end_date: string };
  dates: DateColumn[];
  holidays: { date: string; name: string }[];
  columns: number;
  employees: number;
  rows: EmployeeRow[];
  summary: Record<string, number>;
  departments: string[];
}

interface UserOption {
  id: number;
  name: string;
  department: string;
}

const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string; icon: string }> = {
  present: { label: '✓', bg: 'bg-emerald-100', text: 'text-emerald-700', icon: '✓' },
  late:    { label: '★', bg: 'bg-amber-100',   text: 'text-amber-700',   icon: '★' },
  absent:  { label: '✗', bg: 'bg-red-100',     text: 'text-red-700',     icon: '✗' },
  leave:   { label: 'L', bg: 'bg-blue-100',    text: 'text-blue-700',    icon: 'L' },
  weekend: { label: '-', bg: 'bg-slate-50',     text: 'text-slate-300',   icon: '-' },
  holiday: { label: 'H', bg: 'bg-purple-100',  text: 'text-purple-700',  icon: 'H' },
};

const STATUS_LEGEND = [
  { status: 'present', label: 'Present',  bg: 'bg-emerald-500' },
  { status: 'late',    label: 'Late',     bg: 'bg-amber-500' },
  { status: 'absent',  label: 'Absent',   bg: 'bg-red-500' },
  { status: 'leave',   label: 'On Leave', bg: 'bg-blue-500' },
  { status: 'weekend', label: 'Weekend',  bg: 'bg-slate-200' },
  { status: 'holiday', label: 'Holiday',  bg: 'bg-purple-500' },
];

export default function AttendanceRegisterPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<RegisterData | null>(null);
  const [allUsers, setAllUsers] = useState<UserOption[]>([]);
  const [department, setDepartment] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [exporting, setExporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  // Close user dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowUserDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchRegister = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ month: String(month), year: String(year) });
      if (department) params.set('department', department);
      if (statusFilter) params.set('status', statusFilter);
      if (selectedUserId) params.set('user_id', selectedUserId);

      const res = await apiClient.request<{ success: boolean; data: RegisterData }>(
        `/people/reports/register?${params.toString()}`
      );
      if (res.success) {
        setData(res.data);
      } else {
        setError('Failed to load register');
      }
    } catch (err) {
      setError('Failed to load attendance register. Check connection.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [month, year, department, statusFilter, selectedUserId]);

  // Fetch all users for the dropdown (once on mount)
  useEffect(() => {
    async function fetchUsers() {
      try {
        const res = await apiClient.request<{ success: boolean; data: UserOption[] }>(
          '/people/reports/register?month=1&year=2020&_users_only=1'
        );
        // We also fetch from a simpler user list endpoint
        const me = await apiClient.request<any>('/me');
      } catch {}
    }
    // Fetch users from the users list
    apiClient.request<any>('/admin/users?per_page=500').then((res) => {
      if (res?.data) {
        const list = Array.isArray(res.data) ? res.data : res.data.data || [];
        setAllUsers(
          list.map((u: any) => ({ id: u.id, name: u.name, department: u.department || '' }))
        );
      }
    }).catch(() => {});
  }, []);

  useEffect(() => { fetchRegister(); }, [fetchRegister]);

  const handlePreviousMonth = () => {
    setMonth(prev => prev === 1 ? 12 : prev - 1);
    if (month === 1) setYear(prev => prev - 1);
  };

  const handleNextMonth = () => {
    setMonth(prev => prev === 12 ? 1 : prev + 1);
    if (month === 12) setYear(prev => prev + 1);
  };

  const handleExportCSV = async () => {
    if (!data) return;
    setExporting(true);
    try {
      const token = apiClient.getToken();
      const params = new URLSearchParams({ month: String(month), year: String(year) });
      if (department) params.set('department', department);

      const response = await fetch(
        `${API_URL}/api/people/reports/register/export-csv?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!response.ok) throw new Error('Export failed');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance-register-${month}-${year}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export failed:', err);
      setError('Failed to export CSV');
    } finally {
      setExporting(false);
    }
  };

  const handleExportXLSX = () => {
    if (!data) return;

    const wb = XLSX.utils.book_new();
    const headerRow = ['#', 'Employee', 'Department', 'Position'];
    for (const d of data.dates) {
      headerRow.push(`${d.day} (${d.weekday})`);
    }
    headerRow.push('Present', 'Late', 'Absent', 'Leave', 'Total Days');

    const rows = data.rows.map((row, idx) => {
      const r: any[] = [idx + 1, row.name, row.department, row.position];
      for (const d of data.dates) {
        const entry = row.days[d.date];
        const cfg = STATUS_CONFIG[entry?.status] || STATUS_CONFIG.absent;
        r.push(cfg.label);
      }
      r.push(row.summary.present || 0);
      r.push(row.summary.late || 0);
      r.push(row.summary.absent || 0);
      r.push(row.summary.leave || 0);
      r.push(
        (row.summary.present || 0) +
        (row.summary.late || 0) +
        (row.summary.absent || 0) +
        (row.summary.leave || 0)
      );
      return r;
    });

    const ws = XLSX.utils.aoa_to_sheet([headerRow, ...rows]);

    ws['!cols'] = [
      { wch: 4 }, { wch: 24 }, { wch: 16 }, { wch: 20 },
    ];
    for (let i = 0; i < data.dates.length; i++) ws['!cols'].push({ wch: 5 });
    ws['!cols'].push({ wch: 8 }, { wch: 6 }, { wch: 7 }, { wch: 6 }, { wch: 10 });

    XLSX.utils.book_append_sheet(wb, ws, 'Attendance Register');
    XLSX.writeFile(wb, `attendance-register-${month}-${year}.xlsx`);
  };

  const summaryTotal = (key: string) => data?.summary?.[key] ?? 0;

  const filteredUsers = allUsers.filter(u =>
    u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (u.department && u.department.toLowerCase().includes(searchQuery.toLowerCase()))
  ).slice(0, 50);

  const selectedUserLabel = selectedUserId
    ? allUsers.find(u => u.id === Number(selectedUserId))?.name || 'Select User'
    : 'All Employees';

  if (loading && !data) {
    return <PageSkeleton />;
  }

  return (
    <div className="flex min-h-screen bg-[#f8fafc]">
      <main className="main-content">
        <PageHeader
          title="Attendance Register"
          description="Monthly attendance matrix — view who is present, late, absent, or on leave"
          actions={(
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-700">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            </div>
          )}
        />

        <div className="p-4 md:p-6 space-y-4">

          {/* Month Navigator */}
          <div className="flex items-center justify-between bg-white rounded-xl px-4 py-3 border border-slate-200 shadow-sm">
            <Button variant="outline" size="sm" onClick={handlePreviousMonth}>
              <ChevronLeft className="w-4 h-4 mr-1" /> Prev
            </Button>
            <div className="text-center">
              <p className="font-bold text-slate-800">{format(new Date(year, month - 1, 1), 'MMMM yyyy')}</p>
              <p className="text-xs text-slate-400 mt-0.5">{data?.employees || 0} employees</p>
            </div>
            <Button variant="outline" size="sm" onClick={handleNextMonth}>
              Next <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          {/* KPI Summary Bar */}
          {data && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {[
                { label: 'Present', value: summaryTotal('present'), color: 'bg-emerald-500' },
                { label: 'Late',    value: summaryTotal('late'),    color: 'bg-amber-500' },
                { label: 'Absent',  value: summaryTotal('absent'),  color: 'bg-red-500' },
                { label: 'On Leave',value: summaryTotal('leave'),   color: 'bg-blue-500' },
                { label: 'Staff',   value: data.employees,          color: 'bg-indigo-500' },
                { label: 'Days',    value: data.columns,            color: 'bg-slate-500' },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white rounded-lg border border-slate-200 p-3 shadow-sm">
                  <div className="flex items-center gap-1.5 mb-1">
                    <div className={`w-2 h-2 rounded-full ${kpi.color}`} />
                    <span className="text-[11px] font-medium text-slate-500">{kpi.label}</span>
                  </div>
                  <p className="text-xl font-bold text-slate-800">{kpi.value}</p>
                </div>
              ))}
            </div>
          )}

          {/* Filters & Actions */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
            {/* Row 1: User filter + Department + Status */}
            <div className="flex flex-wrap gap-3 items-end">
              {/* User Filter - dropdown with search */}
              <div className="relative min-w-[220px]" ref={searchRef}>
                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1 block">
                  Employee
                </label>
                <button
                  type="button"
                  className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 flex items-center justify-between gap-2 hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-all"
                  onClick={() => setShowUserDropdown(!showUserDropdown)}
                >
                  <span className={`truncate ${selectedUserId ? 'font-medium' : 'text-slate-500'}`}>
                    {selectedUserLabel}
                  </span>
                  <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                {showUserDropdown && (
                  <div className="absolute z-50 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-[300px] flex flex-col">
                    <div className="p-2 border-b border-slate-100">
                      <input
                        type="text"
                        className="w-full h-8 px-2.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-400"
                        placeholder="Search employee..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        autoFocus
                      />
                    </div>
                    <div className="overflow-y-auto flex-1">
                      <button
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-indigo-50 transition-colors ${!selectedUserId ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-slate-700'}`}
                        onClick={() => { setSelectedUserId(''); setSearchQuery(''); setShowUserDropdown(false); }}
                      >
                        All Employees
                      </button>
                      {filteredUsers.map((u) => (
                        <button
                          key={u.id}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-indigo-50 transition-colors flex items-center justify-between ${selectedUserId === String(u.id) ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-slate-700'}`}
                          onClick={() => { setSelectedUserId(String(u.id)); setSearchQuery(''); setShowUserDropdown(false); }}
                        >
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-md bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white text-[10px] font-bold">
                              {u.name.charAt(0)}
                            </div>
                            <div>
                              <p className="text-sm">{u.name}</p>
                              {u.department && <p className="text-[10px] text-slate-400">{u.department}</p>}
                            </div>
                          </div>
                          {selectedUserId === String(u.id) && <CheckCircle2 className="w-4 h-4 text-indigo-500" />}
                        </button>
                      ))}
                      {filteredUsers.length === 0 && (
                        <p className="px-3 py-4 text-sm text-slate-400 text-center">No employees found</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Department Filter */}
              <div>
                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1 block">
                  Department
                </label>
                <select
                  className="h-9 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400 min-w-[140px]"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                >
                  <option value="">All Departments</option>
                  {data?.departments?.map((d: string) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              {/* Status Filter */}
              <div>
                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1 block">
                  Attendance Status
                </label>
                <select
                  className="h-9 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400 min-w-[140px]"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="present">Present</option>
                  <option value="late">Late</option>
                  <option value="absent">Absent</option>
                  <option value="leave">On Leave</option>
                  <option value="present-late">Present & Late</option>
                </select>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-2.5 mt-1">
                {STATUS_LEGEND.map((s) => (
                  <div key={s.status} className="flex items-center gap-1">
                    <div className={`w-2.5 h-2.5 rounded-sm ${s.bg}`} />
                    <span className="text-[10px] text-slate-500 font-medium">{s.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Row 2: Export buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Clock className="w-3 h-3" />
                <span>
                  {month}/{year}
                  {department ? ` · ${department}` : ''}
                  {statusFilter ? ` · ${statusFilter}` : ''}
                  {selectedUserId ? ' · 1 employee selected' : ''}
                </span>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportCSV}
                  disabled={exporting || !data}
                  className="text-slate-600"
                >
                  {exporting ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Download className="w-4 h-4 mr-1" />}
                  CSV
                </Button>
                <Button
                  size="sm"
                  onClick={handleExportXLSX}
                  disabled={!data}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <FileSpreadsheet className="w-4 h-4 mr-1" />
                  Excel
                </Button>
              </div>
            </div>

            {/* Holidays info */}
            {data && data.holidays.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-purple-700 bg-purple-50 border border-purple-100 rounded-lg px-3 py-2">
                <Calendar className="w-3.5 h-3.5" />
                <span className="font-medium">Holidays:</span>
                {data.holidays.map((h: any) => (
                  <Badge key={h.date} variant="outline" className="text-[10px] border-purple-200 text-purple-600">
                    {h.date} - {h.name}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Main Register Table */}
          {data && data.rows.length > 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto overflow-y-auto max-h-[70vh]" ref={tableRef}>
                <table className="w-full border-collapse text-[13px]">
                  {/* Sticky Header */}
                  <thead>
                    <tr className="bg-slate-50 border-b-2 border-slate-200">
                      <th className="sticky left-0 z-20 bg-slate-50 py-2.5 px-3 text-left text-[11px] font-bold text-slate-600 uppercase tracking-wider min-w-[160px] border-r border-slate-200">
                        <div className="flex items-center gap-2">
                          <UserCheck className="w-3.5 h-3.5" />
                          Employee
                        </div>
                      </th>
                      <th className="sticky left-[160px] z-20 bg-slate-50 py-2.5 px-2 text-left text-[11px] font-bold text-slate-600 uppercase tracking-wider min-w-[90px] border-r border-slate-200">
                        Dept
                      </th>
                      {data.dates.map((d) => (
                        <th
                          key={d.date}
                          className={`py-2.5 px-1.5 text-center text-[11px] font-bold uppercase tracking-wider min-w-[36px] max-w-[40px] ${
                            d.is_weekend
                              ? 'bg-slate-100 text-slate-400'
                              : 'bg-slate-50 text-slate-600'
                          }`}
                        >
                          <div className="text-[10px] leading-tight">{d.weekday}</div>
                          <div className="text-sm font-extrabold leading-tight">{d.day}</div>
                        </th>
                      ))}
                      <th className="py-2.5 px-2 text-center text-[11px] font-bold text-slate-600 uppercase tracking-wider bg-slate-50 min-w-[56px] border-l border-slate-200">
                        <span className="text-emerald-600">✓</span>
                      </th>
                      <th className="py-2.5 px-2 text-center text-[11px] font-bold text-slate-600 uppercase tracking-wider bg-slate-50 min-w-[48px]">
                        <span className="text-amber-600">★</span>
                      </th>
                      <th className="py-2.5 px-2 text-center text-[11px] font-bold text-slate-600 uppercase tracking-wider bg-slate-50 min-w-[48px]">
                        <span className="text-red-600">✗</span>
                      </th>
                      <th className="py-2.5 px-2 text-center text-[11px] font-bold text-slate-600 uppercase tracking-wider bg-slate-50 min-w-[56px]">
                        Leave
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {data.rows.map((row, idx) => (
                      <tr
                        key={row.user_id}
                        className={`border-b border-slate-100 hover:bg-indigo-50/40 transition-colors ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'
                        }`}
                      >
                        {/* Employee Name (sticky) */}
                        <td className="sticky left-0 z-10 bg-inherit py-2 px-3 border-r border-slate-100">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white text-xs font-bold shadow-sm flex-shrink-0">
                              {row.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-800 truncate max-w-[130px]">{row.name}</p>
                              <p className="text-[10px] text-slate-400 truncate">{row.position}</p>
                            </div>
                          </div>
                        </td>

                        {/* Department (sticky) */}
                        <td className="sticky left-[160px] z-10 bg-inherit py-2 px-2 border-r border-slate-100">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium truncate max-w-[80px]">
                            {row.department}
                          </span>
                        </td>

                        {/* Daily cells */}
                        {data.dates.map((d) => {
                          const entry = row.days[d.date];
                          const cfg = STATUS_CONFIG[entry?.status] || STATUS_CONFIG.absent;
                          const isWeekend = d.is_weekend;
                          return (
                            <td
                              key={d.date}
                              className={`py-1 px-1 text-center border-b border-slate-50 ${
                                isWeekend ? 'bg-slate-50/50' : ''
                              }`}
                              title={
                                entry?.status === 'present'
                                  ? `${row.name} - ${d.date}\nIn: ${entry?.check_in || '-'} | Out: ${entry?.check_out || '-'}\nHours: ${entry?.hours || 0}`
                                  : entry?.status === 'late'
                                  ? `${row.name} - ${d.date}\nLate by ${entry?.late_minutes || 0} min\nIn: ${entry?.check_in || '-'} | Out: ${entry?.check_out || '-'}`
                                  : entry?.status === 'leave'
                                  ? `${row.name} - ${d.date}\nLeave: ${entry?.leave_type || 'Approved'}`
                                  : entry?.status === 'absent'
                                  ? `${row.name} - ${d.date}\nAbsent`
                                  : `${row.name} - ${d.date}\n${cfg.label}`
                              }
                            >
                              <div
                                className={`inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-bold transition-transform hover:scale-110 ${
                                  isWeekend ? '' : cfg.bg + ' ' + cfg.text
                                } ${isWeekend ? 'text-slate-200' : ''}`}
                              >
                                {isWeekend ? '-' : cfg.label}
                              </div>
                            </td>
                          );
                        })}

                        {/* Summary cells */}
                        {['present', 'late', 'absent', 'leave'].map((key) => {
                          const count = row.summary[key] || 0;
                          const colorMap: Record<string, string> = {
                            present: 'text-emerald-700 bg-emerald-50',
                            late:    'text-amber-700 bg-amber-50',
                            absent:  'text-red-700 bg-red-50',
                            leave:   'text-blue-700 bg-blue-50',
                          };
                          return (
                            <td
                              key={key}
                              className={`py-2 px-1 text-center border-b border-slate-50 font-bold text-sm ${
                                idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'
                              }`}
                            >
                              <span className={`inline-block min-w-[24px] px-1.5 py-0.5 rounded-md ${colorMap[key]} ${
                                count === 0 ? 'opacity-30' : ''
                              }`}>
                                {count}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Footer */}
              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                <span>
                  {data.rows.length} employee{data.rows.length !== 1 && 's'} · {data.columns} day{data.columns !== 1 && 's'}
                  {department ? ` · ${department}` : ''}
                  {statusFilter ? ` · ${statusFilter}` : ''}
                  {selectedUserId ? ' · Filtered by user' : ''}
                </span>
                <span className="font-medium text-slate-400">
                  Generated {format(new Date(), 'MMM d, yyyy HH:mm')}
                </span>
              </div>
            </div>
          ) : data && data.rows.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col items-center justify-center py-20 gap-3">
              <div className="p-4 rounded-full bg-slate-100">
                <Users className="w-10 h-10 text-slate-300" />
              </div>
              <p className="text-slate-600 font-semibold">No attendance records</p>
              <p className="text-sm text-slate-400">No employees match the current filters for {format(new Date(year, month - 1, 1), 'MMMM yyyy')}.</p>
              <Button variant="outline" size="sm" onClick={() => { setDepartment(''); setStatusFilter(''); setSelectedUserId(''); }}>
                Clear Filters
              </Button>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
