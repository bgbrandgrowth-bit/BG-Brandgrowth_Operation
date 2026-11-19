"use client";

import { useEffect, useState, useCallback, useTransition } from "react";
import { workApi } from "@/lib/work-api";
import { getPageCache, setPageCache, isPageCacheFresh, PAGE_KEYS, REPORT_CACHE_TTL_MS } from "@/lib/page-cache";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Filter,
  Download,
  Loader2, 
  AlertCircle, 
  Briefcase, 
  CheckCircle2, 
  Clock, 
  Users, 
  TrendingUp, 
  Lock, 
  FileText, 
  Calendar, 
  Box, 
  Activity, 
  ListTodo, 
  ShieldAlert,
  ChevronRight,
  PieChart as PieChartIcon,
  BarChart3
} from "lucide-react";
import { TaskIdBadge } from "@/components/work/TaskIdBadge";
import { Button } from "@/components/ui/button";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";

interface OperationsData {
  kpi: {
    active_contracts: number;
    total_tasks: number;
    completion_rate: number;
    overdue_tasks: number;
    avg_cycle_days: number;
  };
  assignee_workload: Array<{
    id: number;
    name: string;
    avatar: string | null;
    department: string | null;
    total_assigned: number;
    completed: number;
    pending: number;
    overdue: number;
  }>;
  contracts_pipeline: Array<{
    id: number;
    name: string;
    client: string;
    status: string;
    total_tasks: number;
    completed_tasks: number;
    progress_pct: number;
    overdue_count: number;
    health: 'good' | 'warning' | 'at_risk';
  }>;
  completion_trend: Array<{
    date: string;
    completed: number;
  }>;
  distribution: {
    status: Array<{ status: string; count: number }>;
    priority: Array<{ priority: string; count: number }>;
  };
  overdue_details: Array<{
    id: number;
    title: string;
    project: string;
    assignee: string;
    due_date: string;
    days_overdue: number;
  }>;
  request_intake?: Array<{ id: number; client: string; contract: string; title: string; date: string; status: string; conversion_status: string }>;
  deliverables?: Array<{ id: number; title: string; client: string; type: string; status: string; due_date: string; assignee: string }>;
  tasks?: Array<{ id: number; title: string; deliverable: string; priority: string; status: string; assignee: string; due_date: string }>;
  monthly_operations?: Array<{ month: string; active_contracts: number; completed_tasks: number; value: string }>;
  contract_execution?: Array<{ id: number; client: string; contract: string; start_date: string; deliverables_count: number; progress: number; status: string }>;
  period_quota?: Array<{ id: number; contract: string; period: string; quota_type: string; allocated: number; used: number; status: string }>;
  team_assignment?: Array<{ id: number; assignee: string; department: string; active_tasks: number; avg_turnaround: string; utilization: string }>;
  credit_topup?: Array<{ id: number; client: string; contract: string; amount: string; type: string; requested_date: string; status: string }>;
  daily_todo?: Array<{ id: number; title: string; deliverable: string; priority: string; status: string; assignee: string; due_date: string; time_est?: string }>;
  subtask_progress?: Array<{ id: number; task: string; total_subtasks: number; completed_subtasks: number; progress: number; assignee: string }>;
}

const REPORT_MODULES = [
  {
    category: "Level 1: Executive",
    reports: [
      { id: 'executive_summary', title: 'Executive Operations Summary', icon: Briefcase, status: 'active', desc: 'High-level dashboard of contracts, tasks, and overdue metrics' },
      { id: 'monthly_operations', title: 'Monthly Operations Report', icon: Calendar, status: 'active', desc: 'Formal monthly management summary' },
      { id: 'overdue_risk', title: 'Overdue & Risk Report', icon: ShieldAlert, status: 'active', desc: 'Control view for delayed and risky execution' },
    ]
  },
  {
    category: "Level 2: Operations Management",
    reports: [
      { id: 'contract_execution', title: 'Contract Execution Report', icon: FileText, status: 'active', desc: 'Track execution under each specific contract' },
      { id: 'period_quota', title: 'Contract Period & Quota', icon: Box, status: 'active', desc: 'Track monthly usage of quotas and carry-over' },
      { id: 'request_intake', title: 'Request Intake Report', icon: Activity, status: 'active', desc: 'Incoming production requests & conversion rates' },
      { id: 'deliverable_execution', title: 'Deliverable Execution Report', icon: CheckCircle2, status: 'active', desc: 'Track actual deliverables and service status' },
      { id: 'task_execution', title: 'Task Execution Report', icon: ListTodo, status: 'active', desc: 'Detailed view of production tasks' },
      { id: 'team_assignment', title: 'Team Assignment Report', icon: Users, status: 'active', desc: 'Assignment turnaround times and team distribution' },
      { id: 'credit_topup', title: 'Credit & Top-Up Report', icon: TrendingUp, status: 'active', desc: 'Operational credits, extra work and overdrafts' },
    ]
  },
  {
    category: "Level 3: Staff / Team",
    reports: [
      { id: 'assignee_workload', title: 'Assignee Workload Report', icon: Users, status: 'active', desc: 'Work volume, delay pressure, and load per staff' },
      { id: 'daily_todo', title: 'Daily To-Do Report', icon: ListTodo, status: 'active', desc: 'Clean daily work list generated from assignments' },
      { id: 'subtask_progress', title: 'Subtask Progress Report', icon: CheckCircle2, status: 'active', desc: 'Detailed checklist execution tracking' },
    ]
  }
];

