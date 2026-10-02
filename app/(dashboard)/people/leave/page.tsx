"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layout/page-header"
import { Plus, Calendar, CheckCircle2, XCircle, Clock, FileText, Edit2, Trash2 } from "lucide-react"
import { formatDate } from "@/lib/utils"
import { LeaveRequestModal } from "@/components/people/leave-request-modal"
import { leaveRequestsApi } from "@/lib/people-api"
import { getPageCache, setPageCache, PAGE_KEYS } from "@/lib/page-cache"
import { useAuth } from "@/contexts/auth-context"
import { PageSkeleton } from "@/components/ui/skeleton-loader"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { appConfirm } from "@/lib/app-dialog"

interface LeaveRequest {
  id: number
  employeeId: number
  employeeName: string
  type: string
  startDate: Date
  endDate: Date
  days: number
  status: "approved" | "pending" | "rejected"
  reason?: string | null
  avatar: string
  appliedDate: Date
}

export default function LeavePage() {
  const { user, hasPermission } = useAuth()
  const currentUserId = user?.id
  const canApproveLeave = hasPermission('leave.approve')
  
  const _initCache = getPageCache<{ requests: LeaveRequest[] }>(PAGE_KEYS.LEAVE)

  const [showLeaveModal, setShowLeaveModal] = useState(false)
  const [editingLeave, setEditingLeave] = useState<LeaveRequest | null>(null)
  const [selectedTab, setSelectedTab] = useState<'my-leaves' | 'team-leaves' | 'approvals'>('my-leaves')
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(_initCache?.requests ?? [])
  const [loading, setLoading] = useState(!_initCache)
  const loadingRef = useRef(false)
  
  // Get today's date at midnight for proper date comparisons
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  
  // Filter leaves
  const myLeaves = leaveRequests.filter(r => r.employeeId === currentUserId)
  const pendingApprovals = leaveRequests.filter(r => r.status === 'pending' && r.employeeId !== currentUserId)
  
  // Team calendar shows all upcoming approved leaves for managers, or just others' for regular users
  const upcomingTeamLeave = leaveRequests.filter(r => {
    const leaveDate = new Date(r.startDate)
    leaveDate.setHours(0, 0, 0, 0)
    if (canApproveLeave) {
      // Managers/admins see all upcoming approved leaves
      return r.status === 'approved' && leaveDate >= today
    } else {
      // Regular users see only team members' leaves (not their own)
      return r.status === 'approved' && leaveDate >= today && r.employeeId !== currentUserId
    }
  }).sort((a, b) => a.startDate.getTime() - b.startDate.getTime()).slice(0, 15)

  const loadData = async (background = false) => {
    if (loadingRef.current) return
    loadingRef.current = true
    if (!background) setLoading(true)

    try {
      const result = await leaveRequestsApi.getAll()
      if (result?.success && result.data) {
        const mapped = (result.data as any[]).map((request) => ({
          id: request.id,
          employeeId: request.employee_id,
          employeeName: request.name,
          type: request.type,
          startDate: new Date(request.start_date),
          endDate: new Date(request.end_date),
          days: request.days,
          status: request.status,
          avatar: request.avatar,
          reason: request.reason,
          appliedDate: new Date(request.created_at),
        }))
        setLeaveRequests(mapped)
        setPageCache(PAGE_KEYS.LEAVE, { requests: mapped })
      }
    } catch (err) {
      console.error("Failed to load leave requests:", err)
    } finally {
      if (!background) setLoading(false)
      loadingRef.current = false
    }
  }

  useEffect(() => {
    if (!loadingRef.current) {
      loadData(!!_initCache)
    }
  }, [])

  useAutoRefresh(loadData, 30_000)

  const handleEditLeave = (request: LeaveRequest) => {
    setEditingLeave(request)
    setShowLeaveModal(true)
  }

  const handleCloseLeaveModal = () => {
    setShowLeaveModal(false)
    setEditingLeave(null)
  }

  const handleDeleteLeave = async (id: number) => {
    if (!(await appConfirm("Are you sure you want to cancel this leave request?"))) return
    
    try {
      const result = await leaveRequestsApi.update(id, { status: 'rejected' })
      if (result?.success) {
        await loadData()
      }
    } catch (err) {
      console.error("Failed to cancel leave request:", err)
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

  const canEditRequest = (request: LeaveRequest) => {
    if (canApproveLeave) return true
    return request.employeeId === currentUserId && request.status === 'pending'
  }

  if (loading) {
    return (
      <div className="flex min-h-screen bg-background">
        <main className="main-content">
          <PageHeader
            title="Leave Management"
            description="Request and manage your leave applications"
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
            title="Leave Management"
            description="Request and manage your leave applications"
            actions={(
              <Button onClick={() => setShowLeaveModal(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Request Leave
              </Button>
            )}
          />

          <div className="p-6 space-y-6">
            {/* Stats Cards */}
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">My Pending</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">
                    {myLeaves.filter(l => l.status === 'pending').length}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Awaiting approval</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">This Month</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">
                    {myLeaves.filter(l => {
                      const month = new Date().getMonth()
                      const year = new Date().getFullYear()
                      return l.startDate.getMonth() === month && l.startDate.getFullYear() === year
                    }).reduce((sum, l) => sum + l.days, 0)}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Days taken</p>
                </CardContent>
              </Card>
              {canApproveLeave && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium">Pending Approvals</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-orange-600">
                      {pendingApprovals.length}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">Requires action</p>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b">
              <button
                onClick={() => setSelectedTab('my-leaves')}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                  selectedTab === 'my-leaves'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                My Leave Requests ({myLeaves.length})
              </button>
              <button
                onClick={() => setSelectedTab('team-leaves')}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                  selectedTab === 'team-leaves'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                Team Calendar ({upcomingTeamLeave.length})
              </button>
              {canApproveLeave && (
                <button
                  onClick={() => setSelectedTab('approvals')}
                  className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                    selectedTab === 'approvals'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Pending Approvals ({pendingApprovals.length})
                </button>
              )}
            </div>

          {/* My Leave Requests */}
          {selectedTab === 'my-leaves' && (
            <Card>
              <CardHeader>
                <CardTitle>My Leave History</CardTitle>
                <CardDescription>View and manage your leave applications</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {myLeaves.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p>No leave requests found</p>
                      <Button 
                        className="mt-4" 
                        variant="outline"
                        onClick={() => setShowLeaveModal(true)}
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        Request Your First Leave
                      </Button>
                    </div>
                  ) : (
                    myLeaves.map((request) => (
                      <div key={request.id} className="flex items-start justify-between p-4 border rounded-lg hover:bg-muted/50">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <Badge variant={
                              request.status === 'approved' ? 'success' :
                              request.status === 'rejected' ? 'destructive' :
                              'warning'
                            }>
                              {request.status === 'approved' && <CheckCircle2 className="h-3 w-3 mr-1" />}
                              {request.status === 'rejected' && <XCircle className="h-3 w-3 mr-1" />}
                              {request.status === 'pending' && <Clock className="h-3 w-3 mr-1" />}
                              {request.status}
                            </Badge>
                            <span className="text-sm font-medium">{request.type}</span>
                            <span className="text-xs text-muted-foreground">• {request.days} {request.days === 1 ? 'day' : 'days'}</span>
                          </div>
                          <p className="text-sm text-muted-foreground mb-1">
                            {formatDate(request.startDate)} - {formatDate(request.endDate)}
                          </p>
                          {request.reason && (
                            <p className="text-sm text-muted-foreground italic">"{request.reason}"</p>
                          )}
                          <p className="text-xs text-muted-foreground mt-2">
                            Applied on {formatDate(request.appliedDate)}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {request.status === 'pending' && (
                            <>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                onClick={() => handleEditLeave(request)}
                              >
                                <Edit2 className="h-4 w-4 mr-1" />
                                Edit
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="text-red-600 hover:text-red-700"
                                onClick={() => handleDeleteLeave(request.id)}
                              >
                                <Trash2 className="h-4 w-4 mr-1" />
                                Cancel
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Team Calendar */}
          {selectedTab === 'team-leaves' && (
            <Card>
              <CardHeader>
                <CardTitle>Upcoming Team Leave</CardTitle>
                <CardDescription>
                  {canApproveLeave 
                    ? `All approved upcoming leaves (${upcomingTeamLeave.length} total)`
                    : "Team members who will be on leave"
                  }
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {upcomingTeamLeave.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p>No upcoming team leave</p>
                      <p className="text-xs mt-2">There are no approved leave requests scheduled for the future</p>
                    </div>
                  ) : (
                    upcomingTeamLeave.map((leave) => (
                      <div 
                        key={leave.id} 
                        className={`flex items-center justify-between p-3 border rounded-lg ${
                          leave.employeeId === currentUserId ? 'bg-primary/5 border-primary/20' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                            {leave.avatar}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium">{leave.employeeName}</p>
                              {leave.employeeId === currentUserId && (
                                <Badge variant="outline" className="text-xs">You</Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="info" className="text-xs">{leave.type}</Badge>
                              <span className="text-xs text-muted-foreground">
                                {formatDate(leave.startDate)} - {formatDate(leave.endDate)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium">{leave.days} {leave.days === 1 ? 'day' : 'days'}</p>
                          <p className="text-xs text-muted-foreground">
                            {Math.max(0, Math.ceil((leave.startDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)))} days away
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Pending Approvals */}
          {selectedTab === 'approvals' && canApproveLeave && (
            <Card>
              <CardHeader>
                <CardTitle>Pending Approvals</CardTitle>
                <CardDescription>Review and approve team leave requests ({pendingApprovals.length} pending)</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {pendingApprovals.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <CheckCircle2 className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p>No pending approvals</p>
                      <p className="text-xs mt-2">All leave requests have been reviewed</p>
                    </div>
                  ) : (
                    pendingApprovals.map((request) => (
                      <div key={request.id} className="flex items-start justify-between p-4 border rounded-lg">
                        <div className="flex items-start gap-3 flex-1">
                          <div className="h-10 w-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                            {request.avatar}
                          </div>
                          <div className="flex-1">
                            <p className="text-sm font-medium">{request.employeeName}</p>
                            <div className="flex items-center gap-2 mt-1 mb-2">
                              <Badge variant="warning">{request.type}</Badge>
                              <span className="text-xs text-muted-foreground">• {request.days} {request.days === 1 ? 'day' : 'days'}</span>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {formatDate(request.startDate)} - {formatDate(request.endDate)}
                            </p>
                            {request.reason && (
                              <p className="text-sm text-muted-foreground italic mt-1">"{request.reason}"</p>
                            )}
                            <p className="text-xs text-muted-foreground mt-2">
                              Applied on {formatDate(request.appliedDate)}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="text-red-600 hover:text-red-700"
                            onClick={() => handleUpdateLeaveStatus(request.id, 'rejected')}
                          >
                            <XCircle className="h-4 w-4 mr-1" />
                            Reject
                          </Button>
                          <Button 
                            size="sm"
                            onClick={() => handleUpdateLeaveStatus(request.id, 'approved')}
                          >
                            <CheckCircle2 className="h-4 w-4 mr-1" />
                            Approve
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          )}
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
