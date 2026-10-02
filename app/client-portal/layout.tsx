"use client"

import React, { useEffect, useState, useRef, useCallback } from "react"
import { usePathname } from "next/navigation"
import Link from "next/link"
import {
  Loader2, TrendingUp, LayoutDashboard, FolderKanban, BarChart3,
  FileCheck2, Receipt, Settings, LogOut, Menu,
  AlertCircle, Send, Bell, X, CheckCircle2, FileText,
} from "lucide-react"
import { FloatingVision, FloatingMission, FloatingPromise } from "@/components/ui/orbit-widgets"
import { ClientPortalProvider, useClientPortal, type PortalNotification } from "@/contexts/client-portal-context"
import { portalApi, setPortalToken } from "@/lib/portal-api"

// ─── Login page CSS ───────────────────────────────────────────────────────────
const LOGIN_PAGE_CSS = `
  @keyframes lp-beam-h {
    0%{transform:translateX(-110%);opacity:0} 15%{opacity:1} 85%{opacity:1} 100%{transform:translateX(110vw);opacity:0}
  }
  @keyframes lp-beam-v {
    0%{transform:translateY(-110%);opacity:0} 15%{opacity:1} 85%{opacity:1} 100%{transform:translateY(110vh);opacity:0}
  }
  @keyframes lp-dot-ping {
    0%,100%{transform:scale(1);opacity:1} 50%{transform:scale(2);opacity:0.3}
  }
  @keyframes lp-card-in {
    from{opacity:0;transform:translateY(22px) scale(0.97)} to{opacity:1;transform:translateY(0) scale(1)}
  }
  @keyframes lp-card-glow {
    0%,100%{box-shadow:0 0 50px rgba(29,78,216,0.10),0 24px 60px rgba(0,0,0,0.55)}
    50%{box-shadow:0 0 80px rgba(168,85,247,0.13),0 24px 60px rgba(0,0,0,0.55)}
  }
  .lp-beam-h{animation:lp-beam-h 11s ease-in-out infinite}
  .lp-beam-v{animation:lp-beam-v 16s ease-in-out infinite 5s}
  .lp-dot-ping{animation:lp-dot-ping 2s ease-in-out infinite}
  .lp-card-in{animation:lp-card-in 0.55s cubic-bezier(.16,1,.3,1) both}
  .lp-card-glow{animation:lp-card-glow 5s ease-in-out infinite}
`

