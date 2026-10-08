"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { TrendingUp, Eye, Heart, MessageCircle, Share2, RefreshCw, Loader2, AlertCircle, Download } from "lucide-react"
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts"
import { studioPerformanceApi } from "@/lib/studio-api"
import { cn } from "@/lib/utils"

interface OverviewResponse {
  totals: {
    impressions: number
    reach: number
    views: number
    likes: number
    comments: number
    shares: number
    clicks: number
    engagement_rate: number
  }
  by_platform: Array<{
    platform: string | null
    impressions: number
    reach: number
    views: number
    engagements: number
  }>
}

interface TrendsResponse {
  rows: Array<{
    metric_date: string
    impressions: number
    reach: number
    views: number
    engagements: number
  }>
}

interface TopContentResponse {
  rows: Array<{
    id: number
    title: string
    platform: string | null
    content_type: string | null
    status: string | null
    impressions: number
    views: number
    engagements: number
  }>
}

const num = (v: number) => v.toLocaleString("en-US")

const PLATFORM_BADGE: Record<string, string> = {
  Instagram: "bg-pink-100 text-pink-700 border-pink-200 dark:bg-pink-900/40 dark:text-pink-200 dark:border-pink-800",
  Facebook: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/40 dark:text-blue-200 dark:border-blue-800",
  Twitter: "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-900/40 dark:text-sky-200 dark:border-sky-800",
  LinkedIn: "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-200 dark:border-indigo-800",
  YouTube: "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/40 dark:text-red-200 dark:border-red-800",
  Website: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-200 dark:border-emerald-800",
  TikTok: "bg-zinc-200 text-zinc-800 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700",
}

export default function PerformancePage() {
  const [overview, setOverview] = useState<OverviewResponse | null>(null)
  const [trends, setTrends] = useState<TrendsResponse["rows"]>([])
  const [topContent, setTopContent] = useState<TopContentResponse["rows"]>([])

  const [days, setDays] = useState(30)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [exportLoading, setExportLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [overviewRes, trendsRes, topRes] = await Promise.all([
        studioPerformanceApi.overview() as Promise<OverviewResponse>,
        studioPerformanceApi.trends(days) as Promise<TrendsResponse>,
        studioPerformanceApi.topContent(10) as Promise<TopContentResponse>,
      ])
      setOverview(overviewRes)
      setTrends(trendsRes.rows)
      setTopContent(topRes.rows)
    } catch {
      setError("Failed to load performance analytics.")
    } finally {
      setLoading(false)
    }
  }, [days])

  useEffect(() => { load() }, [load])

  const exportCsv = async () => {
    setExportLoading(true)
    try {
      await studioPerformanceApi.exportCsv(days)
    } finally {
      setExportLoading(false)
    }
  }

  const platformChart = useMemo(() => {
    if (!overview) return []
    return overview.by_platform.map(row => ({
      platform: row.platform ?? "Unknown",
      impressions: Number(row.impressions),
      reach: Number(row.reach),
      views: Number(row.views),
      engagements: Number(row.engagements),
    }))
  }, [overview])

  return (
    <main className="main-content min-h-screen bg-background">
      <header className="border-b bg-card px-6 py-4 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Performance Analytics</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Track reach, engagement, and top-performing content.</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              className="h-9 rounded-md border bg-background px-3 text-sm"
              value={days}
              onChange={e => setDays(Number(e.target.value))}
            >
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
              <option value={60}>Last 60 days</option>
              <option value={90}>Last 90 days</option>
            </select>
            <Button variant="outline" size="sm" onClick={() => load()} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={exportLoading}>
              {exportLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              Export CSV
            </Button>
          </div>
        </div>
      </header>

      <div className="p-6 space-y-6">
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin" />
            <span className="text-sm">Loading analytics...</span>
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <AlertCircle className="h-8 w-8 text-destructive" />
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button variant="outline" size="sm" onClick={() => load()}>Retry</Button>
          </div>
        )}

        {!loading && !error && overview && (
          <>
            <div className="grid gap-4 md:grid-cols-4">
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Impressions</CardTitle></CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{num(overview.totals.impressions)}</div>
                  <p className="text-xs text-muted-foreground mt-1">Total post impressions</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Reach</CardTitle></CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{num(overview.totals.reach)}</div>
                  <p className="text-xs text-muted-foreground mt-1">Unique accounts reached</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Views</CardTitle></CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{num(overview.totals.views)}</div>
                  <p className="text-xs text-muted-foreground mt-1">Video and page views</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Engagement Rate</CardTitle></CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{overview.totals.engagement_rate.toFixed(2)}%</div>
                  <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <TrendingUp className="h-3 w-3 text-green-500" />
                    Combined reactions per impression
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Daily Trend</CardTitle>
                  <CardDescription>Impressions and engagement trend over selected range.</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={320}>
                    <LineChart data={trends.map(row => ({
                      day: new Date(row.metric_date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
                      impressions: Number(row.impressions),
                      reach: Number(row.reach),
                      engagements: Number(row.engagements),
                    }))}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="day" />
                      <YAxis />
                      <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
                      <Legend />
                      <Line type="monotone" dataKey="impressions" stroke="#6366f1" strokeWidth={2} />
                      <Line type="monotone" dataKey="reach" stroke="#14b8a6" strokeWidth={2} />
                      <Line type="monotone" dataKey="engagements" stroke="#f97316" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Platform Distribution</CardTitle>
                  <CardDescription>Performance split by publishing platform.</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={320}>
                    <BarChart data={platformChart}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="platform" />
                      <YAxis />
                      <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
                      <Legend />
                      <Bar dataKey="impressions" fill="#6366f1" />
                      <Bar dataKey="engagements" fill="#10b981" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Top Content</CardTitle>
                <CardDescription>Best-performing items ranked by engagement.</CardDescription>
              </CardHeader>
              <CardContent>
                {topContent.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">No performance rows yet.</p>
                ) : (
                  <div className="space-y-3">
                    {topContent.map(item => (
                      <div key={item.id} className="p-4 rounded-lg border">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <h3 className="font-semibold truncate">{item.title}</h3>
                              {item.platform && <Badge variant="outline" className={cn("text-xs border", PLATFORM_BADGE[item.platform] ?? "")}>{item.platform}</Badge>}
                              {item.content_type && <Badge variant="secondary" className="text-xs">{item.content_type}</Badge>}
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm mt-2">
                              <div className="flex items-center gap-1.5"><Eye className="h-4 w-4 text-muted-foreground" />{num(Number(item.views))} views</div>
                              <div className="flex items-center gap-1.5"><Heart className="h-4 w-4 text-muted-foreground" />{num(Number(item.engagements))} engagements</div>
                              <div className="flex items-center gap-1.5"><MessageCircle className="h-4 w-4 text-muted-foreground" />{num(Number(item.impressions))} impressions</div>
                              <div className="flex items-center gap-1.5"><Share2 className="h-4 w-4 text-muted-foreground" />Status: {item.status ?? "-"}</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </main>
  )
}