export default function OperationsReportSuite() {
  // ── Seed from page cache → zero spinner on revisit ───────────────────────────────
  const _cache = getPageCache<OperationsData>(PAGE_KEYS.REPORT_OPERATIONS)
  const [data, setData] = useState<OperationsData | null>(_cache);
  const [loading, setLoading] = useState(!_cache);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState(0);
  const [activeReport, setActiveReport] = useState('executive_summary');
  const [isRefreshing, startRefresh] = useTransition();

  const handleExportCSV = () => {
    if (!data) return;
    
    // Map active report to data array
    const exportMap: Record<string, any[]> = {
      'executive_summary': [data.kpi],
      'assignee_workload': data.assignee_workload || [],
      'overdue_risk': data.overdue_details || [],
      'request_intake': data.request_intake || [],
      'deliverable_execution': data.deliverables || [],
      'task_execution': data.tasks || [],
      'monthly_operations': data.monthly_operations || [],
      'contract_execution': data.contract_execution || [],
      'period_quota': data.period_quota || [],
      'team_assignment': data.team_assignment || [],
      'credit_topup': data.credit_topup || [],
      'daily_todo': data.daily_todo || [],
      'subtask_progress': data.subtask_progress || [],
    };
    
    const activeData = exportMap[activeReport];
    if (!activeData || activeData.length === 0) {
      alert("No data available to export for this module.");
      return;
    }

    // Convert object array to CSV
    const keys = Object.keys(activeData[0]);
    const csvContent = [
      keys.join(","),
      ...activeData.map(row => keys.map(k => `"${String(row[k] || '').replace(/"/g, '""')}"`).join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `BG_Operations_${activeReport}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const loadData = useCallback(async () => {
    try {
      const response = await workApi.getOperationsReport();
      if (response?.success && response.data) {
        setData(response.data);
        setPageCache(PAGE_KEYS.REPORT_OPERATIONS, response.data); // warm cache
      } else {
        setError("Failed to load operations data.");
      }
    } catch (err) {
      setError("An error occurred while fetching the report suite.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Skip fetch if cache is still fresh
    if (isPageCacheFresh(PAGE_KEYS.REPORT_OPERATIONS, REPORT_CACHE_TTL_MS)) {
      setLoading(false);
      return;
    }
    loadData();
  }, [loadData]);

  const handleRefresh = () => startRefresh(() => { loadData(); });

  if (loading) {
    return (
      <div className="w-full p-6 flex flex-col justify-center items-center h-[50vh] gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        <p className="text-xs text-muted-foreground">Loading operations analytics...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="w-full p-4">
        <div className="bg-red-50 text-red-600 p-4 rounded-lg flex items-center gap-3 border border-red-200 text-xs">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <p>{error || "Error loading operations data."}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* Dynamic Ultra-Compact Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-3 shrink-0 z-10">
         <div className="flex justify-between items-center w-full">
            {/* Left Col: Title & Categories */}
            <div className="flex items-center gap-6">
               <div className="flex items-center gap-3">
                 <div className="p-1.5 bg-indigo-50 border border-indigo-100 rounded-lg text-indigo-600 hidden sm:block">
                   <BarChart3 className="w-5 h-5" />
                 </div>
                 <div>
                   <h1 className="text-[17px] font-bold tracking-tight text-slate-900 leading-tight">Operations Analytics</h1>
                   <p className="text-[11px] text-slate-500 font-medium">Real-time metrics & quotas</p>
                 </div>
               </div>

               <div className="h-8 w-px bg-slate-200 hidden lg:block"></div>

               {/* Segmented Control for Primary Categories */}
               <div className="hidden lg:flex items-center gap-1 p-1 bg-slate-100/80 border border-slate-200 rounded-lg w-fit">
                  {REPORT_MODULES.map((cat, idx) => (
                      <button
                        key={idx}
                        onClick={() => { setActiveCategory(idx); setActiveReport(cat.reports[0].id) }}
                        className={`px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider rounded-md transition-all ${
                           activeCategory === idx 
                           ? 'bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/50' 
                           : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
                        }`}
                      >
                        {cat.category.split(': ')[1] || cat.category}
                      </button>
                  ))}
               </div>
            </div>

            {/* Right Col: Actions */}
            <div className="flex items-center gap-2.5">
               <div className="hidden xl:flex items-center gap-1.5 text-[10px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-md border border-slate-200/60 font-semibold tracking-wide uppercase">
                  <Clock className="w-3 h-3 text-slate-400" />
                  {new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: 'numeric' }).format(new Date())}
               </div>
               <Button variant="outline" size="sm" className="h-8 text-slate-600 border-slate-200 font-semibold text-[12px] px-3 shadow-sm bg-white hover:bg-slate-50">
                  <Filter className="w-3.5 h-3.5 mr-1.5 text-slate-400" />
                  Filters
               </Button>
               <Button onClick={handleExportCSV} size="sm" className="h-8 bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm font-semibold text-[12px] px-3">
                  <Download className="w-3.5 h-3.5 mr-1.5" />
                  Export
               </Button>
            </div>
         </div>
      </div>

      {/* Sub-report Selection Bar */}
      <div className="px-6 py-2 bg-slate-50/50 border-b border-slate-200 flex gap-2 overflow-x-auto shrink-0 no-scrollbar shadow-[inset_0_-1px_3px_rgba(0,0,0,0.02)] relative z-0">
         {REPORT_MODULES[activeCategory].reports.map(r => {
            const Icon = r.icon;
            const isActive = activeReport === r.id;
            return (
             <button
               key={r.id}
               onClick={() => setActiveReport(r.id)}
               className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold transition-all whitespace-nowrap flex items-center gap-2 border ${
                  isActive 
                  ? 'bg-white border-indigo-200 text-indigo-700 shadow-sm ring-1 ring-indigo-600/5' 
                  : 'bg-transparent border-transparent text-slate-600 hover:bg-slate-200/50 hover:text-slate-800'
               }`}
             >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                {r.title.replace('Report', '').trim()}
             </button>
            )
         })}
      </div>

      {/* Selected Report Content */}
      <div className="flex-1 overflow-y-auto bg-[#fafafa] p-5 lg:p-6">
        <div className="w-full h-full pb-12">
           {activeReport === 'executive_summary' && <ExecutiveSummaryReport data={data} />}
           {activeReport === 'assignee_workload' && <AssigneeWorkloadReport data={data} />}
           {activeReport === 'overdue_risk' && <OverdueRiskReport data={data} />}
           {activeReport === 'request_intake' && <RequestIntakeReport data={data} />}
           {activeReport === 'deliverable_execution' && <DeliverableExecutionReport data={data} />}
           {activeReport === 'task_execution' && <TaskExecutionReport data={data} />}
           {activeReport === 'monthly_operations' && <MonthlyOperationsReport data={data} />}
           {activeReport === 'contract_execution' && <ContractExecutionReport data={data} />}
           {activeReport === 'period_quota' && <PeriodQuotaReport data={data} />}
           {activeReport === 'team_assignment' && <TeamAssignmentReport data={data} />}
           {activeReport === 'credit_topup' && <CreditTopupReport data={data} />}
           {activeReport === 'daily_todo' && <DailyTodoReport data={data} />}
           {activeReport === 'subtask_progress' && <SubtaskProgressReport data={data} />}
        </div>
      </div>
    </div>
  );
}

