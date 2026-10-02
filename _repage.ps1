param()
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$path = "d:\WORKSPACE 1\4.BG_Operation_APP_V1\app\client-portal\projects\page.tsx"
$lines = [System.IO.File]::ReadAllLines($path, [System.Text.Encoding]::UTF8)

# Patch imports: add Search, ListFilter, ArrowUpDown, Clock, Tag (at index 6, last icons line)
$lines[6] = "  Clapperboard, Film, MapPin, ChevronDown, ChevronUp, Search, ListFilter, ArrowUpDown, Clock, Tag,"

# Keep: lines 0..1151 (before the ProjectsPage comment)
$keep_top = $lines[0..1151] -join "`n"

# Keep: lines 1428..end (VideoProductionsSection onwards)
$keep_bottom = $lines[1428..($lines.Count-1)] -join "`n"

# ── NEW ProjectsPage ──────────────────────────────────────────────────────────
$page = @'

// ─── Projects Page ───────────────────────────────────────────────────────────
type ReqFilter = "all" | "new" | "approved" | "in_review" | "completed" | "rejected"
type ReqSort   = "newest" | "oldest" | "priority"

const PRIORITY_RANK: Record<string, number> = { high: 3, medium: 2, low: 1 }

const REQ_STATUS_MAP: Record<string, { bg: string; dot: string; text: string; label: string }> = {
  new:         { bg: "rgba(245,158,11,0.12)",  dot: "#f59e0b", text: "#b45309", label: "Submitted"  },
  pending:     { bg: "rgba(245,158,11,0.12)",  dot: "#f59e0b", text: "#b45309", label: "Submitted"  },
  approved:    { bg: "rgba(59,130,246,0.12)",  dot: "#3b82f6", text: "#1D4ED8", label: "Working"    },
  converted:   { bg: "rgba(59,130,246,0.12)",  dot: "#3b82f6", text: "#1D4ED8", label: "Working"    },
  in_progress: { bg: "rgba(59,130,246,0.12)",  dot: "#3b82f6", text: "#1D4ED8", label: "Working"    },
  in_review:   { bg: "rgba(139,92,246,0.12)",  dot: "#7c3aed", text: "#6d28d9", label: "In Review"  },
  completed:   { bg: "rgba(16,185,129,0.12)",  dot: "#10b981", text: "#059669", label: "Completed"  },
  rejected:    { bg: "rgba(220,38,38,0.12)",   dot: "#ef4444", text: "#dc2626", label: "Rejected"   },
  cancelled:   { bg: "rgba(100,116,139,0.12)", dot: "#94a3b8", text: "#64748b", label: "Cancelled"  },
}

// normalise backend status → filter bucket
function toFilterKey(status: string): string {
  if (status === "new" || status === "pending")                    return "new"
  if (status === "approved" || status === "converted" || status === "in_progress") return "approved"
  if (status === "in_review")   return "in_review"
  if (status === "completed")   return "completed"
  if (status === "rejected" || status === "cancelled") return "rejected"
  return "new"
}

