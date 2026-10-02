"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { 
  FileText, Plus, Search, ChevronRight, 
  CalendarDays, User, ArrowUpRight, ArrowDownRight,
  Loader2, Lock, CheckCircle2, Clock
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageSkeleton } from "@/components/ui/skeleton-loader";
import { financeReportsApi } from "@/lib/finance-reports-api";
import { useAuth } from "@/contexts/auth-context";
import { useRouter } from "next/navigation";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
// Uses native alert/console for notifications

interface FinanceReport {
  id: number;
  month: number;
  year: number;
  title: string;
  status: string;
  generated_at: string;
  locked_at: string | null;
  generatedBy?: { id: number; name: string };
  kpis?: Array<{
    kpi_key: string;
    section_key: string;
    value: number;
  }>;
}

export default function MonthlyFinanceReportsPage() {
  const { hasRole } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<FinanceReport[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [createMonth, setCreateMonth] = useState((new Date().getMonth() + 1).toString());
  const [createYear, setCreateYear] = useState(new Date().getFullYear().toString());
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadReports();
  }, []);

  const loadReports = async () => {
    try {
      setLoading(true);
      const res = await financeReportsApi.getMonthlyReports();
      if (res.success) {
        setReports(res.data);
      }
    } catch (error) {
      console.error("Failed to load reports", error);
      console.error("Failed to load reports", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateReport = async () => {
    try {
      setCreating(true);
      const res = await financeReportsApi.generateMonthlyReport(parseInt(createMonth), parseInt(createYear));
      if (res.success) {
        // success - navigating
        setCreateDialogOpen(false);
        router.push(`/finance/reports/monthly/${res.data.id}`);
      }
    } catch (error: any) {
      alert(error.message || "Failed to create report. A report for this month may already exist.");
    } finally {
      setCreating(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200"><FileText className="w-3 h-3" /> Draft</span>;
      case 'in_review':
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-200"><Clock className="w-3 h-3" /> In Review</span>;
      case 'final':
      case 'approved':
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200"><CheckCircle2 className="w-3 h-3" /> Approved</span>;
      case 'locked':
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-800 text-white border border-slate-700"><Lock className="w-3 h-3" /> Locked</span>;
      default:
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">{status}</span>;
    }
  };

  const getNetProfit = (report: FinanceReport) => {
    if (!report.kpis) return null;
    const incomeKpi = report.kpis.find(k => k.kpi_key === 'total_invoiced' || k.kpi_key === 'total_received');
    const expenseKpi = report.kpis.find(k => k.kpi_key === 'total_expense');
    const inc = incomeKpi ? Number(incomeKpi.value) : 0;
    const exp = expenseKpi ? Number(expenseKpi.value) : 0;
    return inc - exp;
  };

  const filteredReports = reports.filter(r => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      return r.title.toLowerCase().includes(s) || (r.year + "-" + r.month).includes(s);
    }
    return true;
  });

  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  if (loading) return <PageSkeleton />;

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Monthly Finance Reports</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">Consolidated overview of income, payroll, fixed and operating expenses</p>
        </div>
      </div>

      <div className="space-y-3">
          
          {/* Top Actions & Filters */}
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input 
                  placeholder="Search reports..." 
                  className="pl-9 w-full sm:w-[260px] bg-slate-50 border-slate-200 focus-visible:ring-indigo-500 rounded-xl"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[160px] bg-slate-50 border-slate-200 rounded-xl">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="in_review">In Review</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="locked">Locked</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button className="w-full sm:w-auto gap-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-md shadow-indigo-600/20">
                  <Plus className="h-4 w-4" /> Create New Report
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>Create Monthly Report</DialogTitle>
                  <DialogDescription>
                    Select the billing cycle for the new finance report.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Month</label>
                      <Select value={createMonth} onValueChange={setCreateMonth}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select Month" />
                        </SelectTrigger>
                        <SelectContent>
                          {monthNames.map((m, i) => (
                            <SelectItem key={i} value={(i + 1).toString()}>{m}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Year</label>
                      <Select value={createYear} onValueChange={setCreateYear}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select Year" />
                        </SelectTrigger>
                        <SelectContent>
                          {[0, 1, 2, 3].map((offset) => {
                            const y = new Date().getFullYear() - offset;
                            return <SelectItem key={y} value={y.toString()}>{y}</SelectItem>;
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
                  <Button onClick={handleCreateReport} disabled={creating} className="bg-indigo-600 hover:bg-indigo-700 text-white">
                    {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Generate Report
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          {/* Reports Grid */}
          {filteredReports.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center border-2 border-dashed border-slate-200 rounded-3xl bg-white/50">
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                <FileText className="h-8 w-8 text-slate-400" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">No reports found</h3>
              <p className="text-slate-500 max-w-sm mb-6">
                You haven't generated any monthly finance reports yet, or none match your filters.
              </p>
              <Button onClick={() => setCreateDialogOpen(true)} variant="outline" className="rounded-xl">
                Create First Report
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredReports.map((report) => {
                const net = getNetProfit(report);
                const isPositive = net !== null && net >= 0;
                
                return (
                  <Link 
                    href={`/finance/reports/monthly/${report.id}`} 
                    key={report.id}
                    className="group flex flex-col bg-white rounded-3xl border border-slate-200/60 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] hover:shadow-[0_10px_40px_-10px_rgba(0,0,0,0.08)] hover:-translate-y-1 hover:border-indigo-200 transition-all duration-300 overflow-hidden"
                  >
                    <div className="p-6 flex-1">
                      <div className="flex justify-between items-start mb-4">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 group-hover:scale-110 group-hover:bg-indigo-600 group-hover:text-white transition-all duration-300">
                          <CalendarDays className="w-6 h-6" />
                        </div>
                        {getStatusBadge(report.status)}
                      </div>
                      
                      <h3 className="text-xl font-bold text-slate-800 mb-1 group-hover:text-indigo-900 transition-colors">
                        {report.title}
                      </h3>
                      <div className="flex items-center gap-2 text-sm text-slate-500 mb-6">
                        <User className="w-4 h-4" />
                        <span>Prepped by {report.generatedBy?.name || 'System'}</span>
                      </div>

                      {/* Mini KPI Preview */}
                      {net !== null && (
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                          <span className="text-sm font-medium text-slate-600">Net Result</span>
                          <div className={`flex items-center gap-1.5 font-bold ${isPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
                            ${Math.abs(net).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            {isPositive ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="bg-slate-50 border-t border-slate-100 px-6 py-4 flex items-center justify-between text-sm font-medium text-indigo-600">
                      <span>Open Workspace</span>
                      <div className="w-8 h-8 rounded-full bg-white border border-indigo-100 flex items-center justify-center group-hover:bg-indigo-600 group-hover:border-indigo-600 group-hover:text-white transition-colors">
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
  );
}