function OverdueRiskReport({ data }: { data: OperationsData }) {
  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center justify-between mb-1">
         <div>
           <h2 className="text-xl font-bold tracking-tight text-slate-900">Overdue & Risk Report</h2>
           <p className="text-[13px] text-slate-500 mt-1">Provide one control view for delayed and risky execution.</p>
         </div>
      </div>
      
      <Card className="shadow-sm border-rose-200/60 overflow-hidden bg-white">
        <CardHeader className="bg-rose-50/50 pb-4 border-b border-rose-100">
          <div className="flex items-center gap-2 text-rose-700">
            <ShieldAlert className="w-5 h-5" />
            <div>
              <CardTitle className="text-lg">Critical Contract Risks & Overdue Works</CardTitle>
            </div>
          </div>
        </CardHeader>
        <div className="overflow-x-auto min-h-[400px]">
          <table className="w-full text-sm text-left">
            <thead className="bg-white text-slate-500 border-b border-rose-100">
              <tr>
                <th className="px-6 py-4 font-semibold w-1/3 text-slate-600">Delayed Deliverable / Task</th>
                <th className="px-6 py-4 font-semibold text-slate-600">Contract Origin</th>
                <th className="px-6 py-4 font-semibold text-slate-600">Task Assignee</th>
                <th className="px-6 py-4 font-semibold text-right text-slate-600">Delay Period</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rose-50 bg-white">
              {data.overdue_details && data.overdue_details.length > 0 ? data.overdue_details.map(overdue => (
                <tr key={`overdue-${overdue.id}`} className="hover:bg-rose-50/20 transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-semibold text-slate-800">{overdue.title}</div>
                    <div className="text-xs text-rose-500 mt-0.5 font-medium">Was Due: {overdue.due_date}</div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="font-medium text-slate-700">{overdue.project}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center gap-2 text-slate-600 font-medium bg-slate-50 px-2.5 py-1 rounded-md">
                       <Users className="w-3 h-3 text-slate-400" />
                       {overdue.assignee}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Badge variant="destructive" className="bg-rose-100 text-rose-700 hover:bg-rose-100 shadow-none border-0 font-bold whitespace-nowrap px-3 py-1">
                      {overdue.days_overdue} Days Overdue
                    </Badge>
                  </td>
                </tr>
              )) : (
                <tr>
                   <td colSpan={4} className="px-6 py-12 text-center text-slate-500">No overdue items currently logged! Excellent network health.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function RequestIntakeReport({ data }: { data: OperationsData }) {
  const requests = data.request_intake || [
    { id: 101, client: "Stark Industries", contract: "Annual PR Campaign", title: "Press Release Draft", date: "2026-03-25", status: "pending", conversion_status: "pending" },
    { id: 102, client: "Wayne Enterprises", contract: "Q1 Social Media", title: "April Content Calendar", date: "2026-03-28", status: "approved", conversion_status: "converted" },
    { id: 103, client: "LexCorp", contract: "Website Redesign", title: "Homepage Mockups", date: "2026-03-30", status: "review", conversion_status: "pending" },
  ];

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center justify-between mb-1">
         <div>
           <h2 className="text-xl font-bold tracking-tight text-slate-900">Request Intake Report</h2>
           <p className="text-[13px] text-slate-500 mt-1">Track all incoming production requests before and after conversion.</p>
         </div>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
         <table className="w-full text-sm text-left">
           <thead className="bg-slate-50 border-b border-slate-200">
             <tr>
               <th className="px-6 py-4 font-semibold text-slate-600 w-1/3">Request Title</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Client / Contract</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Date Logged</th>
               <th className="px-6 py-4 font-semibold text-center text-slate-600">Intake Status</th>
             </tr>
           </thead>
           <tbody className="divide-y divide-slate-100 bg-white">
             {requests && requests.length > 0 ? requests.map(req => (
               <tr key={req.id} className="hover:bg-slate-50/50 transition-colors">
                 <td className="px-6 py-4">
                   <div className="font-semibold text-slate-800">{req.title}</div>
                   <div className="text-xs text-slate-400 mt-1 uppercase tracking-wider">ID: #{req.id}</div>
                 </td>
                 <td className="px-6 py-4">
                   <div className="font-semibold text-slate-700">{req.client}</div>
                   <div className="text-xs text-slate-500 mt-0.5">{req.contract}</div>
                 </td>
                 <td className="px-6 py-4 text-slate-600 font-medium">{req.date}</td>
                 <td className="px-6 py-4 text-center">
                   {req.conversion_status === 'converted' ? (
                      <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50 border-emerald-200 pointer-events-none shadow-none">Converted Valid</Badge>
                   ) : (
                      <Badge className="bg-amber-50 text-amber-700 hover:bg-amber-50 border-amber-200 pointer-events-none shadow-none">Pending Deliverable</Badge>
                   )}
                 </td>
               </tr>
             )) : (
                <tr>
                   <td colSpan={4} className="px-6 py-12 text-center text-slate-500">No requests currently in the intake pipeline.</td>
                </tr>
             )}
           </tbody>
         </table>
      </div>
    </div>
  );
}

function DeliverableExecutionReport({ data }: { data: OperationsData }) {
  const items = data.deliverables || [
    { id: 201, title: "April Content Calendar", client: "Wayne Enterprises", type: "Social Media", status: "in_progress", due_date: "2026-04-10", assignee: "Bruce W." },
    { id: 202, title: "Q1 Campaign Report", client: "Stark Industries", type: "Analytics", status: "completed", due_date: "2026-03-31", assignee: "Tony S." },
  ];

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center justify-between mb-1">
         <div>
           <h2 className="text-xl font-bold tracking-tight text-slate-900">Deliverable Execution Report</h2>
           <p className="text-[13px] text-slate-500 mt-1">Track actual production deliverables after request conversion and assignment.</p>
         </div>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
         <table className="w-full text-sm text-left">
           <thead className="bg-slate-50 border-b border-slate-200">
             <tr>
               <th className="px-6 py-4 font-semibold text-slate-600 w-[30%]">Deliverable Name</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Client</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Assignee</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Due Date</th>
               <th className="px-6 py-4 font-semibold text-right text-slate-600">Status</th>
             </tr>
           </thead>
           <tbody className="divide-y divide-slate-100 bg-white">
             {items && items.length > 0 ? items.map(item => (
               <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                 <td className="px-6 py-4">
                   <div className="font-semibold text-slate-800">{item.title}</div>
                   <div className="text-xs text-slate-500 mt-0.5">{item.type}</div>
                 </td>
                 <td className="px-6 py-4 font-medium text-slate-700">{item.client}</td>
                 <td className="px-6 py-4">
                   <span className="inline-flex items-center gap-2 text-slate-600 font-medium bg-slate-50 px-2.5 py-1 rounded-md">
                      <Users className="w-3 h-3 text-slate-400" />
                      {item.assignee}
                   </span>
                 </td>
                 <td className="px-6 py-4 text-slate-600 font-medium">{item.due_date}</td>
                 <td className="px-6 py-4 text-right">
                   <Badge variant="outline" className={`shadow-none font-bold uppercase tracking-wider text-[10px] ${
                      item.status === 'completed' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' :
                      item.status === 'in_progress' ? 'border-indigo-200 bg-indigo-50 text-indigo-700' :
                      'border-amber-200 bg-amber-50 text-amber-700'
                   }`}>
                     {item.status.replace('_', ' ')}
                   </Badge>
                 </td>
               </tr>
             )) : (
                <tr>
                   <td colSpan={5} className="px-6 py-12 text-center text-slate-500">No deliverables currently logged in production.</td>
                </tr>
             )}
           </tbody>
         </table>
      </div>
    </div>
  );
}

function TaskExecutionReport({ data }: { data: OperationsData }) {
  const tasks = data.tasks || [
    { id: 301, title: "Draft Copywriting", deliverable: "April Content Calendar", priority: "high", status: "completed", assignee: "Clark K.", due_date: "2026-04-05" },
    { id: 302, title: "Design Assets", deliverable: "April Content Calendar", priority: "medium", status: "in_progress", assignee: "Diana P.", due_date: "2026-04-08" },
  ];

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center justify-between mb-1">
         <div>
           <h2 className="text-xl font-bold tracking-tight text-slate-900">Task Execution Report</h2>
           <p className="text-[13px] text-slate-500 mt-1">Track all execution tasks created under deliverables.</p>
         </div>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
         <table className="w-full text-sm text-left">
           <thead className="bg-slate-50 border-b border-slate-200">
             <tr>
               <th className="px-6 py-4 font-semibold text-slate-600 w-1/3">Task Title</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Parent Deliverable</th>
               <th className="px-6 py-4 font-semibold text-slate-600 text-center">Priority</th>
               <th className="px-6 py-4 font-semibold text-slate-600 text-center">Assignee</th>
               <th className="px-6 py-4 font-semibold text-right text-slate-600">Status</th>
             </tr>
           </thead>
           <tbody className="divide-y divide-slate-100 bg-white">
             {tasks && tasks.length > 0 ? tasks.map(task => (
               <tr key={task.id} className="hover:bg-slate-50/50 transition-colors">
                 <td className="px-6 py-4">
                   <div className="flex items-center gap-2 min-w-0">
                     <TaskIdBadge id={task.id} taskCode={(task as any).task_code} size="xs" />
                     <div className="font-semibold text-slate-800 truncate">{task.title}</div>
                   </div>
                   <div className="text-xs text-rose-500 mt-0.5 font-medium">Due: {task.due_date}</div>
                 </td>
                 <td className="px-6 py-4 text-slate-600">{task.deliverable}</td>
                 <td className="px-6 py-4 text-center">
                   <span className={`inline-flex items-center justify-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest ${
                     task.priority === 'high' ? 'bg-rose-100 text-rose-700' : 
                     task.priority === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-sky-100 text-sky-700'
                   }`}>
                     {task.priority}
                   </span>
                 </td>
                 <td className="px-6 py-4 text-center">
                    <span className="font-medium text-slate-700 text-xs bg-slate-100 px-2 py-1 rounded-md">{task.assignee}</span>
                 </td>
                 <td className="px-6 py-4 text-right">
                   <Badge variant="outline" className={`shadow-none font-bold uppercase tracking-wider text-[10px] ${
                      task.status === 'completed' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' :
                      task.status === 'in_progress' ? 'border-indigo-200 bg-indigo-50 text-indigo-700' :
                      'border-amber-200 bg-amber-50 text-amber-700'
                   }`}>
                     {task.status.replace('_', ' ')}
                   </Badge>
                 </td>
               </tr>
             )) : (
                <tr>
                   <td colSpan={5} className="px-6 py-12 text-center text-slate-500">No specific execution tasks currently logged.</td>
                </tr>
             )}
           </tbody>
         </table>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// CHILD REPORTS COMPONENTS
// ----------------------------------------------------

function ExecutiveSummaryReport({ data }: { data: OperationsData }) {
  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
       <div className="flex items-center justify-between mb-1">
         <div>
           <h2 className="text-xl font-bold tracking-tight text-slate-900">Executive Operations Summary</h2>
           <p className="text-[13px] text-slate-500 mt-1">High-level control view combining Contracts, Periods, Requests, and Tasks.</p>
         </div>
       </div>

       {/* High Level KPI ROW */}
       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
         <Card className="shadow-sm border-slate-200/60 overflow-hidden relative group">
           <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform"><Briefcase className="w-16 h-16"/></div>
           <CardContent className="p-5 flex flex-col justify-between h-full relative z-10">
             <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-2">Active Contracts</p>
             <h3 className="text-3xl font-bold tracking-tight text-indigo-700">{data.kpi.active_contracts}</h3>
             <div className="mt-2 text-xs font-semibold text-indigo-600 bg-indigo-50 inline-flex px-2 py-0.5 rounded-full w-max">
               Generating production work
             </div>
           </CardContent>
         </Card>

         <Card className="shadow-sm border-slate-200/60 overflow-hidden relative group">
           <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform"><CheckCircle2 className="w-16 h-16" fill="currentColor" /></div>
           <CardContent className="p-5 flex flex-col justify-between h-full relative z-10 cursor-pointer">
             <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-2">Completion Rate</p>
             <h3 className="text-3xl font-bold tracking-tight text-emerald-600">{data.kpi.completion_rate}%</h3>
             <div className="mt-2 text-xs font-semibold text-emerald-600 bg-emerald-50 inline-flex px-2 py-0.5 rounded-full w-max">
               Of {data.kpi.total_tasks} total tasks
             </div>
           </CardContent>
         </Card>

         <Card className="shadow-sm border-slate-200/60 overflow-hidden relative group">
           <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform"><AlertCircle className="w-16 h-16" strokeWidth={3} /></div>
           <CardContent className="p-5 flex flex-col justify-between h-full relative z-10">
             <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-2">Overdue Tasks</p>
             <h3 className="text-3xl font-bold tracking-tight text-rose-600">{data.kpi.overdue_tasks}</h3>
             <div className="mt-2 text-xs font-semibold text-rose-600 bg-rose-50 inline-flex px-2 py-0.5 rounded-full w-max">
               Immediate risk
             </div>
           </CardContent>
         </Card>

         <Card className="shadow-sm border-slate-200/60 overflow-hidden relative group">
           <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform"><Activity className="w-16 h-16"/></div>
           <CardContent className="p-5 flex flex-col justify-between h-full relative z-10">
             <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-2">7-Day Velocity</p>
             <h3 className="text-3xl font-bold tracking-tight text-sky-600">
               {data.completion_trend.reduce((a, b) => a + b.completed, 0)}
             </h3>
             <div className="mt-2 text-xs font-semibold text-sky-600 bg-sky-50 inline-flex px-2 py-0.5 rounded-full w-max">
               Tasks closed this week
             </div>
           </CardContent>
         </Card>

         <Card className="shadow-sm border-slate-200/60 overflow-hidden relative group">
           <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform"><Clock className="w-16 h-16" /></div>
           <CardContent className="p-5 flex flex-col justify-between h-full relative z-10">
             <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-2">Avg Cycle Time</p>
             <div className="flex items-baseline gap-1">
               <h3 className="text-3xl font-bold tracking-tight text-amber-600">{data.kpi.avg_cycle_days}</h3>
               <span className="text-sm font-bold text-amber-800">Days</span>
             </div>
             <div className="mt-2 text-xs font-semibold text-amber-700 bg-amber-50 inline-flex px-2 py-0.5 rounded-full w-max">
               From assignment to close
             </div>
           </CardContent>
         </Card>
       </div>

       {/* Chart & Distributions */}
       <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
             {/* Chart */}
             <Card className="shadow-sm border-slate-200/60">
               <CardHeader className="pb-2">
                 <div className="flex items-center justify-between">
                   <div>
                     <CardTitle className="text-lg flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-indigo-500" />
                        Execution Velocity Trend
                     </CardTitle>
                     <CardDescription>Number of production tasks completed per day</CardDescription>
                   </div>
                 </div>
               </CardHeader>
               <CardContent>
                 <div className="h-[250px] w-full mt-2">
                   <ResponsiveContainer width="100%" height="100%">
                     <AreaChart data={data.completion_trend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                       <defs>
                         <linearGradient id="colorCompletedEx" x1="0" y1="0" x2="0" y2="1">
                           <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4} />
                           <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                         </linearGradient>
                       </defs>
                       <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                       <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                       <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                       <RechartsTooltip 
                         contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                         itemStyle={{ color: '#0f172a', fontWeight: 'bold' }}
                       />
                       <Area type="monotone" dataKey="completed" stroke="#4f46e5" strokeWidth={3} fillOpacity={1} fill="url(#colorCompletedEx)" />
                     </AreaChart>
                   </ResponsiveContainer>
                 </div>
               </CardContent>
             </Card>

             {/* Contract Pipeline */}
             <Card className="shadow-sm border-slate-200/60 overflow-hidden">
                <CardHeader className="bg-white pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                     <Box className="w-5 h-5 text-emerald-600" />
                     <div>
                        <CardTitle className="text-lg">Contract Execution Pipeline</CardTitle>
                        <CardDescription>Active CRM Contracts and Deliverable Completion Progress</CardDescription>
                     </div>
                  </div>
                </CardHeader>
                <div className="overflow-x-auto max-h-[350px] overflow-y-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                      <tr>
                        <th className="px-6 py-3 font-semibold text-slate-600">Contract</th>
                        <th className="px-6 py-3 font-semibold text-slate-600">Client</th>
                        <th className="px-6 py-3 font-semibold text-slate-600 text-center">Health</th>
                        <th className="px-6 py-3 font-semibold text-slate-600">Fulfillment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {data.contracts_pipeline.slice(0, 10).map(contract => (
                        <tr key={contract.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-3">
                            <div className="font-semibold text-slate-800">{contract.name}</div>
                          </td>
                          <td className="px-6 py-3">
                            <span className="font-medium text-slate-600 text-[13px] bg-slate-100 px-2 py-1 rounded-md">{contract.client}</span>
                          </td>
                          <td className="px-6 py-3 text-center">
                            {contract.health === 'good' && <span className="inline-flex w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></span>}
                            {contract.health === 'warning' && <span className="inline-flex w-2.5 h-2.5 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)] cursor-help" title={`${contract.overdue_count} Overdue`}></span>}
                            {contract.health === 'at_risk' && <span className="inline-flex w-2.5 h-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)] cursor-help" title={`${contract.overdue_count} Overdue`}></span>}
                          </td>
                          <td className="px-6 py-3 w-[220px]">
                            <div className="flex items-center gap-3">
                              <div className="h-2 bg-slate-100 rounded-full flex-1 overflow-hidden" role="progressbar">
                                <div 
                                  className={`h-full rounded-full transition-all ${contract.health === 'at_risk' ? 'bg-rose-500' : 'bg-indigo-500'}`} 
                                  style={{ width: `${Math.max(0, Math.min(100, contract.progress_pct))}%` }} 
                                />
                              </div>
                              <span className="text-xs font-bold text-slate-700 min-w-[32px]">{contract.progress_pct}%</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
             </Card>
          </div>

          <div className="space-y-6">
             <Card className="shadow-sm border-slate-200/60">
               <CardHeader className="pb-2">
                 <CardTitle className="text-md flex items-center gap-2 text-slate-800">
                    <PieChartIcon className="w-5 h-5 text-indigo-500" /> Task Status Dist.
                 </CardTitle>
               </CardHeader>
               <CardContent>
                  <div className="h-[200px] w-full">
                     <ResponsiveContainer width="100%" height="100%">
                       <PieChart>
                         <Pie
                           data={data.distribution.status}
                           cx="50%" cy="50%" innerRadius={50} outerRadius={70} paddingAngle={2}
                           dataKey="count" nameKey="status"
                         >
                           {data.distribution.status.map((entry, index) => {
                              const colors: any = { completed: '#10b981', in_progress: '#3b82f6', pending: '#f59e0b', cancelled: '#64748b' };
                              return <Cell key={`cell-${index}`} fill={colors[entry.status] || '#94a3b8'} />;
                           })}
                         </Pie>
                         <RechartsTooltip 
                           formatter={(value, name) => [value, String(name).replace('_', ' ').toUpperCase()]} 
                           contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                         />
                       </PieChart>
                     </ResponsiveContainer>
                  </div>
               </CardContent>
             </Card>

             <Card className="shadow-sm border-slate-200/60">
               <CardHeader className="pb-2">
                 <CardTitle className="text-md flex items-center gap-2 text-slate-800">
                    <BarChart3 className="w-5 h-5 text-indigo-500" /> Priority Funnel
                 </CardTitle>
               </CardHeader>
               <CardContent>
                  <div className="h-[200px] w-full">
                     <ResponsiveContainer width="100%" height="100%">
                       <PieChart>
                         <Pie
                           data={data.distribution.priority}
                           cx="50%" cy="50%" innerRadius={50} outerRadius={70} paddingAngle={2}
                           dataKey="count" nameKey="priority"
                         >
                           {data.distribution.priority.map((entry, index) => {
                              const colors: any = { high: '#ef4444', medium: '#f59e0b', low: '#3b82f6' };
                              return <Cell key={`cell-${index}`} fill={colors[entry.priority] || '#94a3b8'} />;
                           })}
                         </Pie>
                         <RechartsTooltip 
                           formatter={(value, name) => [value, String(name).toUpperCase()]} 
                           contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                         />
                       </PieChart>
                     </ResponsiveContainer>
                  </div>
               </CardContent>
             </Card>
          </div>
       </div>

       {/* Overdue Matrix (From User Phase 1 Request) */}
       {data.overdue_details && data.overdue_details.length > 0 && (
         <Card className="shadow-sm border-rose-200/60 overflow-hidden bg-white">
           <CardHeader className="bg-rose-50/50 pb-4 border-b border-rose-100">
             <div className="flex items-center gap-2 text-rose-700">
               <ShieldAlert className="w-5 h-5" />
               <div>
                 <CardTitle className="text-lg">Critical Contract Risks & Overdue Works</CardTitle>
                 <CardDescription className="text-rose-600/80">Identify blockages directly impacting CRM Clients</CardDescription>
               </div>
             </div>
           </CardHeader>
           <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
             <table className="w-full text-sm text-left">
               <thead className="bg-white text-slate-500 border-b border-rose-100 sticky top-0 z-10">
                 <tr>
                   <th className="px-6 py-3 font-semibold w-1/3 text-slate-600">Delayed Deliverable / Task</th>
                   <th className="px-6 py-3 font-semibold text-slate-600">Contract Origin</th>
                   <th className="px-6 py-3 font-semibold text-slate-600">Task Assignee</th>
                   <th className="px-6 py-3 font-semibold text-right text-slate-600">Delay Period</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-rose-50 bg-white">
                 {data.overdue_details.slice(0, 8).map(overdue => (
                   <tr key={`overdue-${overdue.id}`} className="hover:bg-rose-50/20 transition-colors">
                     <td className="px-6 py-3">
                       <div className="font-semibold text-slate-800">{overdue.title}</div>
                       <div className="text-xs text-rose-500 mt-0.5 font-medium">Was Due: {overdue.due_date}</div>
                     </td>
                     <td className="px-6 py-3">
                       <span className="font-medium text-slate-700">{overdue.project}</span>
                     </td>
                     <td className="px-6 py-3">
                       <span className="inline-flex items-center gap-2 text-slate-600 font-medium bg-slate-50 px-2.5 py-1 rounded-md">
                          <Users className="w-3 h-3 text-slate-400" />
                          {overdue.assignee}
                       </span>
                     </td>
                     <td className="px-6 py-3 text-right">
                       <Badge variant="destructive" className="bg-rose-100 text-rose-700 hover:bg-rose-100 shadow-none border-0 font-bold whitespace-nowrap">
                         {overdue.days_overdue} Days Overdue
                       </Badge>
                     </td>
                   </tr>
                 ))}
               </tbody>
             </table>
           </div>
         </Card>
       )}
    </div>
  );
}


function AssigneeWorkloadReport({ data }: { data: OperationsData }) {
  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center justify-between mb-2">
         <div>
           <h2 className="text-xl font-bold tracking-tight text-slate-900">Assignee Workload Report</h2>
           <p className="text-[13px] text-slate-500 mt-1">
             Show work volume, delay pressure, and current load points per staff member.
           </p>
         </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
         {data.assignee_workload.length === 0 ? (
            <div className="col-span-full py-12 text-center text-slate-500 bg-white rounded-xl border border-slate-200">
               No active assignee workload found in database.
            </div>
         ) : (
           data.assignee_workload.map(staff => {
              // Calculate a simple utilization health
              const usagePct = staff.total_assigned > 0 ? (staff.completed / staff.total_assigned) * 100 : 0;
              const hasHeavyLoad = staff.pending > 10;
              const hasCriticalOverdue = staff.overdue > 3;

              return (
                <div key={staff.id} className={`group bg-white rounded-xl border p-5 transition-all duration-300 hover:shadow-lg ${hasCriticalOverdue ? 'border-rose-200 hover:border-rose-300' : 'border-slate-200 hover:border-indigo-200'}`}>
                   {/* Header Row */}
                   <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-[42px] h-[42px] rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-200 flex items-center justify-center text-slate-500 font-bold text-lg">
                           {staff.avatar ? <img src={staff.avatar} className="w-full h-full object-cover" alt={staff.name} /> : staff.name.substring(0,2).toUpperCase()}
                        </div>
                        <div>
                           <h3 className="font-bold text-slate-800 leading-tight">{staff.name}</h3>
                           <p className="text-[10px] tracking-wider uppercase text-slate-500 font-semibold mt-0.5">{staff.department || 'Production Staff'}</p>
                        </div>
                      </div>
                      
                      {/* Warning Indicator */}
                      {hasCriticalOverdue ? (
                         <div className="p-1.5 bg-rose-50 rounded-md text-rose-500" title="High Overdue Volumes">
                            <AlertCircle className="w-4 h-4" />
                         </div>
                      ) : null}
                   </div>
                   
                   {/* Main Stats */}
                   <div className="space-y-4">
                     {/* Load Indicators */}
                     <div className="flex justify-between items-end">
                        <div>
                           <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Active Load</div>
                           <div className="text-2xl font-black text-slate-800">{staff.pending}</div>
                        </div>
                        <div className="text-right">
                           <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Overdue Tasks</div>
                           <div className={`text-2xl font-black ${staff.overdue > 0 ? 'text-rose-600' : 'text-slate-300'}`}>{staff.overdue}</div>
                        </div>
                     </div>
                     
                     {/* Progress Bar */}
                     <div className="pt-2">
                       <div className="flex justify-between text-[11px] font-bold text-slate-500 mb-1.5">
                          <span>Completion Pace</span>
                          <span>{staff.completed} / {staff.total_assigned} Total</span>
                       </div>
                       <div className="h-1.5 bg-slate-100 rounded-full flex-1 overflow-hidden" role="progressbar">
                          <div 
                            className={`h-full rounded-full transition-all ${staff.completed === staff.total_assigned && staff.total_assigned > 0 ? 'bg-emerald-500' : 'bg-indigo-500'}`} 
                            style={{ width: `${Math.max(0, Math.min(100, usagePct))}%` }} 
                          />
                       </div>
                     </div>

                     {/* Status Chips */}
                     <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                        {hasHeavyLoad && (
                          <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-100 px-2 py-0.5 rounded-md">Heavy Queues</span>
                        )}
                        {staff.overdue > 0 && (
                          <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-100 px-2 py-0.5 rounded-md">{staff.overdue} Tasks Escalated</span>
                        )}
                        {!hasHeavyLoad && staff.overdue === 0 && staff.pending > 0 && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-md">Optimal Capacity</span>
                        )}
                        {staff.pending === 0 && staff.total_assigned === 0 && (
                          <span className="text-[10px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">No Active Assignments</span>
                        )}
                     </div>
                   </div>
                </div>
              );
           })
         )}
      </div>
    </div>
  );
}

function MonthlyOperationsReport({ data }: { data: OperationsData }) {
  const items = data.monthly_operations || [];
  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center justify-between mb-1">
         <div>
           <h2 className="text-xl font-bold tracking-tight text-slate-900">Monthly Operations Summary</h2>
           <p className="text-[13px] text-slate-500 mt-1">Formal management summary of total execution volume broken down by month.</p>
         </div>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
         <table className="w-full text-sm text-left">
           <thead className="bg-slate-50 border-b border-slate-200">
             <tr>
               <th className="px-6 py-4 font-semibold text-slate-600">Month</th>
               <th className="px-6 py-4 font-semibold text-center text-slate-600">Active Contracts</th>
               <th className="px-6 py-4 font-semibold text-center text-slate-600">Tasks Completed</th>
               <th className="px-6 py-4 font-semibold text-right text-slate-600">Operations Value</th>
             </tr>
           </thead>
           <tbody className="divide-y divide-slate-100 bg-white">
             {items && items.length > 0 ? items.map((item, idx) => (
               <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                 <td className="px-6 py-4 font-semibold text-slate-800">{item.month}</td>
                 <td className="px-6 py-4 text-center">
                    <span className="font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-md">{item.active_contracts}</span>
                 </td>
                 <td className="px-6 py-4 text-center text-emerald-600 font-bold">{item.completed_tasks}</td>
                 <td className="px-6 py-4 text-right font-medium text-slate-800">{item.value}</td>
               </tr>
             )) : (
                <tr><td colSpan={4} className="px-6 py-12 text-center text-slate-500">No monthly operational history to display.</td></tr>
             )}
           </tbody>
         </table>
      </div>
    </div>
  );
}

function ContractExecutionReport({ data }: { data: OperationsData }) {
  const items = data.contract_execution || [];
  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center justify-between mb-1">
         <div>
           <h2 className="text-xl font-bold tracking-tight text-slate-900">Contract Execution Report</h2>
           <p className="text-[13px] text-slate-500 mt-1">Track comprehensive production execution progress grouped by specific CRM Contracts.</p>
         </div>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
         <table className="w-full text-sm text-left">
           <thead className="bg-slate-50 border-b border-slate-200">
             <tr>
               <th className="px-6 py-4 font-semibold text-slate-600">Client / Contract</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Start Date</th>
               <th className="px-6 py-4 font-semibold text-slate-600 text-center">Deliverables</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Progress</th>
               <th className="px-6 py-4 font-semibold text-right text-slate-600">Status</th>
             </tr>
           </thead>
           <tbody className="divide-y divide-slate-100 bg-white">
             {items && items.length > 0 ? items.map(item => (
               <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                 <td className="px-6 py-4">
                   <div className="font-semibold text-slate-800">{item.contract}</div>
                   <div className="text-xs text-slate-500 mt-0.5">{item.client}</div>
                 </td>
                 <td className="px-6 py-4 text-slate-600 font-medium">{item.start_date || 'N/A'}</td>
                 <td className="px-6 py-4 text-center">
                    <span className="font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md">{item.deliverables_count}</span>
                 </td>
                 <td className="px-6 py-4 w-[200px]">
                    <div className="flex items-center gap-2">
                       <div className="h-1.5 flex-1 bg-slate-100 rounded-full overflow-hidden">
                         <div className="h-full bg-emerald-500" style={{ width: `${item.progress}%` }}></div>
                       </div>
                       <span className="text-xs font-bold text-slate-600 w-8">{item.progress}%</span>
                    </div>
                 </td>
                 <td className="px-6 py-4 text-right">
                   <Badge variant="outline" className="shadow-none font-bold uppercase tracking-wider text-[10px] border-slate-200 bg-slate-50 text-slate-600">
                     {item.status}
                   </Badge>
                 </td>
               </tr>
             )) : (
                <tr>
                   <td colSpan={5} className="px-6 py-12 text-center text-slate-500">No contracts found in active execution pipeline.</td>
                </tr>
             )}
           </tbody>
         </table>
      </div>
    </div>
  );
}

function PeriodQuotaReport({ data }: { data: OperationsData }) {
  const items = data.period_quota || [];
  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center justify-between mb-1">
         <div>
           <h2 className="text-xl font-bold tracking-tight text-slate-900">Period & Quota Consumption</h2>
           <p className="text-[13px] text-slate-500 mt-1">Track monthly utilization of specific quotas inside active contract periods.</p>
         </div>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
         <table className="w-full text-sm text-left">
           <thead className="bg-slate-50 border-b border-slate-200">
             <tr>
               <th className="px-6 py-4 font-semibold text-slate-600 w-1/3">Contract / Period</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Quota Type</th>
               <th className="px-6 py-4 font-semibold text-center text-slate-600">Allocated</th>
               <th className="px-6 py-4 font-semibold text-center text-slate-600">Used</th>
               <th className="px-6 py-4 font-semibold text-right text-slate-600">Status</th>
             </tr>
           </thead>
           <tbody className="divide-y divide-slate-100 bg-white">
             {items && items.length > 0 ? items.map(item => (
               <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                 <td className="px-6 py-4">
                   <div className="font-semibold text-slate-800">{item.contract}</div>
                   <div className="text-xs text-indigo-500 font-medium mt-0.5">Month: {item.period}</div>
                 </td>
                 <td className="px-6 py-4 text-slate-600 font-medium capitalize">{item.quota_type.replace('_', ' ')}</td>
                 <td className="px-6 py-4 text-center">
                    <span className="font-bold text-slate-700">{item.allocated}</span>
                 </td>
                 <td className="px-6 py-4 text-center">
                    <span className={`font-bold ${item.used > item.allocated ? 'text-rose-600' : 'text-emerald-600'}`}>{item.used}</span>
                 </td>
                 <td className="px-6 py-4 text-right">
                   <Badge variant="outline" className={`shadow-none font-bold uppercase tracking-wider text-[10px] ${
                      item.status === 'open' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' :
                      'border-slate-200 bg-slate-50 text-slate-600'
                   }`}>
                     {item.status}
                   </Badge>
                 </td>
               </tr>
             )) : (
                <tr>
                   <td colSpan={5} className="px-6 py-12 text-center text-slate-500">No active quota consumption tracking identified.</td>
                </tr>
             )}
           </tbody>
         </table>
      </div>
    </div>
  );
}

function TeamAssignmentReport({ data }: { data: OperationsData }) {
  const items = data.team_assignment || [];
  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center justify-between mb-1">
         <div>
           <h2 className="text-xl font-bold tracking-tight text-slate-900">Team Assignment Delivery</h2>
           <p className="text-[13px] text-slate-500 mt-1">Breakdown of operational capacity and historical turnaround times by team member.</p>
         </div>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
         <table className="w-full text-sm text-left">
           <thead className="bg-slate-50 border-b border-slate-200">
             <tr>
               <th className="px-6 py-4 font-semibold text-slate-600 w-1/3">Staff / Team Member</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Department</th>
               <th className="px-6 py-4 font-semibold text-center text-slate-600">Active Pipeline Tasks</th>
               <th className="px-6 py-4 font-semibold text-center text-slate-600">Avg Turnaround</th>
               <th className="px-6 py-4 font-semibold text-right text-slate-600">Utilization %</th>
             </tr>
           </thead>
           <tbody className="divide-y divide-slate-100 bg-white">
             {items && items.length > 0 ? items.map(item => (
               <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                 <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                       <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 font-bold hidden sm:flex">
                          {item.assignee.substring(0, 1)}
                       </div>
                       <div className="font-semibold text-slate-800">{item.assignee}</div>
                    </div>
                 </td>
                 <td className="px-6 py-4 text-slate-600 font-medium">{item.department}</td>
                 <td className="px-6 py-4 text-center">
                    <span className="font-bold text-slate-700 text-lg">{item.active_tasks}</span>
                 </td>
                 <td className="px-6 py-4 text-center">
                    <Badge variant="outline" className="shadow-none border-indigo-200 bg-indigo-50 text-indigo-700 font-bold whitespace-nowrap">
                      {item.avg_turnaround}
                    </Badge>
                 </td>
                 <td className="px-6 py-4 text-right">
                    <span className="font-bold text-slate-800 bg-slate-100 px-3 py-1.5 rounded-lg">{item.utilization}</span>
                 </td>
               </tr>
             )) : (
                <tr>
                   <td colSpan={5} className="px-6 py-12 text-center text-slate-500">No active assignment data found across the team.</td>
                </tr>
             )}
           </tbody>
         </table>
      </div>
    </div>
  );
}

