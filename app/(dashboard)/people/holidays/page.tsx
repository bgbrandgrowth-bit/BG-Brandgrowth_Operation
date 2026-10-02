"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { StatCard } from "@/components/ui/stat-card"
import { PageHeader } from "@/components/layout/page-header"
import { Plus, Calendar, Trash2, Edit, Download, Upload, X } from "lucide-react"
import { formatDate } from "@/lib/utils"
import { holidaysApi } from "@/lib/people-api"
import { getPageCache, setPageCache, PAGE_KEYS } from "@/lib/page-cache"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"
import { appAlert, appConfirm } from "@/lib/app-dialog"

interface Holiday {
  id: number
  name: string
  date: string
  type: 'Public Holiday' | 'Company Holiday' | 'Optional Holiday'
  description?: string
  is_recurring?: boolean
}

export default function HolidaysPage() {
  const [selectedYear, setSelectedYear] = useState(2026)

  // Stale-while-revalidate: key is per-year
  const _cacheKey = `${PAGE_KEYS.HOLIDAYS}_${selectedYear}`
  const _initCache = getPageCache<{ holidays: Holiday[] }>(_cacheKey)

  const [holidays, setHolidays] = useState<Holiday[]>(_initCache?.holidays ?? [])
  const [loading, setLoading] = useState(!_initCache)
  const [error, setError] = useState<string | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null)
  const loadingRef = useRef(false)
  
  // Form state
  const [formData, setFormData] = useState({
    name: '',
    date: '',
    type: 'Public Holiday' as Holiday['type'],
    description: '',
    is_recurring: false
  })

  useEffect(() => {
    loadData(getPageCache<{ holidays: Holiday[] }>(`${PAGE_KEYS.HOLIDAYS}_${selectedYear}`) !== null)
  }, [selectedYear])

  const loadData = async (background = false) => {
    if (loadingRef.current) return
    loadingRef.current = true
    if (!background) {
      setLoading(true)
      setError(null)
    }
    try {
      const response = await holidaysApi.getAll(selectedYear)
      if (response.success) {
        setHolidays(response.data)
        setPageCache(`${PAGE_KEYS.HOLIDAYS}_${selectedYear}`, { holidays: response.data })
      }
    } catch (err) {
      if (!background) setError('Failed to load holidays')
      console.error(err)
    } finally {
      if (!background) setLoading(false)
      loadingRef.current = false
    }
  }

  useAutoRefresh(loadData, 30_000)

  const handleAddHoliday = async () => {
    try {
      const response = await holidaysApi.create({
        name: formData.name,
        date: formData.date,
        type: formData.type,
        description: formData.description || undefined,
        is_recurring: formData.is_recurring
      })
      
      if (response.success) {
        await loadData()
        resetForm()
        setShowAddForm(false)
      }
    } catch (err) {
      console.error('Failed to create holiday:', err)
      await appAlert('Failed to create holiday')
    }
  }

  const handleUpdateHoliday = async () => {
    if (!editingHoliday) return
    
    try {
      const response = await holidaysApi.update(editingHoliday.id, {
        name: formData.name,
        date: formData.date,
        type: formData.type,
        description: formData.description || undefined,
        is_recurring: formData.is_recurring
      })
      
      if (response.success) {
        await loadData()
        resetForm()
        setEditingHoliday(null)
      }
    } catch (err) {
      console.error('Failed to update holiday:', err)
      await appAlert('Failed to update holiday')
    }
  }

  const handleDeleteHoliday = async (id: number) => {
    if (!(await appConfirm('Are you sure you want to delete this holiday?'))) return
    
    try {
      const response = await holidaysApi.delete(id)
      if (response.success) {
        await loadData()
      }
    } catch (err) {
      console.error('Failed to delete holiday:', err)
      await appAlert('Failed to delete holiday')
    }
  }

  const startEdit = (holiday: Holiday) => {
    setEditingHoliday(holiday)
    setFormData({
      name: holiday.name,
      date: holiday.date,
      type: holiday.type,
      description: holiday.description || '',
      is_recurring: holiday.is_recurring || false
    })
    setShowAddForm(true)
  }

  const resetForm = () => {
    setFormData({
      name: '',
      date: '',
      type: 'Public Holiday',
      description: '',
      is_recurring: false
    })
    setEditingHoliday(null)
  }

  const cancelForm = () => {
    resetForm()
    setShowAddForm(false)
  }

  // Filter holidays by type
  const publicHolidays = holidays.filter(h => h.type === 'Public Holiday')
  const companyHolidays = holidays.filter(h => h.type === 'Company Holiday')
  const optionalHolidays = holidays.filter(h => h.type === 'Optional Holiday')
  
  // Get upcoming holidays
  const today = new Date()
  const todayStr = today.toISOString().split('T')[0]
  const upcomingHolidays = holidays.filter(h => h.date >= todayStr).slice(0, 5)

  if (loading) {
    return (
      <div className="flex min-h-screen bg-background">
        <main className="main-content">
          <div className="p-6">
            <div className="text-center py-12">
              <p className="text-muted-foreground">Loading holidays...</p>
            </div>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-background">
      <main className="main-content">
        <PageHeader
          title="Holidays Management"
          description="Manage company and public holidays"
          actions={(
            <>
              <select 
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="h-10 px-3 rounded-md border bg-background"
              >
                <option value={2025}>2025</option>
                <option value={2026}>2026</option>
                <option value={2027}>2027</option>
              </select>
              <Button variant="outline">
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
              <Button variant="outline">
                <Upload className="mr-2 h-4 w-4" />
                Import
              </Button>
              <Button onClick={() => setShowAddForm(!showAddForm)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Holiday
              </Button>
            </>
          )}
        />

        <div className="p-6 space-y-6">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
              {error}
            </div>
          )}

          {/* Add/Edit Holiday Form */}
          {showAddForm && (
            <Card className="border-2 border-primary">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>{editingHoliday ? 'Edit Holiday' : 'Add New Holiday'}</CardTitle>
                    <CardDescription>
                      {editingHoliday ? 'Update holiday information' : 'Fill in the details for the new holiday'}
                    </CardDescription>
                  </div>
                  <Button variant="ghost" size="sm" onClick={cancelForm}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Holiday Name *</label>
                    <input 
                      type="text" 
                      className="w-full h-10 px-3 rounded-md border bg-background"
                      placeholder="e.g., Independence Day"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Date *</label>
                    <input 
                      type="date" 
                      className="w-full h-10 px-3 rounded-md border bg-background"
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Holiday Type *</label>
                    <select 
                      className="w-full h-10 px-3 rounded-md border bg-background"
                      value={formData.type}
                      onChange={(e) => setFormData({ ...formData, type: e.target.value as Holiday['type'] })}
                    >
                      <option value="Public Holiday">Public Holiday</option>
                      <option value="Company Holiday">Company Holiday</option>
                      <option value="Optional Holiday">Optional Holiday</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Recurring</label>
                    <div className="flex items-center h-10">
                      <input
                        type="checkbox"
                        id="recurring"
                        className="h-4 w-4 rounded border-gray-300"
                        checked={formData.is_recurring}
                        onChange={(e) => setFormData({ ...formData, is_recurring: e.target.checked })}
                      />
                      <label htmlFor="recurring" className="ml-2 text-sm text-muted-foreground">
                        This holiday repeats annually
                      </label>
                    </div>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-sm font-medium">Description (Optional)</label>
                    <textarea 
                      className="w-full px-3 py-2 rounded-md border bg-background min-h-[80px]" 
                      placeholder="Add any additional details about this holiday..."
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-3 mt-6">
                  <Button variant="outline" onClick={cancelForm}>
                    Cancel
                  </Button>
                  <Button 
                    onClick={editingHoliday ? handleUpdateHoliday : handleAddHoliday}
                    disabled={!formData.name || !formData.date}
                  >
                    {editingHoliday ? 'Update Holiday' : 'Add Holiday'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Summary Stats */}
          <div className="grid gap-4 md:grid-cols-4">
            <StatCard
              title="Total Holidays"
              value={holidays.length}
              subtitle={`In ${selectedYear}`}
              valueClassName="text-3xl font-bold"
            />
            <StatCard
              title="Public Holidays"
              value={publicHolidays.length}
              subtitle="Government declared"
              valueClassName="text-3xl font-bold"
            />
            <StatCard
              title="Company Holidays"
              value={companyHolidays.length}
              subtitle="Internal observance"
              valueClassName="text-3xl font-bold"
            />
            <StatCard
              title="Upcoming"
              value={upcomingHolidays.length}
              subtitle="In next 6 months"
              valueClassName="text-3xl font-bold"
            />
          </div>

          {/* Upcoming Holidays */}
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Holidays</CardTitle>
              <CardDescription>Next holidays in {selectedYear}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {upcomingHolidays.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p>No upcoming holidays</p>
                  </div>
                ) : (
                  upcomingHolidays.map((holiday) => {
                    const holidayDate = new Date(holiday.date)
                    const daysAway = Math.ceil((holidayDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
                    
                    return (
                      <div key={holiday.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50">
                        <div className="flex items-center gap-4">
                          <div className="h-14 w-14 rounded-lg bg-primary/10 flex flex-col items-center justify-center">
                            <span className="text-xs font-medium text-muted-foreground">
                              {holidayDate.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}
                            </span>
                            <span className="text-xl font-bold">
                              {holidayDate.getDate()}
                            </span>
                          </div>
                          <div>
                            <p className="font-medium">{holiday.name}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant={
                                holiday.type === 'Public Holiday' ? 'default' :
                                holiday.type === 'Company Holiday' ? 'secondary' :
                                'info'
                              }>
                                {holiday.type}
                              </Badge>
                              {holiday.is_recurring && (
                                <Badge variant="outline" className="text-xs">Recurring</Badge>
                              )}
                            </div>
                            {holiday.description && (
                              <p className="text-sm text-muted-foreground mt-1">{holiday.description}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="text-sm font-medium">{formatDate(holiday.date)}</p>
                            <p className="text-xs text-muted-foreground">
                              {daysAway === 0 ? 'Today' : daysAway === 1 ? 'Tomorrow' : `${daysAway} days away`}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Button variant="ghost" size="sm" onClick={() => startEdit(holiday)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              onClick={() => handleDeleteHoliday(holiday.id)}
                              className="text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </CardContent>
          </Card>

          {/* All Holidays by Type */}
          <div className="grid gap-4 md:grid-cols-3">
            {/* Public Holidays */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Public Holidays</CardTitle>
                <CardDescription>{publicHolidays.length} holidays</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {publicHolidays.map((holiday) => (
                    <div key={holiday.id} className="flex items-center justify-between p-2 border rounded hover:bg-muted/50">
                      <div className="flex-1">
                        <p className="text-sm font-medium">{holiday.name}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(holiday.date)}</p>
                      </div>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => startEdit(holiday)}>
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => handleDeleteHoliday(holiday.id)}
                          className="text-red-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {publicHolidays.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">No public holidays</p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Company Holidays */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Company Holidays</CardTitle>
                <CardDescription>{companyHolidays.length} holidays</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {companyHolidays.map((holiday) => (
                    <div key={holiday.id} className="flex items-center justify-between p-2 border rounded hover:bg-muted/50">
                      <div className="flex-1">
                        <p className="text-sm font-medium">{holiday.name}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(holiday.date)}</p>
                      </div>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => startEdit(holiday)}>
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => handleDeleteHoliday(holiday.id)}
                          className="text-red-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {companyHolidays.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">No company holidays</p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Optional Holidays */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Optional Holidays</CardTitle>
                <CardDescription>{optionalHolidays.length} holidays</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {optionalHolidays.map((holiday) => (
                    <div key={holiday.id} className="flex items-center justify-between p-2 border rounded hover:bg-muted/50">
                      <div className="flex-1">
                        <p className="text-sm font-medium">{holiday.name}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(holiday.date)}</p>
                      </div>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => startEdit(holiday)}>
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => handleDeleteHoliday(holiday.id)}
                          className="text-red-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {optionalHolidays.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">No optional holidays</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Year Calendar View */}
          <Card>
            <CardHeader>
              <CardTitle>Calendar View - {selectedYear}</CardTitle>
              <CardDescription>Visual overview of all holidays</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                {Array.from({ length: 12 }, (_, i) => {
                  const month = i
                  const monthName = new Date(selectedYear, month).toLocaleDateString('en-US', { month: 'long' })
                  const monthHolidays = holidays.filter(h => {
                    const holidayDate = new Date(h.date)
                    return holidayDate.getMonth() === month
                  })
                  
                  return (
                    <div key={i} className="border rounded-lg p-3">
                      <h4 className="font-medium text-sm mb-2">{monthName}</h4>
                      {monthHolidays.length > 0 ? (
                        <div className="space-y-1">
                          {monthHolidays.map(holiday => {
                            const holidayDate = new Date(holiday.date)
                            return (
                              <div key={holiday.id} className="flex items-center gap-2">
                                <span className="text-xs font-medium bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                                  {holidayDate.getDate()}
                                </span>
                                <span className="text-xs truncate">{holiday.name}</span>
                              </div>
                            )
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">No holidays</p>
                      )}
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}