// ─── Login View ───────────────────────────────────────────────────────────────
function LoginView() {
  const { login } = useClientPortal()
  const [mode, setMode] = useState<"password" | "token">("password")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [token, setToken] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true); setError(null)
    try {
      if (mode === "token") {
        // Magic-link token login — call portal auth directly
        const res = await portalApi.auth({ token: token.trim() })
        const tok = res?.access_token ?? res?.token
        if (tok) {
          setPortalToken(tok)
          window.location.reload()
        } else {
          setError(res?.message ?? "Invalid or expired token.")
        }
      } else {
        const result = await login(email.trim(), password)
        if (!result.success) setError(result.error ?? "Invalid credentials.")
      }
    } catch {
      setError("Connection failed. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: LOGIN_PAGE_CSS }} />

      {/* ── FULL-SCREEN STAGE ─────────────────────────────────────────────── */}
      <div style={{ position: "relative", minHeight: "100vh", overflow: "hidden", background: "linear-gradient(135deg,#06091A 0%,#0A0F26 50%,#060916 100%)", fontFamily: "Inter,sans-serif" }}>

        {/* ── Atmosphere glows ─────────────────────────────────────────── */}
        <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 0 }}>
          <div style={{ position: "absolute", top: "-10%", left: "-5%", width: 600, height: 600, borderRadius: "50%", background: "radial-gradient(circle,rgba(168,85,247,0.13) 0%,transparent 60%)" }} />
          <div style={{ position: "absolute", bottom: "-12%", right: "-6%", width: 560, height: 560, borderRadius: "50%", background: "radial-gradient(circle,rgba(236,72,153,0.10) 0%,transparent 60%)" }} />
          <div style={{ position: "absolute", top: "38%", left: "38%", width: 380, height: 380, borderRadius: "50%", background: "radial-gradient(circle,rgba(29,78,216,0.07) 0%,transparent 65%)" }} />
          {/* dot grid */}
          <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.04 }}>
            <defs><pattern id="dp" width="40" height="40" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="white" /></pattern></defs>
            <rect width="100%" height="100%" fill="url(#dp)" />
          </svg>
          {/* sweeping beams */}
          <div className="lp-beam-h" style={{ position: "absolute", top: "32%", left: 0, width: "55%", height: 1.5, background: "linear-gradient(90deg,transparent,rgba(168,85,247,0.5),rgba(59,130,246,0.25),transparent)", filter: "blur(0.5px)" }} />
          <div className="lp-beam-v" style={{ position: "absolute", top: 0, left: "60%", width: 1.5, height: "55%", background: "linear-gradient(180deg,transparent,rgba(236,72,153,0.4),rgba(168,85,247,0.15),transparent)", filter: "blur(0.5px)" }} />
        </div>

        {/* ── Top nav bar ──────────────────────────────────────────────── */}
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 40, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 32px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 38, height: 38, borderRadius: 12, background: "linear-gradient(135deg,rgba(168,85,247,0.3),rgba(59,130,246,0.2))", border: "1px solid rgba(168,85,247,0.3)", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(10px)" }}>
              <TrendingUp size={17} style={{ color: "#ffffff" }} />
            </div>
            <div>
              <p style={{ margin: 0, fontWeight: 800, fontSize: "0.9rem", color: "#ffffff", letterSpacing: "-0.01em" }}>BG Operations</p>
              <p style={{ margin: 0, fontSize: "0.58rem", color: "rgba(255,255,255,0.3)", letterSpacing: "0.1em", textTransform: "uppercase" }}>Client Portal</p>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 13px", borderRadius: 50, background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.2)", backdropFilter: "blur(10px)" }}>
            <div className="lp-dot-ping" style={{ width: 6, height: 6, borderRadius: "50%", background: "#10B981" }} />
            <span style={{ fontSize: "0.6rem", fontWeight: 700, color: "#10B981", letterSpacing: "0.1em" }}>LIVE</span>
          </div>
        </div>

        {/* ── Floating orbit widgets (absolute, around the card) ────────── */}
        {/* Vision — top-left */}
        <div style={{ position: "absolute", top: "8%", left: "2%", zIndex: 2, pointerEvents: "none", opacity: 0.82, transform: "scale(0.78)", transformOrigin: "top left" }}>
          <FloatingVision />
        </div>
        {/* Mission — bottom-right */}
        <div style={{ position: "absolute", bottom: "4%", right: "1%", zIndex: 2, pointerEvents: "none", opacity: 0.78, transform: "scale(0.76)", transformOrigin: "bottom right" }}>
          <FloatingMission />
        </div>
        {/* Brand Promise — top-right */}
        <div style={{ position: "absolute", top: "6%", right: "3%", zIndex: 2, pointerEvents: "none", opacity: 0.65, transform: "scale(0.68)", transformOrigin: "top right" }}>
          <FloatingPromise />
        </div>
        {/* Vision ghost — bottom-left (extra depth) */}
        <div style={{ position: "absolute", bottom: "2%", left: "0%", zIndex: 1, pointerEvents: "none", opacity: 0.28, transform: "scale(0.6)", transformOrigin: "bottom left" }}>
          <FloatingMission className="ow-wander1" />
        </div>

        {/* ── CENTER: headline + card ───────────────────────────────────── */}
        <div style={{ position: "relative", zIndex: 20, minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "90px 20px 60px" }}>

          {/* Headline */}
          <div style={{ textAlign: "center", marginBottom: 24 }}>
            <h1 style={{ margin: 0, fontWeight: 900, fontSize: "clamp(1.6rem,3vw,2.6rem)", lineHeight: 1.1, letterSpacing: "-0.03em", color: "#ffffff" }}>
              BG&apos;s{" "}
              <span style={{ background: "linear-gradient(90deg,#A855F7,#EC4899,#F97316)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Client</span>
              {" "}<span style={{ color: "rgba(255,255,255,0.35)" }}>Portal</span>
            </h1>
            <p style={{ margin: "8px 0 0", fontSize: "0.75rem", color: "rgba(255,255,255,0.35)", letterSpacing: "0.04em" }}>Strategy · Content · Performance · Transparency</p>
          </div>

          {/* Glass card */}
          <div className="lp-card-in lp-card-glow"
            style={{ width: "100%", maxWidth: 420, background: "rgba(8,14,36,0.75)", border: "1px solid rgba(255,255,255,0.09)", borderRadius: 24, padding: "34px 34px 28px", backdropFilter: "blur(28px)", WebkitBackdropFilter: "blur(28px)" }}>

            {/* Card heading */}
            <div style={{ marginBottom: 24 }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "3px 11px 3px 7px", borderRadius: 50, background: "rgba(29,78,216,0.13)", border: "1px solid rgba(29,78,216,0.25)", marginBottom: 12 }}>
                <div style={{ width: 17, height: 17, borderRadius: "50%", background: "rgba(29,78,216,0.28)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <TrendingUp size={9} style={{ color: "#60A5FA" }} />
                </div>
                <span style={{ fontSize: "0.6rem", fontWeight: 700, color: "#60A5FA", letterSpacing: "0.1em", textTransform: "uppercase" }}>Client Access</span>
              </div>
              <h2 style={{ margin: 0, fontWeight: 800, fontSize: "1.45rem", letterSpacing: "-0.02em", color: "#F1F5F9" }}>Welcome back</h2>
              <p style={{ margin: "5px 0 0", fontSize: "0.78rem", color: "rgba(241,245,249,0.4)" }}>Sign in to access your project portal</p>
            </div>

            {/* Mode toggle */}
            <div style={{ display: "flex", gap: 3, padding: 4, borderRadius: 13, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.07)", marginBottom: 20 }}>
              {(["password", "token"] as const).map(m => (
                <button key={m} onClick={() => { setMode(m); setError(null) }}
                  style={{
                    flex: 1, padding: "8px 0", fontSize: "0.75rem", fontWeight: 700, borderRadius: 9, border: "none", cursor: "pointer", transition: "all 0.18s",
                    ...(mode === m
                      ? { background: "linear-gradient(135deg,#1D4ED8,#1E3A8A)", color: "#ffffff", boxShadow: "0 2px 12px rgba(29,78,216,0.45)" }
                      : { background: "transparent", color: "rgba(241,245,249,0.32)" })
                  }}>
                  {m === "password" ? "Email & Password" : "Access Token"}
                </button>
              ))}
            </div>

            {/* Error */}
            {error && (
              <div style={{ display: "flex", alignItems: "flex-start", gap: 9, padding: "10px 13px", borderRadius: 11, background: "rgba(239,68,68,0.09)", border: "1px solid rgba(239,68,68,0.22)", color: "#FCA5A5", fontSize: "0.77rem", marginBottom: 16 }}>
                <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} /> {error}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {mode === "password" ? (
                <>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <label style={{ fontSize: "0.68rem", fontWeight: 600, color: "rgba(241,245,249,0.45)", letterSpacing: "0.06em", textTransform: "uppercase" }}>Email address</label>
                    <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.com" autoFocus
                      style={{ width: "100%", height: 44, padding: "0 14px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: "#F1F5F9", fontSize: "0.87rem", outline: "none", boxSizing: "border-box", transition: "border-color 0.18s,background 0.18s" }}
                      onFocus={e => { e.target.style.borderColor = "rgba(29,78,216,0.65)"; e.target.style.background = "rgba(29,78,216,0.08)" }}
                      onBlur={e => { e.target.style.borderColor = "rgba(255,255,255,0.1)"; e.target.style.background = "rgba(255,255,255,0.05)" }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <label style={{ fontSize: "0.68rem", fontWeight: 600, color: "rgba(241,245,249,0.45)", letterSpacing: "0.06em", textTransform: "uppercase" }}>Password</label>
                    <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password"
                      style={{ width: "100%", height: 44, padding: "0 14px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: "#F1F5F9", fontSize: "0.87rem", outline: "none", boxSizing: "border-box", transition: "border-color 0.18s,background 0.18s" }}
                      onFocus={e => { e.target.style.borderColor = "rgba(29,78,216,0.65)"; e.target.style.background = "rgba(29,78,216,0.08)" }}
                      onBlur={e => { e.target.style.borderColor = "rgba(255,255,255,0.1)"; e.target.style.background = "rgba(255,255,255,0.05)" }}
                    />
                  </div>
                </>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: "0.68rem", fontWeight: 600, color: "rgba(241,245,249,0.45)", letterSpacing: "0.06em", textTransform: "uppercase" }}>Access Token</label>
                  <input value={token} onChange={e => setToken(e.target.value)} placeholder="Paste your token here" autoFocus
                    style={{ width: "100%", height: 44, padding: "0 14px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: "#F1F5F9", fontSize: "0.82rem", fontFamily: "monospace", outline: "none", boxSizing: "border-box", transition: "border-color 0.18s,background 0.18s" }}
                    onFocus={e => { e.target.style.borderColor = "rgba(29,78,216,0.65)"; e.target.style.background = "rgba(29,78,216,0.08)" }}
                    onBlur={e => { e.target.style.borderColor = "rgba(255,255,255,0.1)"; e.target.style.background = "rgba(255,255,255,0.05)" }}
                  />
                  <p style={{ margin: 0, fontSize: "0.67rem", color: "rgba(241,245,249,0.28)", lineHeight: 1.5 }}>Token provided by your account manager via email or Telegram</p>
                </div>
              )}

              <button type="submit"
                disabled={loading || (mode === "password" ? !email.trim() || !password.trim() : !token.trim())}
                style={{ width: "100%", height: 46, borderRadius: 13, border: "none", cursor: loading ? "not-allowed" : "pointer", fontWeight: 700, fontSize: "0.9rem", color: "#ffffff", background: "linear-gradient(135deg,#1D4ED8,#1E3A8A)", boxShadow: "0 4px 20px rgba(29,78,216,0.35)", opacity: (loading || (mode === "password" ? !email.trim() || !password.trim() : !token.trim())) ? 0.5 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, transition: "opacity 0.18s", marginTop: 2 }}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><TrendingUp size={14} /> Sign in to portal</>}
              </button>
            </form>

            {process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME && (
              <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid rgba(255,255,255,0.07)", textAlign: "center" }}>
                <a href={`https://t.me/${process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME}`} target="_blank" rel="noopener noreferrer"
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.75rem", color: "rgba(168,85,247,0.65)", textDecoration: "none" }}>
                  <Send size={12} /> Access via Telegram bot
                </a>
              </div>
            )}

            {/* Footer dots */}
            <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }}>
              {[{ c: "#A855F7", l: "Vision" }, { c: "#EC4899", l: "Mission" }, { c: "#F97316", l: "Promise" }].map(({ c, l }) => (
                <div key={l} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <div style={{ width: 5, height: 5, borderRadius: "50%", background: c, opacity: 0.65 }} />
                  <span style={{ fontSize: "0.6rem", fontWeight: 600, color: "rgba(241,245,249,0.22)", letterSpacing: "0.05em" }}>{l}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Tagline below card */}
          <p style={{ marginTop: 18, fontSize: "0.67rem", fontWeight: 600, background: "linear-gradient(90deg,#A855F7,#EC4899,#F97316)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", letterSpacing: "0.04em" }}>
            Your content. Always on track.
          </p>
        </div>
      </div>
    </>
  )
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { label: "Dashboard", href: "/client-portal/dashboard", icon: LayoutDashboard },
  { label: "Requests", href: "/client-portal/requests", icon: FolderKanban },
  { label: "Contracts", href: "/client-portal/contracts", icon: FileText },
  { label: "Reports", href: "/client-portal/reports", icon: BarChart3 },
  { label: "Packages", href: "/client-portal/purchase", icon: FileCheck2 },
  { label: "Billing", href: "/client-portal/billing", icon: Receipt },
  { label: "Settings", href: "/client-portal/settings", icon: Settings },
]

// ─── Sidebar styles — deep navy ──────────────────────────────────────────────
const SB = {
  aside: {
    background: "linear-gradient(180deg, #1E3A8A 0%, #1E40AF 100%)",
    borderRight: "none",
    boxShadow: "4px 0 24px rgba(0,0,0,0.2)",
  } as React.CSSProperties,
  logo: {
    borderBottom: "1px solid rgba(255,255,255,0.1)",
    background: "rgba(0,0,0,0.1)",
  } as React.CSSProperties,
  logoBtn: {
    background: "rgba(255,255,255,0.15)",
    boxShadow: "0 4px 14px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.2)",
  } as React.CSSProperties,
  logoText: {
    fontSize: 15, fontWeight: 700, color: "#ffffff",
  } as React.CSSProperties,
  navItemBase: {
    display: "flex", alignItems: "center", gap: 10,
    borderRadius: 12, padding: "9px 10px",
    textDecoration: "none", transition: "all 0.18s ease",
    fontSize: 13, fontWeight: 500,
    color: "rgba(255,255,255,0.55)",
  } as React.CSSProperties,
  navItemHover: {
    background: "rgba(255,255,255,0.1)",
    color: "#ffffff",
  } as React.CSSProperties,
  navItemActive: {
    background: "rgba(255,255,255,0.2)",
    color: "#ffffff",
    fontWeight: 600,
    boxShadow: "0 2px 12px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.15)",
  } as React.CSSProperties,
  divider: {
    borderTop: "1px solid rgba(255,255,255,0.1)",
    background: "rgba(0,0,0,0.08)",
  } as React.CSSProperties,
  bottomBtn: {
    display: "flex", alignItems: "center", gap: 10,
    width: "100%", borderRadius: 12, padding: "9px 10px",
    fontSize: 13, fontWeight: 500, border: "none", cursor: "pointer",
    background: "transparent", color: "rgba(255,255,255,0.4)",
    transition: "all 0.18s ease",
  } as React.CSSProperties,
}

// ─── Toast notifications ──────────────────────────────────────────
const TOAST_CSS = `
  @keyframes portal-toast-in {
    from { transform: translateX(calc(100% + 24px)); opacity: 0; }
    to   { transform: translateX(0); opacity: 1; }
  }
  @keyframes portal-toast-out {
    from { transform: translateX(0); opacity: 1; max-height: 100px; margin-bottom: 8px; }
    to   { transform: translateX(calc(100% + 24px)); opacity: 0; max-height: 0; margin-bottom: 0; }
  }
  .portal-toast-enter { animation: portal-toast-in 0.32s cubic-bezier(0.16,1,0.3,1) both; }
  .portal-toast-exit  { animation: portal-toast-out 0.24s ease-in forwards; }
  @keyframes portal-progress {
    from { width: 100%; }
    to   { width: 0%; }
  }
  .portal-progress { animation: portal-progress 5s linear forwards; }
`

function ToastContainer() {
  const { notifications, markRead } = useClientPortal()
  const [toasts, setToasts] = useState<PortalNotification[]>([])
  const [exiting, setExiting] = useState<Set<string>>(new Set())
  const shownRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    const fresh = notifications.filter(n => !shownRef.current.has(n.id))
    if (fresh.length === 0) return
    fresh.forEach(n => shownRef.current.add(n.id))
    setToasts(prev => [...fresh, ...prev].slice(0, 4))
    fresh.forEach(n => {
      setTimeout(() => dismiss(n.id, false), 5000)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifications])

  const dismiss = (id: string, markAsRead = true) => {
    setExiting(prev => new Set([...prev, id]))
    setTimeout(() => {
      if (markAsRead) {
        markRead(id)
      }
      setToasts(prev => prev.filter(t => t.id !== id))
      setExiting(prev => { const s = new Set(prev); s.delete(id); return s })
    }, 240)
  }

  if (toasts.length === 0) return null

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: TOAST_CSS }} />
      <div style={{ position: "fixed", top: 16, right: 16, zIndex: 9999, display: "flex", flexDirection: "column", gap: 0, pointerEvents: "none", width: 320 }}>
        {toasts.map(n => {
          const meta = TYPE_META[n.type] ?? TYPE_META.project
          const Icon = meta.icon
          const isOut = exiting.has(n.id)
          return (
            <div
              key={n.id}
              className={isOut ? "portal-toast-exit" : "portal-toast-enter"}
              style={{ pointerEvents: "auto", marginBottom: 8, borderRadius: 12, background: "#fff", boxShadow: "0 8px 32px rgba(0,0,0,0.14), 0 2px 8px rgba(0,0,0,0.06)", border: "1px solid rgba(0,0,0,0.07)", overflow: "hidden" }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "12px 12px 10px 12px", borderLeft: `4px solid ${meta.color}` }}>
                <div style={{ width: 28, height: 28, borderRadius: 8, background: meta.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>
                  <Icon style={{ width: 12, height: 12, color: meta.color }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 12, fontWeight: 700, color: "#0F172A", margin: 0, lineHeight: 1.4 }}>{n.title}</p>
                  <p style={{ fontSize: 11, color: "rgba(15,23,42,0.6)", margin: "3px 0 0", lineHeight: 1.4 }}>{n.body}</p>
                </div>
                <button
                  onClick={() => dismiss(n.id, true)}
                  style={{ flexShrink: 0, width: 20, height: 20, borderRadius: 6, background: "rgba(15,23,42,0.06)", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", marginTop: 1 }}
                >
                  <X style={{ width: 10, height: 10, color: "rgba(15,23,42,0.45)" }} />
                </button>
              </div>
              {/* Countdown progress bar */}
              {!isOut && <div style={{ height: 2, background: "rgba(0,0,0,0.06)" }}><div className="portal-progress" style={{ height: "100%", background: meta.color, opacity: 0.5 }} /></div>}
            </div>
          )
        })}
      </div>
    </>
  )
}

// ─── Notification Bell ───────────────────────────────────────────────────────
const TYPE_META: Record<PortalNotification["type"], { icon: React.ElementType; bg: string; color: string }> = {
  project: { icon: FolderKanban, bg: "rgba(29,78,216,0.1)", color: "#1D4ED8" },
  billing: { icon: Receipt, bg: "rgba(245,158,11,0.1)", color: "#b45309" },
  contract: { icon: FileCheck2, bg: "rgba(16,185,129,0.1)", color: "#059669" }, request: { icon: Send, bg: "rgba(139,92,246,0.1)", color: "#7c3aed" },
}

function relTime(ts: number) {
  const diff = Date.now() - ts
  if (diff < 60_000) return "just now"
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

function NotificationBell({ collapsed }: { collapsed: boolean }) {
  const { notifications, unreadCount, markRead, markAllRead } = useClientPortal()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  // Close on outside click
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [open])

  return (
    <div ref={wrapRef} style={{ position: "relative" }}>
      {/* Bell button */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          ...SB.bottomBtn,
          justifyContent: collapsed ? "center" : "flex-start",
          ...(open ? { background: "rgba(255,255,255,0.15)", color: "#fff" } : {}),
        }}
        onMouseEnter={e => { if (!open) (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.1)" }}
        onMouseLeave={e => { if (!open) (e.currentTarget as HTMLElement).style.background = "transparent" }}
      >
        <div style={{ position: "relative", flexShrink: 0 }}>
          <Bell style={{ width: 16, height: 16, color: open ? "#fff" : "rgba(219,234,254,0.55)" }} />
          {unreadCount > 0 && (
            <span style={{
              position: "absolute", top: -5, right: -5,
              background: "#ef4444", color: "white",
              fontSize: 9, fontWeight: 800, lineHeight: 1,
              borderRadius: "50%", width: 14, height: 14,
              display: "flex", alignItems: "center", justifyContent: "center",
              border: "1.5px solid #1E40AF",
            }}>
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </div>
        {!collapsed && <span style={{ fontSize: 13, fontWeight: 500, color: open ? "#fff" : "rgba(255,255,255,0.55)" }}>Notifications</span>}
        {!collapsed && unreadCount > 0 && (
          <span style={{ marginLeft: "auto", background: "#ef4444", color: "white", fontSize: 10, fontWeight: 700, borderRadius: 99, padding: "1px 6px", lineHeight: 1.5 }}>
            {unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div style={{
          position: "fixed",
          bottom: 12,
          left: collapsed ? 68 : 208,
          width: 330,
          maxHeight: 440,
          background: "#ffffff",
          borderRadius: 16,
          boxShadow: "0 8px 40px rgba(0,0,0,0.18), 0 2px 10px rgba(0,0,0,0.08)",
          border: "1px solid rgba(0,0,0,0.08)",
          overflow: "hidden",
          zIndex: 200,
          display: "flex",
          flexDirection: "column",
        }}>
          {/* Header */}
          <div style={{ padding: "12px 16px", borderBottom: "1px solid rgba(0,0,0,0.07)", display: "flex", alignItems: "center", justifyContent: "space-between", background: "#F8FAFC" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Bell style={{ width: 14, height: 14, color: "#1D4ED8" }} />
              <span style={{ fontWeight: 700, fontSize: 13, color: "#0F172A" }}>Notifications</span>
              {unreadCount > 0 && (
                <span style={{ background: "#1D4ED8", color: "white", fontSize: 10, fontWeight: 700, borderRadius: 99, padding: "1px 7px" }}>{unreadCount} new</span>
              )}
            </div>
            {unreadCount > 0 && (
              <button onClick={markAllRead} style={{ fontSize: 11, color: "#1D4ED8", fontWeight: 600, background: "none", border: "none", cursor: "pointer", padding: 0 }}>Mark all read</button>
            )}
          </div>

          {/* List */}
          <div style={{ overflowY: "auto", flex: 1 }}>
            {notifications.length === 0 ? (
              <div style={{ padding: "32px 20px", textAlign: "center" }}>
                <Bell style={{ width: 24, height: 24, color: "rgba(15,23,42,0.2)", margin: "0 auto 8px" }} />
                <p style={{ fontSize: 13, color: "rgba(15,23,42,0.4)", margin: 0 }}>No notifications yet</p>
                <p style={{ fontSize: 11, color: "rgba(15,23,42,0.28)", margin: "4px 0 0" }}>Updates on projects, billing &amp; contracts will appear here</p>
              </div>
            ) : (
              notifications.map(n => {
                const meta = TYPE_META[n.type]
                const Icon = meta.icon
                return (
                  <div
                    key={n.id}
                    onClick={() => markRead(n.id)}
                    style={{
                      padding: "10px 14px",
                      cursor: "pointer",
                      borderBottom: "1px solid rgba(0,0,0,0.05)",
                      background: n.read ? "transparent" : "rgba(29,78,216,0.03)",
                      display: "flex",
                      gap: 10,
                      alignItems: "flex-start",
                      transition: "background .12s",
                    }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "#F1F5F9" }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = n.read ? "transparent" : "rgba(29,78,216,0.03)" }}
                  >
                    <div style={{ width: 30, height: 30, borderRadius: 8, background: meta.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>
                      <Icon style={{ width: 13, height: 13, color: meta.color }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: 12, fontWeight: 600, color: "#0F172A", margin: 0, lineHeight: 1.4 }}>{n.title}</p>
                      <p style={{ fontSize: 11, color: "rgba(15,23,42,0.6)", margin: "2px 0 0", lineHeight: 1.4 }}>{n.body}</p>
                      <p style={{ fontSize: 10, color: "rgba(15,23,42,0.35)", margin: "4px 0 0" }}>{relTime(n.ts)}</p>
                    </div>
                    {!n.read && <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#1D4ED8", flexShrink: 0, marginTop: 5 }} />}
                  </div>
                )
              })
            )}
          </div>

          {/* Footer refresh indicator */}
          <div style={{ padding: "7px 14px", borderTop: "1px solid rgba(0,0,0,0.06)", background: "#F8FAFC", display: "flex", alignItems: "center", gap: 6 }}>
            <div className="animate-pulse" style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981", flexShrink: 0 }} />
            <span style={{ fontSize: 10, color: "rgba(15,23,42,0.4)" }}>Live · updates every 30 seconds</span>
          </div>
        </div>
      )}
    </div>
  )
}

function NavItem({ label, href, icon: Icon, collapsed, badge }: { label: string; href: string; icon: React.ElementType; collapsed: boolean; badge?: number }) {
  const pathname = usePathname()
  const active = pathname === href || (pathname?.startsWith(href + "/") ?? false)
  const [hovered, setHovered] = useState(false)

  return (
    <Link
      href={href}
      style={{
        ...SB.navItemBase,
        ...(active ? SB.navItemActive : hovered ? SB.navItemHover : {}),
        justifyContent: collapsed ? "center" : "flex-start",
        position: "relative",
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Icon wrapper with badge on collapsed mode */}
      <div style={{ position: "relative", flexShrink: 0 }}>
        <Icon style={{
          width: 17, height: 17,
          color: active ? "#ffffff" : hovered ? "#ffffff" : "rgba(255,255,255,0.5)",
          filter: active ? "drop-shadow(0 1px 3px rgba(255,255,255,0.4))" : "none",
          transition: "all 0.18s ease",
        }} />
        {collapsed && !!badge && badge > 0 && (
          <span className="animate-pulse" style={{
            position: "absolute", top: -5, right: -5,
            background: "#ef4444", color: "white",
            fontSize: 9, fontWeight: 800, lineHeight: 1,
            borderRadius: "50%", minWidth: 14, height: 14,
            display: "flex", alignItems: "center", justifyContent: "center",
            border: "1.5px solid #1E40AF", padding: "0 2px",
          }}>
            {badge > 9 ? "9+" : badge}
          </span>
        )}
      </div>
      {!collapsed && label}
      {!collapsed && !!badge && badge > 0 && (
        <span className="animate-pulse" style={{
          marginLeft: "auto",
          background: "#ef4444", color: "white",
          fontSize: 10, fontWeight: 700,
          borderRadius: 99, padding: "1px 6px", lineHeight: 1.5,
          minWidth: 18, textAlign: "center",
        }}>
          {badge > 9 ? "9+" : badge}
        </span>
      )}
    </Link>
  )
}

function PortalSidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const { client, logout, invoices, notifications } = useClientPortal()
  const [logoutHov, setLogoutHov] = useState(false)

  // Count unpaid bills for the Billing badge.
  // Include "pending" because invoice API normalizes future "sent" invoices to "pending".
  const pendingBillingCount = invoices.filter(
    inv => inv.status === "sent" || inv.status === "pending" || inv.status === "overdue"
  ).length
  const unreadBillingNotificationCount = notifications.filter(
    n => n.type === "billing" && !n.read
  ).length
  const unreadRequestNotificationCount = notifications.filter(
    n => n.type === "request" && !n.read
  ).length
  const billingBadgeCount = Math.max(pendingBillingCount, unreadBillingNotificationCount)

  return (
    <aside
      className={`${collapsed ? "w-[60px]" : "w-[200px]"} shrink-0 h-full flex flex-col transition-all duration-300`}
      style={SB.aside}
    >
      {/* Logo */}
      <div
        className={`flex items-center gap-3 px-3 py-[14px] ${collapsed ? "justify-center" : ""}`}
        style={SB.logo}
      >
        <button onClick={onToggle}
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all hover:scale-105 active:scale-95"
          style={SB.logoBtn}>
          <TrendingUp className="h-[18px] w-[18px] text-white" />
        </button>
        {!collapsed && <span style={SB.logoText}>Portal</span>}
      </div>

      {/* Nav */}
      <nav className="flex-1 p-2 overflow-y-auto" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {NAV_ITEMS.map(item => (
          <NavItem
            key={item.href}
            {...item}
            collapsed={collapsed}
            badge={
              item.href === "/client-portal/billing"
                ? billingBadgeCount
                : item.href === "/client-portal/requests"
                  ? unreadRequestNotificationCount
                  : undefined
            }
          />
        ))}
      </nav>

      {/* Bottom */}
      <div className="p-2" style={{ ...SB.divider, display: "flex", flexDirection: "column", gap: 2 }}>
        {!collapsed && client?.company_name && (
          <div style={{ padding: "6px 10px 8px", marginBottom: 2 }}>
            <p style={{ fontSize: 10, fontWeight: 700, color: "rgba(219,234,254,0.45)", letterSpacing: "0.08em", textTransform: "uppercase" }}>
              Signed in as
            </p>
            <p style={{ fontSize: 12, fontWeight: 600, color: "#e0f2fe", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {client.company_name}
            </p>
          </div>
        )}
        <NotificationBell collapsed={collapsed} />
        <button
          onClick={logout}
          style={{
            ...SB.bottomBtn,
            justifyContent: collapsed ? "center" : "flex-start",
            ...(logoutHov ? { background: "rgba(220,38,38,0.12)", color: "#fca5a5" } : {}),
          }}
          onMouseEnter={() => setLogoutHov(true)}
          onMouseLeave={() => setLogoutHov(false)}
        >
          <LogOut style={{ width: 16, height: 16, flexShrink: 0, color: logoutHov ? "#fca5a5" : "rgba(219,234,254,0.45)" }} />
          {!collapsed && "Sign Out"}
        </button>
      </div>
    </aside>
  )
}

// ─── Authenticated shell ──────────────────────────────────────────────────────
function PortalShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [mobileBellOpen, setMobileBellOpen] = useState(false)
  const { loading, error, notifications, unreadCount, markRead, markAllRead } = useClientPortal()

  return (
    <div className="flex h-screen overflow-hidden" style={{ backgroundColor: "#F8FAFC" }}>
      {/* Toast notifications — rendered over everything */}
      <ToastContainer />
      {/* Desktop sidebar */}
      <div className="hidden md:flex">
        <PortalSidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 z-50 h-full">
            <PortalSidebar collapsed={false} onToggle={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        {/* Mobile header */}
        <div className="sticky top-0 z-40 flex items-center gap-3 px-4 py-3 md:hidden" style={{ backgroundColor: "#1E3A8A", borderBottom: "1px solid rgba(0,0,0,0.15)" }}>
          <button onClick={() => setMobileOpen(true)} className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.2)" }}>
            <Menu className="h-5 w-5" style={{ color: "#ffffff" }} />
          </button>
          <span style={{ fontWeight: 700, fontSize: 15, color: "#ffffff", flex: 1 }}>Client Portal</span>
          {/* Mobile bell */}
          <button
            onClick={() => setMobileBellOpen(o => !o)}
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.2)", position: "relative" }}
          >
            <Bell className="h-4 w-4" style={{ color: "#ffffff" }} />
            {unreadCount > 0 && (
              <span style={{ position: "absolute", top: -3, right: -3, background: "#ef4444", color: "white", fontSize: 9, fontWeight: 800, borderRadius: "50%", width: 14, height: 14, display: "flex", alignItems: "center", justifyContent: "center", border: "1.5px solid #1E3A8A" }}>
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>
        </div>

        {/* Mobile notification drawer */}
        {mobileBellOpen && (
          <div className="md:hidden" style={{ background: "#ffffff", borderBottom: "1px solid rgba(0,0,0,0.08)", maxHeight: 360, overflowY: "auto" }}>
            <div style={{ padding: "10px 16px", background: "#F8FAFC", borderBottom: "1px solid rgba(0,0,0,0.07)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 700, fontSize: 13, color: "#0F172A" }}>Notifications {unreadCount > 0 && <span style={{ background: "#1D4ED8", color: "white", fontSize: 10, fontWeight: 700, borderRadius: 99, padding: "1px 7px", marginLeft: 4 }}>{unreadCount}</span>}</span>
              {unreadCount > 0 && <button onClick={markAllRead} style={{ fontSize: 11, color: "#1D4ED8", fontWeight: 600, background: "none", border: "none", cursor: "pointer" }}>Mark all read</button>}
            </div>
            {notifications.length === 0 ? (
              <div style={{ padding: "24px 16px", textAlign: "center", color: "rgba(15,23,42,0.4)", fontSize: 13 }}>No notifications yet</div>
            ) : (
              notifications.map(n => {
                const meta = TYPE_META[n.type]; const Icon = meta.icon
                return (
                  <div key={n.id} onClick={() => { markRead(n.id); setMobileBellOpen(false) }} style={{ padding: "10px 14px", borderBottom: "1px solid rgba(0,0,0,0.05)", background: n.read ? "transparent" : "rgba(29,78,216,0.03)", display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer" }}>
                    <div style={{ width: 28, height: 28, borderRadius: 8, background: meta.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <Icon style={{ width: 12, height: 12, color: meta.color }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: 12, fontWeight: 600, color: "#0F172A", margin: 0 }}>{n.title}</p>
                      <p style={{ fontSize: 11, color: "rgba(15,23,42,0.6)", margin: "2px 0 0" }}>{n.body}</p>
                    </div>
                    {!n.read && <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#1D4ED8", flexShrink: 0, marginTop: 4 }} />}
                  </div>
                )
              })
            )}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center h-[60vh]">
            <Loader2 className="h-8 w-8 animate-spin" style={{ color: "#3b82f6" }} />
          </div>
        ) : error ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "60vh", gap: 12 }}>
            <AlertCircle style={{ width: 36, height: 36, color: "#dc2626" }} />
            <p style={{ fontSize: 13, color: "rgba(10,22,40,0.5)" }}>{error}</p>
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  )
}

// ─── Inner layout ─────────────────────────────────────────────────────────────
function PortalInnerLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useClientPortal()
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => { setHydrated(true) }, [])

  if (!hydrated) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: "#3b82f6" }} />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <LoginView />
  }

  return <PortalShell>{children}</PortalShell>
}

// ─── Root layout export ───────────────────────────────────────────────────────
export default function ClientPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClientPortalProvider>
      <PortalInnerLayout>{children}</PortalInnerLayout>
    </ClientPortalProvider>
  )
}