function CreditTopupReport({ data }: { data: OperationsData }) {
  const items = data.credit_topup || [];
  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center justify-between mb-1">
         <div>
           <h2 className="text-xl font-bold tracking-tight text-slate-900">Credit & Extra Order Topups</h2>
           <p className="text-[13px] text-slate-500 mt-1">Management report on operational overages and explicit extra deliverable billing requests.</p>
         </div>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
         <table className="w-full text-sm text-left">
           <thead className="bg-slate-50 border-b border-slate-200">
             <tr>
               <th className="px-6 py-4 font-semibold text-slate-600 w-1/3">Client / Contract</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Request Type</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Date Requested</th>
               <th className="px-6 py-4 font-semibold text-right text-slate-600">Billed RM</th>
             </tr>
           </thead>
           <tbody className="divide-y divide-slate-100 bg-white">
             {items && items.length > 0 ? items.map(item => (
               <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                 <td className="px-6 py-4">
                   <div className="font-semibold text-slate-800">{item.client}</div>
                   <div className="text-xs text-slate-500 mt-0.5">{item.contract}</div>
                 </td>
                 <td className="px-6 py-4">
                    <Badge className="bg-amber-100 text-amber-800 shadow-none hover:bg-amber-100">{item.type}</Badge>
                 </td>
                 <td className="px-6 py-4 text-slate-600 font-medium">{item.requested_date || 'N/A'}</td>
                 <td className="px-6 py-4 text-right">
                    <span className="font-bold text-slate-800">RM {item.amount}</span>
                 </td>
               </tr>
             )) : (
                <tr>
                   <td colSpan={4} className="px-6 py-12 text-center text-slate-500">No active overages or topup requests in pipeline.</td>
                </tr>
             )}
           </tbody>
         </table>
      </div>
    </div>
  );
}

