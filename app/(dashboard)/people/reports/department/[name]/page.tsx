'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { useParams, useRouter } from 'next/navigation';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/ui/stat-card';
import { PageHeader } from '@/components/layout/page-header';
import { PageSkeleton } from '@/components/ui/skeleton-loader';
import { reportsApi } from '@/lib/reports-api';
import { ArrowLeft, Users } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

export default function DepartmentReportPage() {
  const router = useRouter();
  const params = useParams();
  const department = params?.name as string;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportData, setReportData] = useState<any>(null);
  const [startDate, setStartDate] = useState<Date>(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [endDate, setEndDate] = useState<Date>(new Date());

  // Load department report
  const loadReport = async () => {
    if (!department) return;
    setLoading(true);
    setError(null);
    try {
      const data = await reportsApi.departmentReport(
        decodeURIComponent(department),
        format(startDate, 'yyyy-MM-dd'),
        format(endDate, 'yyyy-MM-dd')
      );
      setReportData(data.data);
    } catch (err) {
      console.error('Failed to load report:', err);
      setError('Failed to load department report. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [department]);

  if (loading) {
    return <PageSkeleton />;
  }

  if (!department || !reportData) {
    return (
      <div className="flex min-h-screen bg-background">
        <main className="main-content">
          <PageHeader
            title="Department Report"
            actions={
              <Button variant="ghost" size="sm" onClick={() => router.back()}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
            }
          />
          <div className="p-6">
            <Card>
              <CardContent className="pt-6">
                <p className="text-center text-muted-foreground">
                  {!department ? 'Department not found' : 'No data available'}
                </p>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  const summary = reportData.summary;
  const employees = reportData.employee_breakdown;

  // Prepare data for chart
  const chartData = employees.map((emp: any) => ({
    name: emp.name.split(' ')[0], // First name only for chart
    attendance_rate: emp.attendance_rate,
    total_hours: emp.total_hours,
  }));

  return (
    <div className="flex min-h-screen bg-background">
      <main className="main-content">
        <PageHeader
          title={reportData.department}
          description={`Department Attendance Report`}
          actions={
            <Button variant="ghost" size="sm" onClick={() => router.back()}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          }
        />

        {/* Error Message */}
        {error && (
          <div className="px-6 pt-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* Content */}
        <div className="p-4 space-y-4">
        {/* Date Range Filter */}
        <div className="flex gap-3 items-end bg-card p-3 rounded-lg border">
          <div className="flex-1">
            <DatePicker
              label="Start Date"
              value={startDate}
              onChange={setStartDate}
            />
          </div>
          <div className="flex-1">
            <DatePicker
              label="End Date"
              value={endDate}
              onChange={setEndDate}
            />
          </div>
          <Button onClick={loadReport} disabled={loading}>
            {loading ? 'Loading...' : 'Load'}
          </Button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            title="Total Employees"
            value={summary.total_employees}
            subtitle="In this department"
          />
          <StatCard
            title="Avg Attendance Rate"
            value={`${summary.average_attendance_rate}%`}
            subtitle="Department average"
          />
          <StatCard
            title="Work Days"
            value={summary.work_days}
            subtitle="In period"
          />
          <StatCard
            title="Late Arrivals"
            value={summary.late_arrivals_total}
            subtitle="This period"
          />
        </div>

        {/* Summary Box */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Summary Statistics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Total Attendance Records</p>
                <p className="text-xl font-bold">{summary.total_attendance_records}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Avg Hours per Employee</p>
                <p className="text-xl font-bold">{summary.average_hours_per_employee}h</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Attendance Rate</p>
                <p className="text-xl font-bold">{summary.average_attendance_rate}%</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Attendance Rate Chart */}
        {chartData.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Attendance Rates by Employee</CardTitle>
              <CardDescription>
                Comparative attendance rates for all employees
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={chartData} margin={{ bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    angle={-45}
                    textAnchor="end"
                    height={100}
                  />
                  <YAxis domain={[0, 100]} />
                  <Tooltip formatter={(value) => `${value}%`} />
                  <Bar dataKey="attendance_rate" fill="#0088FE" name="Attendance Rate %" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {/* Employee Breakdown Table */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Employee Breakdown</CardTitle>
            <CardDescription>
              Individual attendance metrics for each employee
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 px-3 font-semibold text-sm">Employee</th>
                    <th className="text-left py-2 px-3 font-semibold text-sm">Position</th>
                    <th className="text-center py-2 px-3 font-semibold text-sm">Present</th>
                    <th className="text-center py-2 px-3 font-semibold text-sm">Absent</th>
                    <th className="text-center py-2 px-3 font-semibold text-sm">Rate %</th>
                    <th className="text-center py-3 px-4 font-semibold">Total Hours</th>
                    <th className="text-center py-3 px-4 font-semibold">Avg Hours</th>
                    <th className="text-center py-3 px-4 font-semibold">Late</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((employee: any, index: number) => (
                    <tr key={index} className="border-b hover:bg-muted/50 transition-colors">
                      <td className="py-3 px-4 font-medium">
                        <Button
                          variant="link"
                          className="p-0 h-auto text-primary"
                          onClick={() =>
                            router.push(`/people/reports/employee/${employee.id}`)
                          }
                        >
                          {employee.name}
                        </Button>
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">{employee.position}</td>
                      <td className="py-3 px-4 text-center">{employee.present_days}</td>
                      <td className="py-3 px-4 text-center">{employee.absent_days}</td>
                      <td className="py-3 px-4 text-center font-semibold">
                        {employee.attendance_rate}%
                      </td>
                      <td className="py-3 px-4 text-center">{employee.total_hours}h</td>
                      <td className="py-3 px-4 text-center">{employee.average_hours}h</td>
                      <td className="py-3 px-4 text-center">
                        <Badge
                          variant={employee.late_arrivals > 0 ? 'secondary' : 'outline'}
                          className="text-xs"
                        >
                          {employee.late_arrivals}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
        </div>
      </main>
    </div>
  );
}
