"use client"

import React, { useEffect, useState, useCallback } from "react"
import { Loader2, Settings, Users, UserPlus, Trash2, AlertCircle, CheckCircle2, Crown, Copy, Eye, EyeOff, ShieldCheck } from "lucide-react"
import { useClientPortal } from "@/contexts/client-portal-context"
import { portalApi, type PortalUser } from "@/lib/portal-api"
import { appConfirm } from "@/lib/app-dialog"

// ─── Palette ──────────────────────────────────────────────────────────────────
const P = {
  bg:          "#F8FAFC",
  surface:     "#FFFFFF",
  surfaceHov:  "#F1F5F9",
  border:      "rgba(0,0,0,0.07)",
  borderBright:"rgba(0,0,0,0.13)",
  purple:      "#1D4ED8",
  purpleDim:   "rgba(29,78,216,0.7)",
  purpleFaint: "rgba(29,78,216,0.08)",
  purpleSoft:  "rgba(29,78,216,0.12)",
  fg:          "#0F172A",
  fgDim:       "rgba(15,23,42,0.55)",
  fgFaint:     "rgba(15,23,42,0.25)",
}

interface AddResult {
  name: string
  email: string
  plain_password: string
}

export default function SettingsPage() {
  const { client } = useClientPortal()
  const [users,   setUsers]   = useState<PortalUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)

  const [form,       setForm]       = useState({ name: "", email: "", password: "" })
  const [adding,     setAdding]     = useState(false)
  const [addError,   setAddError]   = useState<string | null>(null)
  const [addResult,  setAddResult]  = useState<AddResult | null>(null)
  const [showPw,     setShowPw]     = useState(false)
  const [copied,     setCopied]     = useState(false)
  const [removingId, setRemovingId] = useState<number | null>(null)

  const loadUsers = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await portalApi.getPortalUsers()
      setUsers(res?.users ?? res ?? [])
    } catch {
      setError("Failed to load portal users.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadUsers() }, [loadUsers])

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault()
    setAdding(true); setAddError(null); setAddResult(null)
    try {
      const res = await portalApi.addPortalUser(form.name, form.email, form.password)
      if (res?.success) {
        setAddResult({ name: form.name, email: form.email, plain_password: res.plain_password ?? form.password })
        setForm({ name: "", email: "", password: "" })
        loadUsers()
      } else {
        setAddError(res?.message ?? "Failed to add user.")
      }
    } catch (err: unknown) {
      setAddError((err as Error)?.message ?? "Failed to add user.")
    } finally {
      setAdding(false)
    }
  }

  async function handleRemove(id: number) {
    if (!(await appConfirm("Remove this portal user's access? They will no longer be able to log in."))) return
    setRemovingId(id)
    try {
      await portalApi.removePortalUser(id)
      loadUsers()
    } catch {
      // silent
    } finally {
      setRemovingId(null)
    }
  }

  function copyPassword(pw: string) {
    navigator.clipboard.writeText(pw).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }

  return (
    <div style={{ backgroundColor: P.bg, minHeight: "100%", fontFamily: "inherit" }}>

      {/* Header */}
      <div style={{ padding: "32px 32px 24px", borderBottom: `1px solid ${P.border}` }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: P.purpleDim, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6 }}>
          Client Portal
        </p>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: P.fg, margin: 0, letterSpacing: "-0.01em", display: "flex", alignItems: "center", gap: 10 }}>
          <Settings style={{ width: 20, height: 20, color: P.purple }} />
          Settings
        </h1>
        <p style={{ fontSize: 13, color: P.fgDim, marginTop: 4 }}>Manage your portal access and account details.</p>
      </div>

      <div style={{ padding: "24px 32px", display: "flex", flexDirection: "column", gap: 20 }}>

        {/* Company info */}
        {client && (
          <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 16, overflow: "hidden", boxShadow: "0 1px 6px rgba(109,40,217,0.06)" }}>
            <div style={{ padding: "14px 24px", borderBottom: `1px solid ${P.border}`, background: P.purpleFaint, display: "flex", alignItems: "center", gap: 8 }}>
              <Users style={{ width: 15, height: 15, color: P.purple }} />
              <span style={{ fontSize: 13, fontWeight: 600, color: P.fg }}>Company Information</span>
            </div>
            <div style={{ padding: "20px 24px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              {([
                ["Company", client.company_name],
                ["Email",   client.email],
              ] as [string, string][]).map(([label, val]) => (
                <div key={label} style={{ background: P.purpleFaint, borderRadius: 12, padding: "14px 18px" }}>
                  <p style={{ fontSize: 10, fontWeight: 700, color: P.fgFaint, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 4 }}>{label}</p>
                  <p style={{ fontSize: 14, fontWeight: 500, color: P.fg }}>{val ?? "—"}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Portal users */}
        <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 16, overflow: "hidden", boxShadow: "0 1px 6px rgba(109,40,217,0.06)" }}>
          <div style={{ padding: "14px 24px", borderBottom: `1px solid ${P.border}`, background: P.purpleFaint, display: "flex", alignItems: "center", gap: 8 }}>
            <Users style={{ width: 15, height: 15, color: P.purple }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: P.fg }}>
              Portal Users
              {client?.company_name && (
                <span style={{ fontSize: 11, fontWeight: 400, color: P.fgDim, marginLeft: 6 }}>— {client.company_name}</span>
              )}
            </span>
          </div>

          {loading ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 0" }}>
              <Loader2 className="animate-spin" style={{ width: 24, height: 24, color: P.purple }} />
            </div>
          ) : error ? (
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "20px 24px", color: "#b91c1c", fontSize: 13 }}>
              <AlertCircle style={{ width: 16, height: 16 }} /> {error}
            </div>
          ) : users.length === 0 ? (
            <p style={{ fontSize: 13, color: P.fgDim, padding: "24px 24px", textAlign: "center" }}>No portal users found.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              {users.map((u, i) => (
                <div
                  key={u.id}
                  style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 24px",
                    borderBottom: i < users.length - 1 ? `1px solid ${P.border}` : "none" }}
                >
                  {/* Avatar */}
                  <div style={{ width: 40, height: 40, borderRadius: "50%", background: "linear-gradient(135deg,#60a5fa,#1d4ed8)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: "#fff" }}>
                      {(u.name ?? u.email)[0].toUpperCase()}
                    </span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 14, fontWeight: 600, color: P.fg, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {u.name ?? "Unnamed"}
                      </span>
                      {u.is_primary ? (
                        <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 99, background: "rgba(245,158,11,0.1)", color: "#b45309" }}>
                          <Crown style={{ width: 10, height: 10 }} /> Primary
                        </span>
                      ) : (
                        <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 99, background: "rgba(29,78,216,0.08)", color: P.purple }}>
                          <ShieldCheck style={{ width: 10, height: 10 }} /> Portal Only
                        </span>
                      )}
                    </div>
                    <p style={{ fontSize: 12, color: P.fgDim, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.email}</p>
                  </div>
                  {!u.is_primary && (
                    <button
                      onClick={() => handleRemove(u.id)}
                      disabled={removingId === u.id}
                      style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 32, height: 32, borderRadius: 8,
                        background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.15)", color: "#ef4444", cursor: "pointer",
                        transition: "background .15s", flexShrink: 0 }}
                    >
                      {removingId === u.id
                        ? <Loader2 className="animate-spin" style={{ width: 14, height: 14 }} />
                        : <Trash2 style={{ width: 14, height: 14 }} />}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add user form */}
        <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 16, overflow: "hidden", boxShadow: "0 1px 6px rgba(109,40,217,0.06)" }}>
          <div style={{ padding: "14px 24px", borderBottom: `1px solid ${P.border}`, background: P.purpleFaint, display: "flex", alignItems: "center", gap: 8 }}>
            <UserPlus style={{ width: 15, height: 15, color: P.purple }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: P.fg }}>Add Portal User</span>
            {client?.company_name && (
              <span style={{ fontSize: 11, fontWeight: 400, color: P.fgDim }}>— Access scoped to {client.company_name}</span>
            )}
          </div>
          <form onSubmit={handleAddUser} style={{ padding: "24px", display: "flex", flexDirection: "column", gap: 16 }}>

            {/* Info note */}
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 14px", borderRadius: 10, background: "rgba(29,78,216,0.05)", border: "1px solid rgba(29,78,216,0.12)", fontSize: 12, color: P.fgDim, lineHeight: 1.6 }}>
              <ShieldCheck style={{ width: 14, height: 14, color: P.purple, flexShrink: 0, marginTop: 1 }} />
              <span>
                New users will be created with <strong>portal-only access</strong> under{" "}
                <strong>{client?.company_name ?? "your company"}</strong>. They can log in at the client portal but cannot access the admin system.
              </span>
            </div>

            {/* Success: show credentials */}
            {addResult && (
              <div style={{ borderRadius: 12, background: "rgba(5,150,105,0.06)", border: "1px solid rgba(5,150,105,0.2)", overflow: "hidden" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", borderBottom: "1px solid rgba(5,150,105,0.15)", background: "rgba(5,150,105,0.04)" }}>
                  <CheckCircle2 style={{ width: 14, height: 14, color: "#059669", flexShrink: 0 }} />
                  <span style={{ fontSize: 13, fontWeight: 600, color: "#065f46" }}>
                    {addResult.name} added to {client?.company_name ?? "your portal"}
                  </span>
                </div>
                <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
                  <p style={{ fontSize: 11, color: P.fgDim, margin: 0 }}>Share these login credentials with the user. The password cannot be retrieved again.</p>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <code style={{ flex: 1, background: P.bg, border: `1px solid ${P.border}`, borderRadius: 8, padding: "8px 12px", fontSize: 13, color: P.fg, display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between" }}>
                      <span style={{ color: P.fgDim, fontSize: 11 }}>Email</span>
                      <span style={{ fontWeight: 600 }}>{addResult.email}</span>
                    </code>
                    <code style={{ flex: 1, background: P.bg, border: `1px solid ${P.border}`, borderRadius: 8, padding: "8px 12px", fontSize: 13, color: P.fg, display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between" }}>
                      <span style={{ color: P.fgDim, fontSize: 11 }}>Password</span>
                      <span style={{ fontWeight: 600, letterSpacing: 1 }}>{showPw ? addResult.plain_password : "••••••••"}</span>
                    </code>
                    <button type="button" onClick={() => setShowPw(p => !p)} style={{ width: 34, height: 34, borderRadius: 8, border: `1px solid ${P.border}`, background: P.surface, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      {showPw ? <EyeOff style={{ width: 14, height: 14, color: P.fgDim }} /> : <Eye style={{ width: 14, height: 14, color: P.fgDim }} />}
                    </button>
                    <button type="button" onClick={() => copyPassword(addResult.plain_password)} style={{ width: 34, height: 34, borderRadius: 8, border: `1px solid ${P.border}`, background: copied ? "rgba(5,150,105,0.1)" : P.surface, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <Copy style={{ width: 14, height: 14, color: copied ? "#059669" : P.fgDim }} />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {addError && (
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.15)", borderRadius: 10, fontSize: 13, color: "#b91c1c" }}>
                <AlertCircle style={{ width: 16, height: 16, flexShrink: 0 }} /> {addError}
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
              {([
                ["name",     "Name",     "text",     "Full name"],
                ["email",    "Email",    "email",    "user@example.com"],
                ["password", "Password", "password", "Leave blank to auto-generate"],
              ] as [keyof typeof form, string, string, string][]).map(([field, label, type, placeholder]) => (
                <div key={field} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: P.fgDim, letterSpacing: "0.04em" }}>
                    {label}{field !== "password" && <span style={{ color: "#ef4444", marginLeft: 2 }}>*</span>}
                  </label>
                  <input
                    type={type}
                    placeholder={placeholder}
                    value={form[field]}
                    onChange={e => setForm(f => ({ ...f, [field]: e.target.value }))}
                    required={field !== "password"}
                    style={{ fontSize: 13, padding: "9px 12px", borderRadius: 10, border: `1px solid ${P.border}`, background: P.bg, color: P.fg, outline: "none", transition: "border .15s" }}
                    onFocus={e => { e.currentTarget.style.borderColor = P.purple }}
                    onBlur= {e => { e.currentTarget.style.borderColor = P.border }}
                  />
                </div>
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="submit"
                disabled={adding}
                style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 24px", borderRadius: 10, background: "linear-gradient(135deg,#60a5fa,#1d4ed8)", color: "#fff", fontSize: 13, fontWeight: 600, border: "none", cursor: adding ? "not-allowed" : "pointer", opacity: adding ? 0.7 : 1, transition: "opacity .15s" }}
              >
                {adding ? <Loader2 className="animate-spin" style={{ width: 15, height: 15 }} /> : <UserPlus style={{ width: 15, height: 15 }} />}
                {adding ? "Adding…" : "Add User"}
              </button>
            </div>
          </form>
        </div>

      </div>
    </div>
  )
}