function DailyTodoReport({ data }: { data: OperationsData }) {
  const tasks = data.daily_todo || [];
  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center justify-between mb-1">
         <div>
           <h2 className="text-xl font-bold tracking-tight text-slate-900">Daily To-Do Feed</h2>
           <p className="text-[13px] text-slate-500 mt-1">Live feed of immediate production tasks generated from assignments.</p>
         </div>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
         <table className="w-full text-sm text-left">
           <thead className="bg-slate-50 border-b border-slate-200">
             <tr>
               <th className="px-6 py-4 font-semibold text-slate-600 w-1/3">Today's Task</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Deliverable Origin</th>
               <th className="px-6 py-4 font-semibold text-center text-slate-600">Priority</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Assigned Profile</th>
             </tr>
           </thead>
           <tbody className="divide-y divide-slate-100 bg-white">
             {tasks && tasks.length > 0 ? tasks.map(task => (
               <tr key={task.id} className="hover:bg-slate-50/50 transition-colors">
                 <td className="px-6 py-4">
                   <div className="font-semibold text-slate-800 flex items-center gap-2 min-w-0">
                       <CheckCircle2 className="w-4 h-4 text-slate-300 shrink-0" />
                       <TaskIdBadge id={task.id} taskCode={(task as any).task_code} size="xs" />
                       <span className="truncate">{task.title}</span>
                   </div>
                   <div className="text-xs text-rose-500 font-medium mt-1 ml-6">Due: {task.due_date || 'ASAP'}</div>
                 </td>
                 <td className="px-6 py-4 text-slate-600">{task.deliverable}</td>
                 <td className="px-6 py-4 text-center">
                   <span className={`inline-flex items-center justify-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest ${
                     task.priority === 'high' ? 'bg-rose-100 text-rose-700' : 
                     task.priority === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-sky-100 text-sky-700'
                   }`}>
                     {task.priority || 'Medium'}
                   </span>
                 </td>
                 <td className="px-6 py-4">
                    <span className="font-medium text-slate-700 text-sm">{task.assignee}</span>
                 </td>
               </tr>
             )) : (
                <tr>
                   <td colSpan={4} className="px-6 py-12 text-center text-slate-500">The daily to-do list is beautifully clear.</td>
                </tr>
             )}
           </tbody>
         </table>
      </div>
    </div>
  );
}

