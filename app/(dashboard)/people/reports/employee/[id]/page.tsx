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
import { ArrowLeft, Download, Clock, CheckCircle } from 'lucide-react';

export default function EmployeeReportPage() {
  const router = useRouter();
  const params = useParams();
  const employeeId = params?.id as string;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportData, setReportData] = useState<any>(null);
  const [startDate, setStartDate] = useState<Date>(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [endDate, setEndDate] = useState<Date>(new Date());

  // Load employee report
  const loadReport = async () => {
    if (!employeeId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await reportsApi.employeeReport(
        employeeId,
        format(startDate, 'yyyy-MM-dd'),
        format(endDate, 'yyyy-MM-dd')
      );
      setReportData(data.data);
    } catch (err) {
      console.error('Failed to load report:', err);
      setError('Failed to load employee report. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [employeeId]);

  if (loading) {
    return <PageSkeleton />;
  }

  if (!employeeId || !reportData) {
    return (
      <div className="flex min-h-screen bg-background">
        <main className="main-content">
          <PageHeader
            title="Employee Report"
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
                  {!employeeId ? 'Employee ID not found' : 'No data available'}
                </p>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  const stats = reportData.statistics;
  const employee = reportData.employee;

  return (
    <div className="flex min-h-screen bg-background">
      <main className="main-content">
        <PageHeader
          title={employee.name}
          description={`${employee.position} • ${employee.department}`}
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

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            title="Attendance Rate"
            value={`${stats.attendance_rate}%`}
            subtitle={`${stats.present_days} of ${stats.work_days} days`}
          />
          <StatCard
            title="Absent Days"
            value={stats.absent_days}
            subtitle="Days not present"
          />
          <StatCard
            title="Total Hours"
            value={`${stats.total_hours}h`}
            subtitle={`${stats.average_hours_per_day}h avg`}
          />
          <StatCard
            title="Late Arrivals"
            value={stats.late_arrivals}
            subtitle="This period"
          />
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Summary Statistics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Work Days</p>
                <p className="text-xl font-bold">{stats.work_days}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Max Hours in a Day</p>
                <p className="text-xl font-bold">{stats.max_hours}h</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Min Hours in a Day</p>
                <p className="text-xl font-bold">{stats.min_hours}h</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Daily Records Table */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Daily Attendance Records</CardTitle>
            <CardDescription>
              Day-by-day breakdown of attendance
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-semibold">Date</th>
                    <th className="text-left py-3 px-4 font-semibold">Check-in</th>
                    <th className="text-left py-3 px-4 font-semibold">Check-out</th>
                    <th className="text-center py-3 px-4 font-semibold">Hours</th>
                    <th className="text-center py-3 px-4 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.daily_records.map((record: any, index: number) => (
                    <tr key={index} className="border-b hover:bg-muted/50 transition-colors">
                      <td className="py-2 px-3 text-sm">{record.date}</td>
                      <td className="py-2 px-3 text-sm">
                        <div className="flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 text-green-600" />
                          {record.check_in}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {record.check_out !== 'N/A' ? (
                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-blue-600" />
                            {record.check_out}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">Not checked out</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center font-semibold">{record.hours}h</td>
                      <td className="py-3 px-4 text-center">
                        <Badge
                          variant={record.status === 'on-time' ? 'default' : 'secondary'}
                          className={`capitalize text-xs ${
                            record.status === 'late' ? 'bg-yellow-100 text-yellow-800' : ''
                          }`}
                        >
                          {record.status}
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
