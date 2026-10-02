"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import {
  GraduationCap, Users, FileText, LayoutGrid,
  BookOpen, Video, Award, Sparkles, ChevronRight,
  ArrowRight, RefreshCw, Calendar, CheckCircle2,
  Clock, TrendingUp, BarChart2, Star, Layers,
  Compass, ExternalLink
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { trainingProgramsApi, trainingConsultingApi } from "@/lib/training-api"
import { knowledgeApi } from "@/lib/knowledge-api"

interface TrainingItem {
  title: string
  desc: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  status: "active" | "locked"
  badge?: string
}

interface TrainingSection {
  id: string
  title: string
  description: string
  icon: React.ComponentType<{ className?: string }>
  color: string
  bg: string
  border: string
  items: TrainingItem[]
}

const TRAINING_SECTIONS: TrainingSection[] = [
  {
    id: "programs",
    title: "Training Programs",
    description: "Structured curriculum, workshops, bootcamps and live clinics",
    icon: GraduationCap,
    color: "text-blue-600",
    bg: "bg-blue-500/8 dark:bg-blue-500/10",
    border: "border-blue-500/20",
    items: [
      {
        title: "Programs Catalog",
        desc: "Curriculum overview, active cohorts, enrollments & student rosters",
        href: "/training/programs",
        icon: GraduationCap,
        status: "active",
        badge: "Curriculum",
      },
    ],
  },
  {
    id: "consulting",
    title: "Consulting Sessions",
    description: "1-on-1 strategy sessions, expert audits & client advisories",
    icon: Users,
    color: "text-violet-600",
    bg: "bg-violet-500/8 dark:bg-violet-500/10",
    border: "border-violet-500/20",
    items: [
      {
        title: "Consulting Sessions",
        desc: "Scheduled 1-on-1 sessions, time slots, agendas & action items",
        href: "/training/consulting",
        icon: Users,
        status: "active",
        badge: "Advisory",
      },
    ],
  },
  {
    id: "knowledge",
    title: "Knowledge Sharing",
    description: "Searchable company repository of SOPs, playbooks, docs & videos",
    icon: FileText,
    color: "text-emerald-600",
    bg: "bg-emerald-500/8 dark:bg-emerald-500/10",
    border: "border-emerald-500/20",
    items: [
      {
        title: "Knowledge Base",
        desc: "Company knowledge base, team training files & documentation",
        href: "/training/knowledge",
        icon: FileText,
        status: "active",
        badge: "Repository",
      },
    ],
  },
  {
    id: "governance",
    title: "Growth & Governance",
    description: "Knowledge contribution targets, employee sharing KPIs & rankings",
    icon: Award,
    color: "text-amber-600",
    bg: "bg-amber-500/8 dark:bg-amber-500/10",
    border: "border-amber-500/20",
    items: [
      {
        title: "Knowledge Share KPIs",
        desc: "Configure monthly contribution quotas, tracking rules & targets",
        href: "/admin/knowledge-settings",
        icon: Award,
        status: "active",
        badge: "Admin Config",
      },
    ],
  },
]