export default function ProjectsPage() {
  const { projects, contracts, refreshAll } = useClientPortal()
  const [respondTask, setRespondTask]   = useState<PortalTask | null>(null)
  const [respondOpen, setRespondOpen]   = useState(false)
  const [reqOpen,     setReqOpen]       = useState(false)
  const [requests,    setRequests]      = useState<PortalRequestItem[]>([])
  const [reqsLoad,    setReqsLoad]      = useState(false)

  // tab + filter + search + sort state
  const [activeTab,  setActiveTab]  = useState<"projects" | "requests">("projects")
  const [reqFilter,  setReqFilter]  = useState<ReqFilter>("all")
  const [reqSearch,  setReqSearch]  = useState("")
  const [reqSort,    setReqSort]    = useState<ReqSort>("newest")

  const loadRequests = React.useCallback(async () => {
    setReqsLoad(true)
    try {
      const res = await portalApi.myRequests()
      const list = res?.requests ?? res?.data ?? (Array.isArray(res) ? res : [])
      setRequests(list)
    } catch { /* silent */ }
    finally { setReqsLoad(false) }
  }, [])

  React.useEffect(() => { loadRequests() }, [loadRequests])

  // ── Derived stats ──────────────────────────────────────────────────────────
  const reviewTasks = projects.reduce((s, p) => s + p.task_stats.review, 0)
  const totalTasks  = projects.reduce((s, p) => s + p.task_stats.total,  0)
  const completedT  = projects.reduce((s, p) => s + p.task_stats.completed, 0)
  const activeProjs = projects.filter(p => p.status === "active").length

  // ── Request filter counts ───────────────────────────────────────────────────
  const reqCounts: Record<string, number> = { all: requests.length }
  for (const r of requests) {
    const k = toFilterKey(r.status)
    reqCounts[k] = (reqCounts[k] ?? 0) + 1
  }

  // ── Filtered + sorted requests ─────────────────────────────────────────────
  const visibleRequests = requests
    .filter(r => {
      if (reqFilter !== "all" && toFilterKey(r.status) !== reqFilter) return false
      if (reqSearch.trim()) {
        const q = reqSearch.toLowerCase()
        return (
          r.title.toLowerCase().includes(q) ||
          (r.service_name ?? "").toLowerCase().includes(q) ||
          (r.description ?? "").toLowerCase().includes(q)
        )
      }
      return true
    })
    .sort((a, b) => {
      if (reqSort === "newest") return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      if (reqSort === "oldest") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      // priority sort
      return (PRIORITY_RANK[b.priority] ?? 0) - (PRIORITY_RANK[a.priority] ?? 0)
    })

  const filterTabs: { key: ReqFilter; label: string }[] = [
    { key: "all",       label: "All"        },
    { key: "new",       label: "Submitted"  },
    { key: "approved",  label: "Working"    },
    { key: "in_review", label: "In Review"  },
    { key: "completed", label: "Completed"  },
    { key: "rejected",  label: "Rejected"   },
  ]

  return (
    <div style={{ backgroundColor: "#F8FAFC", minHeight: "100%", fontFamily: "inherit" }}>

      {/* ── Hero header ─────────────────────────────────────────────────── */}
      <div style={{
        background: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #1D4ED8 100%)",
        padding: "28px 32px 0",
        position: "relative", overflow: "hidden",
      }}>
        {/* decorative blobs */}
        <div style={{ position: "absolute", top: -50, right: -60, width: 220, height: 220, borderRadius: "50%", background: "rgba(255,255,255,0.04)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", bottom: -40, right: 100, width: 160, height: 160, borderRadius: "50%", background: "rgba(255,255,255,0.03)", pointerEvents: "none" }} />

        {/* Top row */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 20, position: "relative", marginBottom: 20 }}>
          <div>
            <p style={{ fontSize: 10, fontWeight: 700, color: "rgba(255,255,255,0.45)", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 5 }}>
              Client Portal
            </p>
            <h1 style={{ fontSize: 24, fontWeight: 800, color: "#fff", margin: "0 0 12px", letterSpacing: "-0.02em" }}>
              My Workspace
            </h1>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {[
                { v: activeProjs, label: "Active Projects", color: "#10b981"              },
                { v: totalTasks,  label: "Tasks",           color: "rgba(255,255,255,0.7)" },
                ...(reviewTasks > 0 ? [{ v: reviewTasks, label: "Need Review", color: "#fbbf24" }] : []),
                { v: requests.length, label: "Requests",    color: "rgba(255,255,255,0.5)" },
              ].map(c => (
                <span key={c.label} style={{
                  display: "inline-flex", alignItems: "center", gap: 6,
                  padding: "5px 12px", borderRadius: 8,
                  background: "rgba(255,255,255,0.08)",
                  border: "1px solid rgba(255,255,255,0.12)",
                  fontSize: 12,
                }}>
                  <span style={{ fontSize: 15, fontWeight: 800, color: c.color, letterSpacing: "-0.02em" }}>{c.v}</span>
                  <span style={{ color: "rgba(255,255,255,0.5)", fontWeight: 500 }}>{c.label}</span>
                </span>
              ))}
            </div>
          </div>

          <button
            onClick={() => { setActiveTab("requests"); setReqOpen(true) }}
            style={{
              display: "flex", alignItems: "center", gap: 7,
              padding: "10px 18px", borderRadius: 10,
              background: "#fff", color: "#1D4ED8",
              fontSize: 13, fontWeight: 700, border: "none", cursor: "pointer",
              boxShadow: "0 2px 12px rgba(0,0,0,0.2)", whiteSpace: "nowrap", flexShrink: 0,
            }}
          >
            <Plus style={{ width: 15, height: 15 }} />
            New Request
          </button>
        </div>

        {/* ── Tab bar ─────────────────────────────────────────────────── */}
        <div style={{ display: "flex", gap: 2, position: "relative", marginLeft: -4 }}>
          {([
            { key: "projects",  label: "Projects",   count: projects.length  },
            { key: "requests",  label: "My Requests", count: requests.length  },
          ] as { key: "projects" | "requests"; label: string; count: number }[]).map(t => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              style={{
                padding: "10px 18px", fontSize: 13, fontWeight: 700,
                border: "none", cursor: "pointer",
                background: "transparent",
                color: activeTab === t.key ? "#fff" : "rgba(255,255,255,0.45)",
                borderBottom: activeTab === t.key ? "2px solid #fff" : "2px solid transparent",
                transition: "all .15s",
                display: "flex", alignItems: "center", gap: 8,
              }}
            >
              {t.label}
              <span style={{
                fontSize: 11, fontWeight: 700, borderRadius: 5, padding: "1px 6px",
                background: activeTab === t.key ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.08)",
                color: activeTab === t.key ? "#fff" : "rgba(255,255,255,0.35)",
              }}>
                {t.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Tab Content ─────────────────────────────────────────────────── */}
      <div style={{ padding: "28px 32px", display: "flex", flexDirection: "column", gap: 20 }}>

        {/* ═══════════════════════ PROJECTS TAB ═══════════════════════ */}
        {activeTab === "projects" && (
          <div>
            {projects.length === 0 ? (
              <div style={{
                background: "#fff", border: "1px solid rgba(0,0,0,0.07)",
                borderRadius: 18, padding: "64px 32px", textAlign: "center",
                boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
              }}>
                <div style={{ width: 60, height: 60, borderRadius: 16, background: "rgba(29,78,216,0.06)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
                  <FolderKanban style={{ width: 28, height: 28, color: "rgba(29,78,216,0.35)" }} />
                </div>
                <p style={{ fontSize: 16, fontWeight: 700, color: "#0f172a", marginBottom: 8 }}>No projects yet</p>
                <p style={{ fontSize: 14, color: "rgba(15,23,42,0.45)", marginBottom: 20, maxWidth: 340, margin: "0 auto 20px" }}>
                  Your active projects will appear here once created by your account manager.
                </p>
                <button
                  onClick={() => { setActiveTab("requests"); setReqOpen(true) }}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 20px", borderRadius: 10, background: "#1D4ED8", color: "#fff", fontSize: 13, fontWeight: 600, border: "none", cursor: "pointer" }}
                >
                  <Plus style={{ width: 14, height: 14 }} /> Submit a Request
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {projects.map(project => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    onReview={t => { setRespondTask(t); setRespondOpen(true) }}
                  />
                ))}
              </div>
            )}

            {/* Video productions inline */}
            <VideoProductionsSection />
          </div>
        )}

        {/* ═══════════════════════ REQUESTS TAB ═══════════════════════ */}
        {activeTab === "requests" && (
          <div>
            {/* ── Toolbar ─────────────────────────────────────────── */}
            <div style={{
              background: "#fff",
              border: "1px solid rgba(0,0,0,0.07)",
              borderRadius: 14,
              padding: "14px 18px",
              marginBottom: 14,
              display: "flex", flexDirection: "column", gap: 12,
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
            }}>
              {/* Search + Sort row */}
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                {/* Search */}
                <div style={{ flex: 1, minWidth: 200, position: "relative" }}>
                  <Search style={{ width: 14, height: 14, color: "rgba(15,23,42,0.3)", position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
                  <input
                    type="text"
                    value={reqSearch}
                    onChange={e => setReqSearch(e.target.value)}
                    placeholder="Search by title, service, or description…"
                    style={{
                      width: "100%", padding: "8px 12px 8px 34px",
                      borderRadius: 9, border: "1px solid rgba(0,0,0,0.1)",
                      background: "#F8FAFC", fontSize: 13, color: "#0f172a",
                      outline: "none", boxSizing: "border-box",
                    }}
                  />
                  {reqSearch && (
                    <button
                      onClick={() => setReqSearch("")}
                      style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "rgba(15,23,42,0.35)", lineHeight: 1 }}
                    >
                      <X style={{ width: 12, height: 12 }} />
                    </button>
                  )}
                </div>

                {/* Sort */}
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                  <ArrowUpDown style={{ width: 13, height: 13, color: "rgba(15,23,42,0.35)" }} />
                  <select
                    value={reqSort}
                    onChange={e => setReqSort(e.target.value as ReqSort)}
                    style={{
                      padding: "7px 10px", borderRadius: 8,
                      border: "1px solid rgba(0,0,0,0.1)",
                      background: "#F8FAFC", fontSize: 12, color: "#0f172a",
                      outline: "none", cursor: "pointer",
                    }}
                  >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="priority">By priority</option>
                  </select>
                </div>

                {/* Refresh */}
                <button
                  onClick={loadRequests}
                  disabled={reqsLoad}
                  style={{ display: "flex", alignItems: "center", gap: 5, padding: "7px 12px", borderRadius: 8, border: "1px solid rgba(0,0,0,0.1)", background: "#F8FAFC", fontSize: 12, fontWeight: 600, color: "rgba(15,23,42,0.5)", cursor: "pointer", flexShrink: 0 }}
                >
                  {reqsLoad
                    ? <Loader2 style={{ width: 12, height: 12 }} className="animate-spin" />
                    : <Clock style={{ width: 12, height: 12 }} />}
                  Refresh
                </button>
              </div>

              {/* Filter pills */}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                <ListFilter style={{ width: 12, height: 12, color: "rgba(15,23,42,0.3)", flexShrink: 0 }} />
                {filterTabs.map(t => {
                  const cnt = reqCounts[t.key] ?? 0
                  if (t.key !== "all" && cnt === 0) return null
                  const active = reqFilter === t.key
                  const accent = t.key === "new" ? "#b45309"
                    : t.key === "approved" ? "#1D4ED8"
                    : t.key === "in_review" ? "#6d28d9"
                    : t.key === "completed" ? "#059669"
                    : t.key === "rejected"  ? "#dc2626"
                    : "#0f172a"
                  return (
                    <button
                      key={t.key}
                      onClick={() => setReqFilter(t.key)}
                      style={{
                        display: "inline-flex", alignItems: "center", gap: 5,
                        padding: "5px 12px", borderRadius: 7,
                        fontSize: 12, fontWeight: 600, cursor: "pointer",
                        transition: "all .15s",
                        background: active ? (t.key === "all" ? "#0f172a" : `${accent}15`) : "transparent",
                        color: active ? (t.key === "all" ? "#fff" : accent) : "rgba(15,23,42,0.5)",
                        border: active ? `1px solid ${t.key === "all" ? "transparent" : accent + "35"}` : "1px solid rgba(0,0,0,0.07)",
                      }}
                    >
                      {t.label}
                      {cnt > 0 && (
                        <span style={{
                          fontSize: 10, fontWeight: 800, borderRadius: 5, padding: "1px 5px",
                          background: active ? "rgba(0,0,0,0.12)" : "rgba(0,0,0,0.05)",
                          color: active ? (t.key === "all" ? "#fff" : accent) : "rgba(15,23,42,0.4)",
                        }}>
                          {cnt}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* ── Results ─────────────────────────────────────────── */}
            {reqsLoad ? (
              <div style={{ background: "#fff", border: "1px solid rgba(0,0,0,0.07)", borderRadius: 14, padding: "40px", textAlign: "center" }}>
                <Loader2 style={{ width: 24, height: 24, color: "#1D4ED8", margin: "0 auto" }} className="animate-spin" />
              </div>
            ) : visibleRequests.length === 0 ? (
              <div style={{ background: "#fff", border: "1px solid rgba(0,0,0,0.07)", borderRadius: 14, padding: "48px 32px", textAlign: "center" }}>
                <div style={{ width: 52, height: 52, borderRadius: 14, background: reqSearch ? "rgba(245,158,11,0.08)" : "rgba(29,78,216,0.06)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
                  {reqSearch
                    ? <Search style={{ width: 22, height: 22, color: "#b45309" }} />
                    : <Send style={{ width: 22, height: 22, color: "rgba(29,78,216,0.35)" }} />}
                </div>
                <p style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", marginBottom: 6 }}>
                  {reqSearch ? "No matching requests" : requests.length === 0 ? "No requests yet" : "No requests in this status"}
                </p>
                <p style={{ fontSize: 13, color: "rgba(15,23,42,0.45)", marginBottom: 18 }}>
                  {reqSearch
                    ? `No results for "${reqSearch}". Try a different keyword.`
                    : requests.length === 0
                    ? "Submit your first request and we'll get to work."
                    : `No requests match the "${filterTabs.find(t => t.key === reqFilter)?.label}" filter.`}
                </p>
                {requests.length === 0 && (
                  <button
                    onClick={() => setReqOpen(true)}
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 20px", borderRadius: 10, background: "#1D4ED8", color: "#fff", fontSize: 13, fontWeight: 600, border: "none", cursor: "pointer" }}
                  >
                    <Plus style={{ width: 14, height: 14 }} /> Submit a Request
                  </button>
                )}
                {reqSearch && (
                  <button onClick={() => setReqSearch("")} style={{ fontSize: 13, color: "#1D4ED8", background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}>
                    Clear search
                  </button>
                )}
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {/* Result count */}
                <p style={{ fontSize: 11, color: "rgba(15,23,42,0.4)", fontWeight: 600, margin: "0 0 2px 2px" }}>
                  {visibleRequests.length} result{visibleRequests.length !== 1 ? "s" : ""}
                  {reqSearch && <> for <strong>"{reqSearch}"</strong></>}
                </p>

                {visibleRequests.map(req => {
                  const st = REQ_STATUS_MAP[req.status] ?? REQ_STATUS_MAP.cancelled
                  const created = req.created_at
                    ? new Date(req.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                    : "\u2014"
                  const prioColor = PRIORITY_COLORS[req.priority] ?? "#94a3b8"

                  return (
                    <div key={req.id} style={{
                      background: "#fff",
                      border: "1px solid rgba(0,0,0,0.07)",
                      borderRadius: 12,
                      overflow: "hidden",
                      boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
                      transition: "box-shadow .15s, transform .15s",
                    }}
                      onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,0,0,0.09)"; e.currentTarget.style.transform = "translateY(-1px)" }}
                      onMouseLeave={e => { e.currentTarget.style.boxShadow = "0 1px 4px rgba(0,0,0,0.04)"; e.currentTarget.style.transform = "translateY(0)" }}
                    >
                      {/* Priority accent line */}
                      <div style={{ height: 3, background: prioColor, opacity: 0.5 }} />

                      <div style={{ padding: "14px 18px", display: "flex", alignItems: "flex-start", gap: 14 }}>
                        {/* Status icon */}
                        <div style={{
                          width: 40, height: 40, borderRadius: 11, flexShrink: 0,
                          background: st.bg, display: "flex", alignItems: "center", justifyContent: "center",
                        }}>
                          <span style={{ width: 12, height: 12, borderRadius: "50%", background: st.dot, display: "block" }} />
                        </div>

                        {/* Body */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <p style={{ fontSize: 14, fontWeight: 700, color: "#0f172a", margin: "0 0 5px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {req.title}
                              </p>
                              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                {req.service_name && (
                                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 600, color: "#1D4ED8" }}>
                                    <Tag style={{ width: 10, height: 10 }} />
                                    {req.service_name}
                                  </span>
                                )}
                                {req.type && (
                                  <span style={{ fontSize: 11, color: "rgba(15,23,42,0.4)", textTransform: "capitalize" }}>
                                    {req.type.replace(/_/g, " ")}
                                  </span>
                                )}
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11 }}>
                                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: prioColor }} />
                                  <span style={{ color: "rgba(15,23,42,0.45)", textTransform: "capitalize" }}>{req.priority}</span>
                                </span>
                                {req.due_date && (
                                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, color: "rgba(15,23,42,0.4)" }}>
                                    <Calendar style={{ width: 10, height: 10 }} />
                                    Due {req.due_date}
                                  </span>
                                )}
                              </div>
                              {req.description && (
                                <p style={{ fontSize: 12, color: "rgba(15,23,42,0.4)", marginTop: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 480 }}>
                                  {req.description}
                                </p>
                              )}
                            </div>

                            {/* Right side */}
                            <div style={{ flexShrink: 0, textAlign: "right", minWidth: 90 }}>
                              <span style={{
                                display: "inline-block", fontSize: 11, fontWeight: 700,
                                padding: "4px 10px", borderRadius: 7,
                                background: st.bg, color: st.text,
                              }}>
                                {st.label}
                              </span>
                              <p style={{ fontSize: 10, color: "rgba(15,23,42,0.3)", marginTop: 5, display: "flex", alignItems: "center", gap: 3, justifyContent: "flex-end" }}>
                                <Clock style={{ width: 9, height: 9 }} /> {created}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

      </div>

      <RespondModal
        task={respondTask}
        open={respondOpen}
        onClose={() => setRespondOpen(false)}
        onDone={() => { setRespondOpen(false); refreshAll() }}
      />

      <NewRequestDialog
        contracts={contracts}
        open={reqOpen}
        onClose={() => setReqOpen(false)}
        onDone={() => { setReqOpen(false); loadRequests(); refreshAll() }}
      />
    </div>
  )
}

'@

# ── Stitch and write ──────────────────────────────────────────────────────────
$final = $keep_top + "`n" + $page + "`n" + $keep_bottom
[System.IO.File]::WriteAllText($path, $final, (New-Object System.Text.UTF8Encoding $false))
Write-Host "Done. Lines: $(([System.IO.File]::ReadAllLines($path, [System.Text.Encoding]::UTF8)).Count)"