function SubtaskProgressReport({ data }: { data: OperationsData }) {
  const tasks = data.subtask_progress || [];
  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center justify-between mb-1">
         <div>
           <h2 className="text-xl font-bold tracking-tight text-slate-900">Subtask Progress Monitor</h2>
           <p className="text-[13px] text-slate-500 mt-1">Deep analysis of intricate production checklist progressions underneath tasks.</p>
         </div>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
         <table className="w-full text-sm text-left">
           <thead className="bg-slate-50 border-b border-slate-200">
             <tr>
               <th className="px-6 py-4 font-semibold text-slate-600 w-1/3">Parent Task Group</th>
               <th className="px-6 py-4 font-semibold text-slate-600 text-center">Subtasks Status</th>
               <th className="px-6 py-4 font-semibold text-slate-600">Volume Progress</th>
               <th className="px-6 py-4 font-semibold text-right text-slate-600">Task Owner</th>
             </tr>
           </thead>
           <tbody className="divide-y divide-slate-100 bg-white">
             {tasks && tasks.length > 0 ? tasks.map((task, idx) => (
               <tr key={task.id || idx} className="hover:bg-slate-50/50 transition-colors">
                 <td className="px-6 py-4">
                   <div className="font-semibold text-slate-800">{task.task}</div>
                 </td>
                 <td className="px-6 py-4 text-center">
                    <span className="font-bold text-slate-700 text-lg">{task.completed_subtasks} <span className="text-slate-400 font-medium text-sm">/ {task.total_subtasks}</span></span>
                 </td>
                 <td className="px-6 py-4 w-[250px]">
                    <div className="flex items-center gap-3">
                       <div className="h-2 flex-1 bg-slate-100 rounded-full overflow-hidden">
                         <div className="h-full bg-indigo-500" style={{ width: `${task.progress}%` }}></div>
                       </div>
                       <span className="text-xs font-bold text-slate-600 w-8">{task.progress}%</span>
                    </div>
                 </td>
                 <td className="px-6 py-4 text-right">
                    <span className="font-medium text-slate-600">{task.assignee}</span>
                 </td>
               </tr>
             )) : (
                <tr>
                   <td colSpan={4} className="px-6 py-12 text-center text-slate-500">No checklists or subtasks have been logged for analytics.</td>
                </tr>
             )}
           </tbody>
         </table>
      </div>
    </div>
  );
}
