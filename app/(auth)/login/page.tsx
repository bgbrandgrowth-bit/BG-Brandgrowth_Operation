"use client"

// ── Theme tokens ──────────────────────────────────────────────────────────────
function buildTheme(dark: boolean) {
  return dark
    ? {
        pageBg:         "#0F0720",
        rightBg:        "#0F0720",
        cardBg:         "rgba(255,255,255,0.04)",
        cardBorder:     "1px solid rgba(255,255,255,0.10)",
        cardTitle:      "text-white",
        cardDesc:       { color: "rgba(255,255,255,0.50)" } as React.CSSProperties,
        socialBtn:      { background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)", color: "white" } as React.CSSProperties,
        dividerLine:    { borderTop: "1px solid rgba(255,255,255,0.10)" } as React.CSSProperties,
        dividerSpan:    { background: "transparent", padding: "0 8px", color: "rgba(255,255,255,0.35)" } as React.CSSProperties,
        label:          { color: "rgba(255,255,255,0.75)" } as React.CSSProperties,
        iconColor:      { color: "rgba(255,255,255,0.35)" } as React.CSSProperties,
        input:          { background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "white" } as React.CSSProperties,
        eyeBtn:         { color: "rgba(255,255,255,0.40)" } as React.CSSProperties,
        rememberLabel:  { color: "rgba(255,255,255,0.45)" } as React.CSSProperties,
        forgotColor:    "#A855F7",
        signupText:     { color: "rgba(255,255,255,0.40)" } as React.CSSProperties,
        signupLinkColor:"#A855F7",
        demoBox:        { background: "rgba(255,255,255,0.04)", border: "1px dashed rgba(255,255,255,0.12)" } as React.CSSProperties,
        demoLabel:      { color: "rgba(255,255,255,0.40)" } as React.CSSProperties,
        demoText:       { color: "rgba(255,255,255,0.60)" } as React.CSSProperties,
        badges:         { color: "rgba(255,255,255,0.30)" } as React.CSSProperties,
        errorBox:       { background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.40)", color: "#fca5a5" } as React.CSSProperties,
        toggleBg:       "rgba(255,255,255,0.08)",
        toggleBorder:   "1px solid rgba(255,255,255,0.15)",
        toggleColor:    "rgba(255,255,255,0.60)",
        mobileTitle:    "text-white",
        mobileSubColor: { color: "rgba(255,255,255,0.45)" } as React.CSSProperties,
        inputFocus:     "focus:ring-purple-500",
        checkAccent:    "#A855F7",
      }
    : {
        pageBg:         "#EFF2FF",
        rightBg:        "#EFF2FF",
        cardBg:         "#ffffff",
        cardBorder:     "1px solid #e2e8f0",
        cardTitle:      "text-gray-900",
        cardDesc:       { color: "#64748b" } as React.CSSProperties,
        socialBtn:      { background: "#ffffff", border: "1px solid #e2e8f0", color: "#1e293b" } as React.CSSProperties,
        dividerLine:    { borderTop: "1px solid #e2e8f0" } as React.CSSProperties,
        dividerSpan:    { background: "#EFF2FF", padding: "0 8px", color: "#94a3b8" } as React.CSSProperties,
        label:          { color: "#374151" } as React.CSSProperties,
        iconColor:      { color: "#9ca3af" } as React.CSSProperties,
        input:          { background: "#ffffff", border: "1px solid #d1d5db", color: "#111827" } as React.CSSProperties,
        eyeBtn:         { color: "#6b7280" } as React.CSSProperties,
        rememberLabel:  { color: "#6b7280" } as React.CSSProperties,
        forgotColor:    "#6366f1",
        signupText:     { color: "#6b7280" } as React.CSSProperties,
        signupLinkColor:"#6366f1",
        demoBox:        { background: "#f8fafc", border: "1px dashed #cbd5e1" } as React.CSSProperties,
        demoLabel:      { color: "#94a3b8" } as React.CSSProperties,
        demoText:       { color: "#475569" } as React.CSSProperties,
        badges:         { color: "#94a3b8" } as React.CSSProperties,
        errorBox:       { background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626" } as React.CSSProperties,
        toggleBg:       "rgba(0,0,0,0.06)",
        toggleBorder:   "1px solid rgba(0,0,0,0.10)",
        toggleColor:    "#64748b",
        mobileTitle:    "text-gray-900",
        mobileSubColor: { color: "#64748b" } as React.CSSProperties,
        inputFocus:     "focus:ring-indigo-500",
        checkAccent:    "#6366f1",
      }
}

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Eye, EyeOff, Mail, Lock, Chrome, Github, Sparkles, Shield, Users, ArrowRight, Sun, Moon } from "lucide-react"
import React from "react"
import { OrbitWidgets } from "@/components/ui/orbit-widgets"
import Link from "next/link"
import { useAuth } from "@/contexts/auth-context"