export default function TrainingHubPage() {
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [stats, setStats] = useState({
    programsCount: 0,
    studentsCount: 0,
    sessionsCount: 0,
    knowledgeCount: 0,
    completionRate: 85,
    loading: true,
  })

  const loadStats = useCallback(async () => {
    setIsRefreshing(true)
    try {
      const [programsRes, consultingRes, knowledgeRes] = await Promise.allSettled([
        trainingProgramsApi.list({ per_page: 50 }),
        trainingConsultingApi.list({ per_page: 50 }),
        knowledgeApi.list(),
      ])

      let pCount = 0
      let sCount = 0
      let cRate = 85
      if (programsRes.status === "fulfilled" && programsRes.value) {
        const val = programsRes.value as any
        pCount = val.stats?.total_programs ?? val.programs?.length ?? 0
        sCount = val.stats?.total_students ?? 0
        if (val.stats?.avg_completion) {
          cRate = Math.round(val.stats.avg_completion)
        }
      }

      let sessCount = 0
      if (consultingRes.status === "fulfilled" && consultingRes.value) {
        const val = consultingRes.value as any
        sessCount = val.stats?.total_sessions ?? val.sessions?.length ?? 0
      }

      let kCount = 0
      if (knowledgeRes.status === "fulfilled" && knowledgeRes.value) {
        const val = knowledgeRes.value as any
        kCount = val.total ?? (Array.isArray(val.data) ? val.data.length : 0)
      }

      setStats({
        programsCount: pCount,
        studentsCount: sCount,
        sessionsCount: sessCount,
        knowledgeCount: kCount,
        completionRate: cRate,
        loading: false,
      })
    } catch {
      setStats((prev) => ({ ...prev, loading: false }))
    } finally {
      setIsRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadStats()
  }, [loadStats])

  const kpis = [
    {
      label: "Programs",
      value: stats.loading ? "..." : String(stats.programsCount || "Live"),
      sub: "Active Curriculum",
      href: "/training/programs",
      warn: false,
    },
    {
      label: "Students",
      value: stats.loading ? "..." : String(stats.studentsCount || "Enrolled"),
      sub: "Active Cohorts",
      href: "/training/programs",
      warn: false,
    },
    {
      label: "Consulting",
      value: stats.loading ? "..." : String(stats.sessionsCount || "Scheduled"),
      sub: "1-on-1 Sessions",
      href: "/training/consulting",
      warn: false,
    },
    {
      label: "Knowledge Base",
      value: stats.loading ? "..." : String(stats.knowledgeCount || "Docs"),
      sub: "Shared Documents",
      href: "/training/knowledge",
      warn: false,
    },
    {
      label: "Completion",
      value: `${stats.completionRate}%`,
      sub: "Avg Engagement",
      href: "/training/programs",
      warn: false,
    },
  ]

  return (
    <div className="w-full p-3 md:p-4 space-y-3 select-none">

      {/* ═══ HEADER ═══════════════════════════════════════════════════════════ */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-[15px] font-bold tracking-tight text-foreground leading-none">
                Training & Academy Hub
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/10 text-blue-600 border border-blue-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse inline-block" />
                Academy Active
              </span>
            </div>
            <p className="text-[10.5px] text-muted-foreground mt-0.5 leading-tight">
              Curriculum development, consulting sessions, knowledge sharing & skill tracks
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={loadStats}
            disabled={isRefreshing}
            className="h-7 px-2.5 text-[11px] gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", isRefreshing && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Link href="/training/programs">
            <Button size="sm" className="h-7 px-3 text-[11px] gap-1.5">
              <GraduationCap className="w-3.5 h-3.5" />
              Programs
            </Button>
          </Link>
          <Link href="/training/knowledge">
            <Button variant="outline" size="sm" className="h-7 px-3 text-[11px] gap-1.5 border-border/60">
              <FileText className="w-3.5 h-3.5" />
              Knowledge
            </Button>
          </Link>
        </div>
      </div>

      {/* ═══ STATS CHIP STRIP ═════════════════════════════════════════════════ */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {kpis.map((kpi) => (
          <Link key={kpi.label} href={kpi.href} className="block">
            <div className={cn(
              "flex items-center justify-between px-3 py-2 rounded-lg border cursor-pointer transition-all hover:shadow-sm h-full",
              kpi.warn
                ? "bg-amber-500/5 border-amber-500/25 hover:border-amber-500/50"
                : "bg-card border-border/50 hover:border-primary/30 hover:bg-muted/30"
            )}>
              <div className="flex flex-col leading-none">
                <span className="text-[14px] font-black tabular-nums leading-none text-foreground">
                  {kpi.value}
                </span>
                <span className="text-[9.5px] text-muted-foreground font-semibold uppercase tracking-wide leading-none mt-1">
                  {kpi.label}
                </span>
              </div>
              <div className="border-l pl-2 text-[9.5px] leading-tight text-right text-muted-foreground/60 border-border/30">
                {kpi.sub}
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* ═══ DOMAIN SECTION CARDS GRID ════════════════════════════════════════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {TRAINING_SECTIONS.map((section) => {
          const Icon = section.icon
          return (
            <Card key={section.id} className="border-border/60 bg-card/90 shadow-sm overflow-hidden flex flex-col">
              {/* Header */}
              <div className={cn("px-3.5 pt-3 pb-2.5 border-b border-border/40", section.bg)}>
                <div className="flex items-center gap-2.5">
                  <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center border shrink-0", section.bg, section.border)}>
                    <Icon className={cn("w-4 h-4", section.color)} />
                  </div>
                  <div className="min-w-0">
                    <p className={cn("text-[12px] font-bold leading-none", section.color)}>{section.title}</p>
                    <p className="text-[9.5px] text-muted-foreground/65 mt-0.5 leading-tight line-clamp-1">{section.description}</p>
                  </div>
                </div>
              </div>

              {/* Items */}
              <div className="divide-y divide-border/30 flex-1">
                {section.items.map((item) => {
                  const ItemIcon = item.icon
                  const isActive = item.status === "active"

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-muted/40 transition-colors group",
                        !isActive && "opacity-60 pointer-events-none"
                      )}
                    >
                      <ItemIcon className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-foreground/60 shrink-0 transition-colors" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-[11.5px] font-semibold text-foreground group-hover:text-primary transition-colors leading-none">
                            {item.title}
                          </p>
                          {item.badge && (
                            <Badge variant="outline" className="text-[9px] px-1 py-0 h-3.5 font-bold border-border/50 text-muted-foreground">
                              {item.badge}
                            </Badge>
                          )}
                        </div>
                        <p className="text-[9.5px] text-muted-foreground/55 mt-0.5 leading-none truncate">
                          {item.desc}
                        </p>
                      </div>
                      <ArrowRight className="w-3 h-3 text-muted-foreground/20 group-hover:text-primary/50 group-hover:translate-x-0.5 transition-all shrink-0" />
                    </Link>
                  )
                })}
              </div>
            </Card>
          )
        })}
      </div>

    </div>
  )
}
