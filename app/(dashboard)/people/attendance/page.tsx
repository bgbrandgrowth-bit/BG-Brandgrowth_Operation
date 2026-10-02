"use client"

import { useState, useEffect, useRef, useMemo, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { StatCard } from "@/components/ui/stat-card"
import { PageHeader } from "@/components/layout/page-header"
import { Plus, Clock, Calendar, CheckCircle2, XCircle, TrendingUp, LogIn, LogOut, Edit2, AlertCircle, Users } from "lucide-react"
import { formatDate } from "@/lib/utils"
import { PageSkeleton } from "@/components/ui/skeleton-loader"
import { attendanceApi, leaveRequestsApi, holidaysApi } from "@/lib/people-api"
import { getPageCache, setPageCache, PAGE_KEYS } from "@/lib/page-cache"
import { workApi } from "@/lib/work-api"
import { LeaveRequestModal } from "@/components/people/leave-request-modal"
import { useAuth } from "@/contexts/auth-context"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { appAlert } from "@/lib/app-dialog"

interface AttendanceRow {
  id: number
  name: string
  checkIn: Date | null
  checkOut: Date | null
  status: "present" | "late" | "leave" | "absent" | "pending" | "holiday" | "overtime"
  hours: number
  avatar: string
  avatar_url: string | null
  leaveType?: string | null
}

interface LeaveRequestRow {
  id: number
  employeeId: number
  name: string
  type: string
  startDate: Date
  endDate: Date
  days: number
  status: "approved" | "pending" | "rejected"
  avatar: string
  avatar_url: string | null
  reason?: string | null
}

interface HolidayRow {
  id: number
  name: string
  date: Date
  type: string
}

type AttendancePageCache = { records: AttendanceRow[]; leaveRequests: LeaveRequestRow[]; holidays: HolidayRow[]; completedTasksToday: number }

export default function AttendancePage() {
  const { user, hasPermission } = useAuth()
  const currentUserId = user?.id
  const canApproveLeave = hasPermission('leave.approve')

  // ── Stale-while-revalidate: initialize from page cache ───────────────────
  const _initCache = getPageCache<AttendancePageCache>(PAGE_KEYS.ATTENDANCE)

  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRow[]>(_initCache?.records ?? [])
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestRow[]>(_initCache?.leaveRequests ?? [])
  const [holidays, setHolidays] = useState<HolidayRow[]>(_initCache?.holidays ?? [])
  const [loading, setLoading] = useState(!_initCache)
  const [error, setError] = useState<string | null>(null)
  const [showLeaveModal, setShowLeaveModal] = useState(false)
  const [editingLeave, setEditingLeave] = useState<LeaveRequestRow | null>(null)
  const [checkInLoading, setCheckInLoading] = useState(false)
  const [currentTime, setCurrentTime] = useState<Date | null>(null)
  const [isMounted, setIsMounted] = useState(false)
  const loadingRef = useRef(false)
  const [completedTasksToday, setCompletedTasksToday] = useState(_initCache?.completedTasksToday ?? 0)
  const requiredTasksForCheckout = 3

  // Work schedule for current user
  const [mySchedule, setMySchedule] = useState<{ work_start_time: string; work_end_time: string; late_allowance_minutes: number; shift_type: string; is_holiday: boolean; is_workday: boolean; holiday_name: string | null } | null>(null)
  const [myMonthlyStats, setMyMonthlyStats] = useState<{ month: string; present: number; late: number; holiday: number; overtime: number; leave: number; total_hours: number; avg_hours: number; days_recorded: number } | null>(null)

  const currentUserRecord = attendanceRecords.find(r => r.id === currentUserId)
  
  // Check if a date is today
  const isToday = (date: Date | null) => {
    if (!date) return false
    const today = new Date()
    const checkDate = new Date(date)
    return checkDate.getDate() === today.getDate() &&
           checkDate.getMonth() === today.getMonth() &&
           checkDate.getFullYear() === today.getFullYear()
  }
  
  const parseDate = (value: string | null) => (value ? new Date(value) : null)

  // Format hours as "Xh Ym" 
  const formatHours = (totalHours: number) => {
    const hours = Math.floor(Math.abs(totalHours))
    const minutes = Math.round((Math.abs(totalHours) - hours) * 60)
    
    if (hours === 0 && minutes === 0) return '0m'
    if (hours === 0) return `${minutes}m`
    if (minutes === 0) return `${hours}h`
    return `${hours}h ${minutes}m`
  }

  // Load completed-tasks count once on mount — NOT on every 30-second background poll
  const loadCompletedTasks = useCallback(async () => {
    try {
      const myDayRes = await workApi.getMyDay()
      if (myDayRes?.success && myDayRes.data?.stats?.today) {
        const count = myDayRes.data.stats.today.completed_tasks ?? 0
        setCompletedTasksToday(count)
        // Keep the page cache in sync so next cold-load shows the correct gate state
        const prev = getPageCache<AttendancePageCache>(PAGE_KEYS.ATTENDANCE)
        if (prev) setPageCache(PAGE_KEYS.ATTENDANCE, { ...prev, completedTasksToday: count })
      }
    } catch { /* non-critical — checkout gate still shows */ }
  }, [])

  const loadData = async (background = false) => {
    if (loadingRef.current) return
    loadingRef.current = true
    if (!background) setLoading(true)

    try {
      const [attendanceRes, leaveRes, holidaysRes] = await Promise.all([
        attendanceApi.getToday().catch(() => null),
        leaveRequestsApi.getAll().catch(() => null),
        holidaysApi.getUpcoming().catch(() => null),
      ])

      let cacheRecords: AttendanceRow[] = []
      let cacheLeave: LeaveRequestRow[] = []
      let cacheHolidays: HolidayRow[] = []

      if (attendanceRes?.success && attendanceRes.data) {
        cacheRecords = (attendanceRes.data as any[]).map((record) => ({
          id: record.id,
          name: record.name,
          checkIn: parseDate(record.check_in_at),
          checkOut: parseDate(record.check_out_at),
          status: record.status,
          hours: record.hours ?? 0,
          avatar: record.avatar,
          avatar_url: record.avatar_url ?? null,
          leaveType: record.leave_type,
        }))
        setAttendanceRecords(cacheRecords)
      }

      if (leaveRes?.success && leaveRes.data) {
        cacheLeave = (leaveRes.data as any[]).map((request) => ({
          id: request.id,
          employeeId: request.employee_id,
          name: request.name,
          type: request.type,
          startDate: new Date(request.start_date),
          endDate: new Date(request.end_date),
          days: request.days,
          status: request.status,
          avatar: request.avatar,
          avatar_url: request.avatar_url ?? null,
          reason: request.reason,
        }))
        setLeaveRequests(cacheLeave)
      }

      if (holidaysRes?.success && holidaysRes.data) {
        cacheHolidays = (holidaysRes.data as any[]).map((holiday) => ({
          id: holiday.id,
          name: holiday.name,
          date: new Date(holiday.date),
          type: holiday.type,
        }))
        setHolidays(cacheHolidays)
      }

      // Persist to page cache — preserve completedTasksToday (loaded separately on mount)
      const prevCache = getPageCache<AttendancePageCache>(PAGE_KEYS.ATTENDANCE)
      setPageCache(PAGE_KEYS.ATTENDANCE, { records: cacheRecords, leaveRequests: cacheLeave, holidays: cacheHolidays, completedTasksToday: prevCache?.completedTasksToday ?? 0 })
      setError(null)
    } catch (err: any) {
      console.error("Failed to load attendance data:", err)
      if (!background) setError(err.message || "Failed to load attendance data")
    } finally {
      if (!background) setLoading(false)
      loadingRef.current = false
    }
  }

  useEffect(() => {
    setIsMounted(true)
    setCurrentTime(new Date())
  }, [])

  useEffect(() => {
    if (!loadingRef.current) {
      // background=true if we initialized from cache (show stale data instantly)
      loadData(!!_initCache)
    }
    // Load completed tasks count only once — heavy getMyDay() should not poll every 30s
    loadCompletedTasks()
    // Load current user's schedule once
    attendanceApi.getMySchedule().then((res: any) => {
      if (res?.success && res.data) setMySchedule(res.data)
    }).catch(() => {})
    // Load current user's monthly stats
    attendanceApi.getMyMonthlyStats().then((res: any) => {
      if (res?.success && res.data) setMyMonthlyStats(res.data)
    }).catch(() => {})
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useAutoRefresh(loadData, 30_000)

  // Update current time every second
  useEffect(() => {
    if (!isMounted) return
    
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)
    return () => clearInterval(timer)
  }, [isMounted])
  
  // Compute late/early status from check-in time vs schedule
  const getCheckInStatus = () => {
    if (!currentUserRecord?.checkIn) return null

    // Holiday or overtime — derive from mySchedule or stored status directly
    if (mySchedule?.is_holiday)           return { label: 'Holiday', color: '#d97706' }
    if (mySchedule && !mySchedule.is_workday) return { label: 'Overtime', color: '#7c3aed' }
    if (currentUserRecord.status === 'holiday')  return { label: 'Holiday', color: '#d97706' }
    if (currentUserRecord.status === 'overtime') return { label: 'Overtime', color: '#7c3aed' }

    if (!mySchedule) return null
    const [sh, sm] = mySchedule.work_start_time.split(':').map(Number)
    const start = new Date(); start.setHours(sh, sm, 0, 0)
    const threshold = new Date(start.getTime() + mySchedule.late_allowance_minutes * 60_000)
    const checkIn = new Date(currentUserRecord.checkIn)
    const diffMin = Math.round((checkIn.getTime() - start.getTime()) / 60_000)
    const lateMin = Math.round((checkIn.getTime() - threshold.getTime()) / 60_000)
    if (checkIn < start) return { label: `Early ${Math.abs(diffMin)}m`, color: "#059669" }
    if (checkIn <= threshold) return { label: "On Time", color: "#059669" }
    return { label: `Late ${lateMin}m`, color: "#dc2626" }
  }

  // Calculate working hours for current user
  const calculateWorkingHours = () => {
    if (!currentUserRecord?.checkIn || !currentTime) return 0
    const checkInTime = new Date(currentUserRecord.checkIn).getTime()
    const currentOrCheckOutTime = currentUserRecord.checkOut 
      ? new Date(currentUserRecord.checkOut).getTime() 
      : currentTime.getTime()
    return (currentOrCheckOutTime - checkInTime) / (1000 * 60 * 60)
  }
  
  const handleCheckIn = async () => {
    if (!currentUserId || checkInLoading) return

    setCheckInLoading(true)
    try {
      const result = await attendanceApi.checkIn()
      if (result?.success || result?.message?.toLowerCase().includes('already checked in')) {
        await loadData()
      } else {
        const errorMsg = result?.message || "Failed to check in"
        await appAlert(errorMsg)
      }
    } catch (err: any) {
      console.error("Failed to check in:", err)
      const errorMsg = err.message || "Failed to check in. Please try again."
      if (errorMsg.toLowerCase().includes('already checked in')) {
        await loadData()
      } else {
        await appAlert(errorMsg)
      }
    } finally {
      setCheckInLoading(false)
    }
  }

  const handleCheckOut = async () => {
    if (!currentUserId) return

    if (completedTasksToday < requiredTasksForCheckout) {
      await appAlert(`Complete at least ${requiredTasksForCheckout} tasks before checking out.`)
      return
    }

    try {
      const result = await attendanceApi.checkOut()
      if (result?.success) {
        await loadData()
      }
    } catch (err) {
      console.error("Failed to check out:", err)
    }
  }

  const handleUpdateLeaveStatus = async (requestId: number, status: "approved" | "rejected") => {
    try {
      const result = await leaveRequestsApi.update(requestId, { status })
      if (result?.success) {
        await loadData()
      }
    } catch (err) {
      console.error("Failed to update leave request:", err)
    }
  }

  const handleEditLeave = (request: LeaveRequestRow) => {
    setEditingLeave(request)
    setShowLeaveModal(true)
  }

  const handleCloseLeaveModal = () => {
    setShowLeaveModal(false)
    setEditingLeave(null)
  }
  
  const canEditLeaveRequest = (request: LeaveRequestRow) => {
    // Managers/admins can edit any request
    if (canApproveLeave) return true
    // Users can only edit their own pending requests
    return request.employeeId === currentUserId && request.status === 'pending'
  }
  
  const { presentCount, absentCount, leaveCount, overtimeCount, holidayCount, avgHours } = useMemo(() => ({
    presentCount:  attendanceRecords.filter(a => a.status === 'present').length,
    absentCount:   attendanceRecords.filter(a => a.status === 'absent').length,
    leaveCount:    attendanceRecords.filter(a => a.status === 'leave').length,
    overtimeCount: attendanceRecords.filter(a => a.status === 'overtime').length,
    holidayCount:  attendanceRecords.filter(a => a.status === 'holiday').length,
    avgHours:     attendanceRecords.length
      ? attendanceRecords.reduce((sum, a) => sum + Math.abs(a.hours), 0) / attendanceRecords.length
      : 0,
  }), [attendanceRecords])

  if (loading) {
    return (
      <div className="flex min-h-screen bg-background">
        <main className="main-content">
          <PageHeader
            title="Attendance & Leave"
            description="Track team attendance and manage leave requests"
          />
          <div className="p-6">
            <PageSkeleton />
          </div>
        </main>
      </div>
    )
  }

  return (
    <>
      <div className="flex min-h-screen bg-background">
      <main className="main-content">
        <PageHeader
          title="Attendance & Leave"
          description="Track team attendance and manage leave requests"
          actions={(
            <>
              <Button variant="outline">
                <Calendar className="mr-2 h-4 w-4" />
                View Calendar
              </Button>
              <Button onClick={() => setShowLeaveModal(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Request Leave
              </Button>
            </>
          )}
        />

        <div className="p-6 space-y-6">
          {error && (
            <Card className="border-destructive/40 bg-destructive/5">
              <CardContent className="pt-6 text-sm text-destructive">
                {error}
              </CardContent>
            </Card>
          )}
          {/* Holiday banner */}
          {mySchedule?.is_holiday && (
            <Card className="border-amber-400 bg-amber-50 dark:bg-amber-950">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">🎉</span>
                  <div>
                    <p className="font-semibold text-amber-900 dark:text-amber-100">Today is a Holiday</p>
                    <p className="text-sm text-amber-700 dark:text-amber-300">{mySchedule.holiday_name ?? "Public Holiday"} — Enjoy your day off!</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* My Attendance Card */}
          <Card className="border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-background">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-xl">My Attendance</CardTitle>
                  <CardDescription>Track your work hours today</CardDescription>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground mb-1">{formatDate(new Date())}</p>
                  <p className="text-2xl font-bold tabular-nums">
                    {currentTime ? currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '--:--:--'}
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between gap-6">
                <div className="flex-1 grid grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Check In</p>
                    <p className="text-lg font-semibold">
                      {currentUserRecord?.checkIn 
                        ? new Date(currentUserRecord.checkIn).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
                        : '--:--'
                      }
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Check Out</p>
                    <p className="text-lg font-semibold">
                      {currentUserRecord?.checkOut 
                        ? new Date(currentUserRecord.checkOut).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
                        : '--:--'
                      }
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Working Hours</p>
                    <p className="text-lg font-semibold">
                      {formatHours(calculateWorkingHours())}
                    </p>
                  </div>
                </div>
              </div>
              {/* Schedule info row */}
              {mySchedule && (
                <div className="mt-4 pt-3 border-t flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                  <span><strong>Shift:</strong> {mySchedule.work_start_time.slice(0, 5)} – {mySchedule.work_end_time.slice(0, 5)}</span>
                  <span className="text-muted-foreground/40">·</span>
                  <span><strong>Grace:</strong> {mySchedule.late_allowance_minutes} min</span>
                  {mySchedule.shift_type && (
                    <>
                      <span className="text-muted-foreground/40">·</span>
                      <span className="capitalize">{mySchedule.shift_type}</span>
                    </>
                  )}
                </div>
              )}
              {/* Monthly summary */}
              {myMonthlyStats && (
                <div className="mt-3 pt-3 border-t">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">{myMonthlyStats.month} — My Summary</p>
                  <div className="grid grid-cols-4 gap-2">
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-2 text-center">
                      <p className="text-lg font-bold text-emerald-700">{myMonthlyStats.present}</p>
                      <p className="text-[10px] text-emerald-600">Present</p>
                    </div>
                    <div className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-2 text-center">
                      <p className="text-lg font-bold text-amber-700">{myMonthlyStats.late}</p>
                      <p className="text-[10px] text-amber-600">Late</p>
                    </div>
                    <div className="rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-2 text-center">
                      <p className="text-lg font-bold text-blue-700">{myMonthlyStats.leave}</p>
                      <p className="text-[10px] text-blue-600">On Leave</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2 text-center">
                      <p className="text-lg font-bold text-slate-700">{formatHours(myMonthlyStats.total_hours)}</p>
                      <p className="text-[10px] text-slate-500">Total Hrs</p>
                    </div>
                  </div>
                  {(myMonthlyStats.overtime > 0 || myMonthlyStats.holiday > 0) && (
                    <div className="mt-1.5 flex items-center gap-2">
                      {myMonthlyStats.overtime > 0 && (
                        <div className="flex-1 rounded-lg bg-purple-50 border border-purple-200 px-2.5 py-1.5 text-center">
                          <p className="text-sm font-bold text-purple-700">{myMonthlyStats.overtime}</p>
                          <p className="text-[10px] text-purple-500">Overtime Days</p>
                        </div>
                      )}
                      {myMonthlyStats.holiday > 0 && (
                        <div className="flex-1 rounded-lg bg-orange-50 border border-orange-200 px-2.5 py-1.5 text-center">
                          <p className="text-sm font-bold text-orange-700">{myMonthlyStats.holiday}</p>
                          <p className="text-[10px] text-orange-500">Holiday Check-ins</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
          <div className="grid gap-4 md:grid-cols-4 lg:grid-cols-6">
            <StatCard
              title="Present"
              value={presentCount}
              subtitle={`On time today`}
            />
            <StatCard
              title="Late"
              value={attendanceRecords.filter(a => a.status === 'late').length}
              subtitle="Arrived late"
            />
            <StatCard
              title="On Leave"
              value={leaveCount}
              subtitle="Approved absences"
            />
            <StatCard
              title="Absent"
              value={absentCount}
              subtitle="Without notification"
            />
            <StatCard
              title="Overtime"
              value={overtimeCount}
              subtitle="Non-working day"
            />
            <StatCard
              title="Avg Hours"
              value={formatHours(avgHours)}
              subtitle={
                <span className="inline-flex items-center gap-1">
                  <TrendingUp className="h-3 w-3 text-green-500" />
                  Productive day
                </span>
              }
            />
          </div>

          {/* Today's Attendance */}
          <div className="space-y-4">
            {/* Header with Stats */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-md">
                  <Users className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold flex items-center gap-2">
                    Today's Attendance
                    <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-xs">
                      <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></div>
                      Live
                    </div>
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(new Date())} • {attendanceRecords.length} Employees
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200" title="Present">
                  <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                  <span className="text-sm font-medium text-emerald-700">{presentCount}</span>
                </div>
                {attendanceRecords.filter(r => r.status === 'late').length > 0 && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200" title="Late">
                    <div className="w-2 h-2 rounded-full bg-amber-500"></div>
                    <span className="text-sm font-medium text-amber-700">{attendanceRecords.filter(r => r.status === 'late').length}</span>
                  </div>
                )}
                {overtimeCount > 0 && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-50 border border-purple-200" title="Overtime">
                    <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                    <span className="text-sm font-medium text-purple-700">{overtimeCount}</span>
                  </div>
                )}
                {holidayCount > 0 && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-50 border border-orange-200" title="Holiday check-in">
                    <div className="w-2 h-2 rounded-full bg-orange-400"></div>
                    <span className="text-sm font-medium text-orange-700">{holidayCount}</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-50 border border-gray-200" title="Not checked in">
                  <div className="w-2 h-2 rounded-full bg-gray-400"></div>
                  <span className="text-sm font-medium text-gray-600">
                    {attendanceRecords.filter(r => !r.checkIn && r.status !== 'leave').length}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-200" title="On Leave">
                  <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                  <span className="text-sm font-medium text-blue-700">{leaveCount}</span>
                </div>
              </div>
            </div>

            {/* Compact Circle Cards Grid */}
            <div className="grid gap-3 grid-cols-2 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
              {/* Checked In Employees */}
              {attendanceRecords
                .filter(record => record.checkIn && record.status !== 'leave')
                .map((record) => {
                  const isCurrentUser = record.id === currentUserId
                  
                  return (
                    <Card 
                      key={record.id}
                      className={`group relative overflow-hidden hover:shadow-lg transition-all ${
                        isCurrentUser ? 'ring-2 ring-primary shadow-md' : ''
                      }`}
                    >
                      <CardContent className="p-3">
                        <div className="flex flex-col items-center text-center space-y-2">
                          {/* Avatar Circle */}
                          <div className="relative">
                            <div className={`h-14 w-14 rounded-full bg-gradient-to-br ${
                              record.status === 'present'  ? 'from-emerald-400 to-emerald-600' :
                              record.status === 'late'     ? 'from-amber-400 to-amber-600'   :
                              record.status === 'overtime' ? 'from-purple-400 to-purple-600'  :
                              record.status === 'holiday'  ? 'from-orange-400 to-orange-500'  :
                              'from-emerald-400 to-emerald-600'
                            } flex items-center justify-center text-white font-bold text-lg shadow-lg group-hover:scale-110 transition-transform`}>
                              {record.avatar_url ? (
                                <img src={record.avatar_url} alt={record.name} className="h-14 w-14 rounded-full object-cover" />
                              ) : record.avatar}
                            </div>
                            {/* Status Indicator */}
                            <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-white rounded-full flex items-center justify-center shadow-md">
                              {record.status === 'late'     ? <span className="text-[9px]">⚠️</span> :
                               record.status === 'overtime' ? <span className="text-[9px]">💼</span> :
                               record.status === 'holiday'  ? <span className="text-[9px]">🎉</span> :
                               <div className="w-3 h-3 rounded-full bg-emerald-500"></div>}
                            </div>
                          </div>

                          {/* Name */}
                          <div className="w-full">
                            <p className="text-sm font-medium truncate">{record.name}</p>
                            {isCurrentUser && (
                              <Badge className="text-xs mt-1 h-4 bg-primary">You</Badge>
                            )}
                          </div>

                          {/* Time Info */}
                          <div className="w-full space-y-1">
                            <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                              <LogIn className="h-3 w-3" />
                              <span>
                                {record.checkIn
                                  ? record.checkIn.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
                                  : '--:--'}
                              </span>
                            </div>
                            {record.checkOut && (
                              <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                                <LogOut className="h-3 w-3" />
                                <span>
                                  {record.checkOut
                                    ? record.checkOut.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
                                    : '--:--'}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Hours Badge */}
                          <div className="w-full">
                            <div className={`px-2 py-1 rounded-full border ${
                              record.status === 'late'     ? 'bg-amber-50 border-amber-200'   :
                              record.status === 'overtime' ? 'bg-purple-50 border-purple-200' :
                              record.status === 'holiday'  ? 'bg-orange-50 border-orange-200' :
                              'bg-emerald-50 border-emerald-200'
                            }`}>
                              <p className={`text-xs font-bold ${
                                record.status === 'late'     ? 'text-amber-600'   :
                                record.status === 'overtime' ? 'text-purple-600'  :
                                record.status === 'holiday'  ? 'text-orange-600'  :
                                'text-emerald-600'
                              }`}>
                                {record.status === 'overtime' ? '💼 Overtime' :
                                 record.status === 'holiday'  ? '🎉 Holiday'  :
                                 record.status === 'late'
                                   ? `⚠️ ${formatHours(record.hours)}`
                                   : formatHours(record.hours)}
                              </p>
                            </div>
                          </div>

                          {/* Action Button */}
                          {isCurrentUser && !record.checkOut && (
                            <Button 
                              size="sm" 
                              variant="outline"
                              className="w-full h-7 text-xs border-emerald-500 text-emerald-700 hover:bg-emerald-50"
                              onClick={handleCheckOut}
                            >
                              <LogOut className="h-3 w-3 mr-1" />
                              Out
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}

              {/* Pending Check-In Employees */}
              {attendanceRecords
                .filter(record => !record.checkIn && record.status !== 'leave')
                .map((record) => {
                  const isCurrentUser = record.id === currentUserId
                  
                  return (
                    <Card 
                      key={record.id}
                      className={`group relative overflow-hidden hover:shadow-lg transition-all ${
                        isCurrentUser ? 'ring-2 ring-amber-500 shadow-md animate-pulse' : ''
                      }`}
                    >
                      <CardContent className="p-3">
                        <div className="flex flex-col items-center text-center space-y-2">
                          {/* Avatar Circle */}
                          <div className="relative">
                            <div className="h-14 w-14 rounded-full bg-gradient-to-br from-gray-300 to-gray-400 flex items-center justify-center text-white font-bold text-lg shadow-lg opacity-50 group-hover:opacity-70 transition-opacity">
                              {record.avatar_url ? (
                                <img src={record.avatar_url} alt={record.name} className="h-14 w-14 rounded-full object-cover" />
                              ) : record.avatar}
                            </div>
                            {/* Status Indicator */}
                            <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-white rounded-full flex items-center justify-center shadow-md">
                              <Clock className="w-3 h-3 text-amber-500" />
                            </div>
                            {/* Urgent Badge for Current User */}
                            {isCurrentUser && (
                              <div className="absolute -top-1 -right-1">
                                <div className="w-4 h-4 rounded-full bg-amber-500 flex items-center justify-center">
                                  <AlertCircle className="w-3 h-3 text-white" />
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Name */}
                          <div className="w-full">
                            <p className="text-sm font-medium truncate">{record.name}</p>
                            {isCurrentUser && (
                              <Badge className="text-xs mt-1 h-4 bg-amber-500">You</Badge>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}

              {/* On Leave Employees */}
              {attendanceRecords
                .filter(record => record.status === 'leave')
                .map((record) => (
                  <Card 
                    key={record.id}
                    className="group relative overflow-hidden hover:shadow-lg transition-all"
                  >
                    <CardContent className="p-3">
                      <div className="flex flex-col items-center text-center space-y-2">
                        {/* Avatar Circle */}
                        <div className="relative">
                          <div className="h-14 w-14 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-bold text-lg shadow-lg group-hover:scale-110 transition-transform">
                            {record.avatar_url ? (
                              <img src={record.avatar_url} alt={record.name} className="h-14 w-14 rounded-full object-cover" />
                            ) : record.avatar}
                          </div>
                          {/* Status Indicator */}
                          <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-white rounded-full flex items-center justify-center shadow-md">
                            <Calendar className="w-3 h-3 text-blue-500" />
                          </div>
                        </div>

                        {/* Name */}
                        <div className="w-full">
                          <p className="text-sm font-medium truncate">{record.name}</p>
                        </div>

                        {/* Leave Type */}
                        <div className="w-full">
                          <Badge variant="outline" className="text-xs border-blue-200 bg-blue-50 text-blue-700">
                            On Leave
                          </Badge>
                        </div>

                        {/* Leave Type Detail */}
                        {record.leaveType && (
                          <p className="text-xs text-muted-foreground truncate w-full">{record.leaveType}</p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
            </div>

            {/* Empty State */}
            {attendanceRecords.length === 0 && (
              <Card className="border-2 border-dashed">
                <CardContent className="py-12 text-center">
                  <div className="flex justify-center mb-4">
                    <div className="h-16 w-16 rounded-full bg-slate-100 flex items-center justify-center">
                      <Users className="h-8 w-8 text-slate-400" />
                    </div>
                  </div>
                  <p className="text-sm font-medium text-slate-600">No attendance records</p>
                  <p className="text-xs text-muted-foreground mt-1">Records will appear once employees check in</p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Leave Requests & Holidays */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Leave Requests</CardTitle>
                    <CardDescription>Pending and approved leave requests</CardDescription>
                  </div>
                  <Badge variant="warning">{leaveRequests.filter(l => l.status === 'pending').length} Pending</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {leaveRequests.map((request) => (
                    <div key={request.id} className="flex items-start justify-between p-3 border rounded-lg">
                      <div className="flex items-start gap-3 flex-1">
                        <div className="h-10 w-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium overflow-hidden">
                          {request.avatar_url ? (
                            <img src={request.avatar_url} alt={request.name} className="h-10 w-10 rounded-full object-cover" />
                          ) : request.avatar}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-medium">{request.name}</p>
                          <p className="text-xs text-muted-foreground mb-1">{request.type}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDate(request.startDate)} - {formatDate(request.endDate)}
                            <span className="ml-1">({request.days} {request.days === 1 ? 'day' : 'days'})</span>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={request.status === 'approved' ? 'success' : request.status === 'rejected' ? 'destructive' : 'warning'}>
                          {request.status}
                        </Badge>
                        {canEditLeaveRequest(request) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8"
                            onClick={() => handleEditLeave(request)}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                        )}
                        {request.status === 'pending' && canApproveLeave && (
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8"
                              onClick={() => handleUpdateLeaveStatus(request.id, 'approved')}
                            >
                              <CheckCircle2 className="h-4 w-4 text-green-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8"
                              onClick={() => handleUpdateLeaveStatus(request.id, 'rejected')}
                            >
                              <XCircle className="h-4 w-4 text-red-600" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Upcoming Holidays</CardTitle>
                <CardDescription>Company and public holidays</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {holidays.map((holiday) => (
                    <div key={holiday.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Calendar className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">{holiday.name}</p>
                          <p className="text-xs text-muted-foreground">{holiday.type}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium">{formatDate(holiday.date)}</p>
                        <p className="text-xs text-muted-foreground">
                          {Math.ceil((holiday.date.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))} days away
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <LeaveRequestModal
          open={showLeaveModal}
          onClose={handleCloseLeaveModal}
          onSuccess={loadData}
          request={editingLeave ? {
            id: editingLeave.id,
            type: editingLeave.type,
            startDate: editingLeave.startDate,
            endDate: editingLeave.endDate,
            reason: editingLeave.reason || '',
          } : undefined}
        />
      </main>
    </div>
    </>
  )
}