export default function LoginPage() {
  const { login } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [isDark, setIsDark] = useState(true)
  const t = buildTheme(isDark)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")
    
    try {
      await login(email, password)
    } catch (err: any) {
      setError(err.message || "Login failed. Please check your credentials.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex transition-colors duration-300" style={{ backgroundColor: t.pageBg }}>
      {/* Left Side – Orbit animation panel */}
      <div
        className="hidden lg:flex lg:w-1/2 relative overflow-hidden flex-col justify-between"
        style={{ backgroundColor: "#0F0720" }}
      >
        {/* Ambient radial glows */}
        <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse at top right, rgba(168,85,247,0.12), transparent 60%)" }} />
        <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse at bottom left, rgba(236,72,153,0.10), transparent 60%)" }} />

        {/* Logo */}
        <div className="relative z-10 flex items-center gap-3 p-10 pb-0">
          <div className="h-10 w-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)" }}>
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">BG Digital Agency</h1>
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>Management Platform</p>
          </div>
        </div>

        {/* Orbit widgets */}
        <div className="relative z-10 flex-1 flex items-center justify-center px-6 py-4">
          <OrbitWidgets />
        </div>

        {/* Tagline */}
        <div className="relative z-10 px-10 pb-6">
          <p className="text-sm font-semibold" style={{ background: "linear-gradient(to right,#A855F7,#EC4899,#F97316)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            Identity · Vision · Brand Promise
          </p>
          <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.35)" }}>
            Cambodia's trusted Brand Growth Engine
          </p>
        </div>
      </div>

      {/* ── Right: Form panel ── */}
      <div className="flex-1 flex items-center justify-center p-8 relative transition-colors duration-300" style={{ backgroundColor: t.rightBg }}>

        {/* Theme toggle */}
        <button
          onClick={() => setIsDark(!isDark)}
          className="absolute top-6 right-6 w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200 hover:scale-110"
          style={{ background: t.toggleBg, border: t.toggleBorder, color: t.toggleColor }}
          title={isDark ? "Switch to light theme" : "Switch to dark theme"}
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="h-10 w-10 rounded-lg flex items-center justify-center" style={{ background: "linear-gradient(135deg,#A855F7,#EC4899)" }}>
              <Sparkles className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className={`text-xl font-bold ${t.mobileTitle}`}>BG Digital Agency</h1>
              <p className="text-xs" style={t.mobileSubColor}>Management Platform</p>
            </div>
          </div>

          <Card className="shadow-2xl transition-all duration-300" style={{ background: t.cardBg, border: t.cardBorder }}>
            <CardHeader className="space-y-1 pb-6">
              <CardTitle className={`text-2xl font-bold ${t.cardTitle}`}>Welcome back</CardTitle>
              <CardDescription className="text-base" style={t.cardDesc}>
                Sign in to your account to continue
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Social Login Buttons */}
              <div className="grid grid-cols-2 gap-3">
                <Button variant="outline" className="w-full" style={t.socialBtn}>
                  <Chrome className="mr-2 h-4 w-4" />
                  Google
                </Button>
                <Button variant="outline" className="w-full" style={t.socialBtn}>
                  <Github className="mr-2 h-4 w-4" />
                  GitHub
                </Button>
              </div>

              {/* Divider */}
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full" style={t.dividerLine}></div>
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span style={t.dividerSpan}>Or continue with</span>
                </div>
              </div>

              {/* Login Form */}
              <form onSubmit={handleLogin} className="space-y-4">
                {error && (
                  <div className="p-3 rounded-md text-sm" style={t.errorBox}>
                    {error}
                  </div>
                )}
                
                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium" style={t.label}>
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4" style={t.iconColor} />
                    <input
                      id="email"
                      type="email"
                      placeholder="you@company.com"
                      className={`w-full h-11 pl-10 pr-4 rounded-md focus:outline-none focus:ring-2 ${t.inputFocus}`}
                      style={t.input}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="password" className="text-sm font-medium" style={t.label}>
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4" style={t.iconColor} />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      className={`w-full h-11 pl-10 pr-12 rounded-md focus:outline-none focus:ring-2 ${t.inputFocus}`}
                      style={t.input}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2"
                      style={t.eyeBtn}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* Remember & Forgot */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <input
                      id="remember"
                      type="checkbox"
                      className="h-4 w-4 rounded"
                      style={{ accentColor: t.checkAccent }}
                    />
                    <label htmlFor="remember" className="ml-2 text-sm" style={t.rememberLabel}>
                      Remember me
                    </label>
                  </div>
                  <Link href="/forgot-password" className="text-sm hover:underline" style={{ color: t.forgotColor }}>
                    Forgot password?
                  </Link>
                </div>

                {/* Login Button */}
                <Button 
                  type="submit" 
                  className="w-full h-11 text-base font-medium text-white"
                  style={{ background: "linear-gradient(135deg,#A855F7,#EC4899)", border: "none" }}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                      Signing in...
                    </>
                  ) : (
                    <>
                      Sign in
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>

              {/* Demo Credentials */}
              <div className="rounded-lg p-4" style={t.demoBox}>
                <p className="text-xs font-medium mb-2" style={t.demoLabel}>Demo Credentials:</p>
                <div className="space-y-1">
                  <p className="text-xs font-mono" style={t.demoText}>Email: admin@bgdgm.com</p>
                  <p className="text-xs font-mono" style={t.demoText}>Password: password</p>
                </div>
              </div>

              {/* Sign Up Link */}
              <div className="text-center">
                <p className="text-sm" style={t.signupText}>
                  Don't have an account?{" "}
                  <Link href="/signup" className="font-medium hover:underline" style={{ color: t.signupLinkColor }}>
                    Sign up for free
                  </Link>
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Trust Badges */}
          <div className="mt-8 flex items-center justify-center gap-6 text-xs transition-colors" style={t.badges}>
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4" />
              <span>SSL Encrypted</span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span>1000+ Teams</span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              <span>SOC 2 Certified</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
