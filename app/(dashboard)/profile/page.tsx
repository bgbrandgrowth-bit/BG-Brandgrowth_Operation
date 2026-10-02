"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/auth-context"
import { apiClient } from "@/lib/api-client"
import { API_URL } from "@/lib/config"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  User, Mail, Phone, Camera, Lock, Eye, EyeOff,
  Check, X, Loader2, Briefcase, Building2, Calendar,
  MapPin, Fingerprint, AlertCircle, ShieldCheck, Clock, Edit2, Save,
} from "lucide-react"

// ── helpers ──────────────────────────────────────────────────────────────────

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border border-border/60 bg-muted/30 px-3.5 py-3">
      <p className="text-[11px] uppercase tracking-widest text-muted-foreground font-semibold">{label}</p>
      <p className={`text-sm font-semibold ${!value ? "text-muted-foreground" : ""}`}>{value || "—"}</p>
    </div>
  )
}

// ── page ─────────────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const { user, refreshUser } = useAuth()

  // — personal form state
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({
    name: "",
    phone: "",
    gender: "",
    date_of_birth: "",
    national_id: "",
    address: "",
    emergency_contact_name: "",
    emergency_contact_phone: "",
  })
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null)

  // — avatar state
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [savingAvatar, setSavingAvatar] = useState(false)

  // — password state
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" })
  const [showPw, setShowPw] = useState({ current: false, next: false, confirm: false })
  const [savingPw, setSavingPw] = useState(false)
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null)

  // ── sync from user ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return
    setForm({
      name:                    user.name              || "",
      phone:                   user.phone             || "",
      gender:                  user.gender            || "",
      date_of_birth:           user.date_of_birth     || "",
      national_id:             user.national_id       || "",
      address:                 user.address           || "",
      emergency_contact_name:  user.emergency_contact_name  || "",
      emergency_contact_phone: user.emergency_contact_phone || "",
    })
  }, [user])

  const cancelEdit = () => {
    if (!user) return
    setForm({
      name:                    user.name              || "",
      phone:                   user.phone             || "",
      gender:                  user.gender            || "",
      date_of_birth:           user.date_of_birth     || "",
      national_id:             user.national_id       || "",
      address:                 user.address           || "",
      emergency_contact_name:  user.emergency_contact_name  || "",
      emergency_contact_phone: user.emergency_contact_phone || "",
    })
    setEditing(false)
    setProfileMsg(null)
  }

  const set = <K extends keyof typeof form>(k: K, v: string) => setForm(f => ({ ...f, [k]: v }))

  // ── avatar ────────────────────────────────────────────────────────────────
  const handleAvatarPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarFile(file)
    const reader = new FileReader()
    reader.onloadend = () => setAvatarPreview(reader.result as string)
    reader.readAsDataURL(file)
  }

  const handleAvatarSave = async () => {
    if (!avatarFile) return
    setSavingAvatar(true)
    try {
      const fd = new FormData()
      fd.append("name", user?.name || "")
      fd.append("avatar", avatarFile)
      const res = await apiClient.request("/profile/update", { method: "POST", body: fd })
      if (res?.success) {
        await refreshUser()
        setAvatarFile(null)
        setAvatarPreview(null)
      }
    } catch {}
    finally { setSavingAvatar(false) }
  }

  const getAvatarUrl = () => {
    const url = user?.avatar || user?.avatar_url;
    if (!url) return null;

    if (url.startsWith('http') && !url.includes('localhost') && !url.includes('127.0.0.1')) {
      const storageMatch = url.indexOf('/storage/');
      if (storageMatch === -1) return url;
    }

    let path = url;
    const storageIndex = url.indexOf('/storage/');
    if (storageIndex !== -1) {
      path = url.substring(storageIndex + '/storage/'.length);
    } else if (url.startsWith('storage/')) {
      path = url.substring('storage/'.length);
    }
    
    // Remote trailing slash from API_URL if present, then append
    const baseUrl = API_URL.replace(/\/$/, '');
    return `${baseUrl}/storage/${path}`;
  }

  const initials = (n?: string) =>
    (n || "U").split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2)

  // ── profile save ──────────────────────────────────────────────────────────
  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) {
      setProfileMsg({ ok: false, text: "Full name is required" })
      return
    }
    setSavingProfile(true)
    setProfileMsg(null)
    try {
      const fd = new FormData()
      Object.entries(form).forEach(([k, v]) => { if (v) fd.append(k, v) })
      const res = await apiClient.request("/profile/update", { method: "POST", body: fd })
      if (res?.success) {
        await refreshUser()
        setEditing(false)
        setProfileMsg({ ok: true, text: "Profile updated successfully!" })
      } else {
        setProfileMsg({ ok: false, text: res?.message || "Failed to update" })
      }
    } catch (err: any) {
      setProfileMsg({ ok: false, text: err.message || "Failed to update" })
    } finally {
      setSavingProfile(false)
    }
  }

  // ── password save ─────────────────────────────────────────────────────────
  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwMsg(null)
    if (pw.next !== pw.confirm) return setPwMsg({ ok: false, text: "Passwords do not match" })
    if (pw.next.length < 8) return setPwMsg({ ok: false, text: "Password must be at least 8 characters" })
    setSavingPw(true)
    try {
      const res = await apiClient.request("/profile/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: pw.current,
          new_password: pw.next,
          new_password_confirmation: pw.confirm,
        }),
      })
      if (res?.success) {
        setPwMsg({ ok: true, text: "Password changed successfully!" })
        setPw({ current: "", next: "", confirm: "" })
      } else {
        setPwMsg({ ok: false, text: res?.message || "Failed to change password" })
      }
    } catch (err: any) {
      setPwMsg({ ok: false, text: err.message || "Failed to change password" })
    } finally {
      setSavingPw(false)
    }
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  const fmtDate = (d?: string | null) => {
    if (!d) return ""
    try { return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) }
    catch { return d }
  }

  if (!user) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const avatarSrc = avatarPreview || getAvatarUrl()

  return (
    <div className="flex-1 overflow-auto bg-background">
      {/* ── hero header ──────────────────────────────────────────────────── */}
      <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-b px-6 lg:px-10 py-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center gap-6">
          {/* avatar */}
          <div className="relative group flex-shrink-0">
            <div className="h-24 w-24 rounded-2xl overflow-hidden ring-4 ring-background shadow-lg">
              {avatarSrc ? (
                <img src={avatarSrc} alt="avatar" className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-primary-foreground text-3xl font-bold">
                  {initials(user.name)}
                </div>
              )}
            </div>
            <label
              htmlFor="avatar-input"
              className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              <Camera className="h-6 w-6 text-white" />
            </label>
            <input id="avatar-input" type="file" accept="image/*" className="hidden" onChange={handleAvatarPick} />
          </div>

          {/* name + meta */}
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold truncate">{user.name}</h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-sm text-muted-foreground">
              {(user.position_label || user.position) && (
                <span className="flex items-center gap-1">
                  <Briefcase className="h-3.5 w-3.5" />
                  {user.position_label || user.position}
                </span>
              )}
              {(user.department_label || user.department) && (
                <span className="flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5" />
                  {user.department_label || user.department}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" />{user.email}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              <Badge className={`text-xs ${user.is_active ? "bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-100" : ""}`} variant={user.is_active ? "default" : "secondary"}>
                {user.is_active ? "Active" : "Inactive"}
              </Badge>
              {user.roles?.map(r => (
                <Badge key={r.id} variant="outline" className="text-xs">{r.name}</Badge>
              ))}
            </div>
          </div>

          {/* avatar save button */}
          {avatarFile && (
            <Button size="sm" onClick={handleAvatarSave} disabled={savingAvatar} className="flex-shrink-0">
              {savingAvatar ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1.5" />}
              Save Photo
            </Button>
          )}
        </div>
      </div>

      {/* ── main content ─────────────────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-6 lg:px-10 py-8 grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">

        {/* ── LEFT: personal info ────────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-6">

          {/* status message */}
          {profileMsg && (
            <div className={`flex items-center gap-2 p-3 rounded-lg text-sm border ${
              profileMsg.ok ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300"
                           : "bg-red-50 border-red-200 text-red-800 dark:bg-red-950/30 dark:border-red-800 dark:text-red-300"
            }`}>
              {profileMsg.ok ? <Check className="h-4 w-4 flex-shrink-0" /> : <AlertCircle className="h-4 w-4 flex-shrink-0" />}
              {profileMsg.text}
            </div>
          )}

          {/* Personal Information card */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <div className="flex items-center gap-2.5">
                <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center">
                  <User className="h-4 w-4 text-primary" />
                </div>
                <h2 className="text-sm font-bold">Personal Information</h2>
              </div>
              {!editing ? (
                <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={() => { setEditing(true); setProfileMsg(null) }}>
                  <Edit2 className="h-3.5 w-3.5" />Edit
                </Button>
              ) : (
                <Button variant="ghost" size="sm" className="h-8 text-xs gap-1.5" onClick={cancelEdit} disabled={savingProfile}>
                  <X className="h-3.5 w-3.5" />Cancel
                </Button>
              )}
            </div>

            <form onSubmit={handleProfileSave} className="p-5">
              {editing ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Name */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Full Name <span className="text-red-500 normal-case tracking-normal">*</span>
                      </Label>
                      <Input className="h-9" value={form.name} onChange={e => set("name", e.target.value)} placeholder="Your full name" />
                    </div>
                    {/* Phone */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Phone</Label>
                      <Input className="h-9" value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="+855 12 345 678" />
                    </div>
                    {/* Gender */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Gender</Label>
                      <Select value={form.gender || "__none__"} onValueChange={v => set("gender", v === "__none__" ? "" : v)}>
                        <SelectTrigger className="h-9"><SelectValue placeholder="Select gender" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">—</SelectItem>
                          <SelectItem value="male">Male</SelectItem>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {/* Date of Birth */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Date of Birth</Label>
                      <Input className="h-9" type="date" value={form.date_of_birth} onChange={e => set("date_of_birth", e.target.value)} />
                    </div>
                    {/* National ID */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">National ID</Label>
                      <Input className="h-9" value={form.national_id} onChange={e => set("national_id", e.target.value)} placeholder="ID number" />
                    </div>
                    {/* Address */}
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Address</Label>
                      <Input className="h-9" value={form.address} onChange={e => set("address", e.target.value)} placeholder="Your address" />
                    </div>
                    {/* Emergency Contact */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Emergency Contact</Label>
                      <Input className="h-9" value={form.emergency_contact_name} onChange={e => set("emergency_contact_name", e.target.value)} placeholder="Contact name" />
                    </div>
                    {/* Emergency Phone */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Emergency Phone</Label>
                      <Input className="h-9" value={form.emergency_contact_phone} onChange={e => set("emergency_contact_phone", e.target.value)} placeholder="Contact phone" />
                    </div>
                  </div>
                  {/* Email (read-only always) */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Email Address</Label>
                    <Input className="h-9 bg-muted" value={user.email} disabled />
                    <p className="text-[11px] text-muted-foreground">Email cannot be changed. Contact admin.</p>
                  </div>

                  <div className="flex justify-end pt-1">
                    <Button type="submit" disabled={savingProfile} className="min-w-[120px]">
                      {savingProfile ? <><Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />Saving...</> : <><Save className="h-3.5 w-3.5 mr-2" />Save Changes</>}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <InfoRow label="Full Name"          value={user.name} />
                  <InfoRow label="Email"              value={user.email} />
                  <InfoRow label="Phone"              value={user.phone} />
                  <InfoRow label="Gender"             value={user.gender ? user.gender.charAt(0).toUpperCase() + user.gender.slice(1) : undefined} />
                  <InfoRow label="Date of Birth"      value={fmtDate(user.date_of_birth)} />
                  <InfoRow label="National ID"        value={user.national_id} />
                  <InfoRow label="Address"            value={user.address} />
                  <InfoRow label="Emergency Contact"  value={user.emergency_contact_name} />
                  <InfoRow label="Emergency Phone"    value={user.emergency_contact_phone} />
                </div>
              )}
            </form>
          </div>

          {/* Change Password card */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="flex items-center gap-2.5 px-5 py-4 border-b">
              <div className="h-7 w-7 rounded-lg bg-orange-100 dark:bg-orange-900/40 flex items-center justify-center">
                <Lock className="h-4 w-4 text-orange-600 dark:text-orange-400" />
              </div>
              <h2 className="text-sm font-bold">Change Password</h2>
            </div>

            {pwMsg && (
              <div className={`mx-5 mt-4 flex items-center gap-2 p-3 rounded-lg text-sm border ${
                pwMsg.ok ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300"
                         : "bg-red-50 border-red-200 text-red-800 dark:bg-red-950/30 dark:border-red-800 dark:text-red-300"
              }`}>
                {pwMsg.ok ? <Check className="h-4 w-4 flex-shrink-0" /> : <AlertCircle className="h-4 w-4 flex-shrink-0" />}
                {pwMsg.text}
              </div>
            )}

            <form onSubmit={handlePasswordSave} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Current Password</Label>
                  <div className="relative">
                    <Input className="h-9 pr-10" type={showPw.current ? "text" : "password"}
                      value={pw.current} onChange={e => setPw(p => ({ ...p, current: e.target.value }))} placeholder="Enter current password" required />
                    <button type="button" onClick={() => setShowPw(s => ({ ...s, current: !s.current }))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showPw.current ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">New Password</Label>
                  <div className="relative">
                    <Input className="h-9 pr-10" type={showPw.next ? "text" : "password"}
                      value={pw.next} onChange={e => setPw(p => ({ ...p, next: e.target.value }))} placeholder="Min. 8 characters" required />
                    <button type="button" onClick={() => setShowPw(s => ({ ...s, next: !s.next }))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showPw.next ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Confirm New Password</Label>
                  <div className="relative">
                    <Input className="h-9 pr-10" type={showPw.confirm ? "text" : "password"}
                      value={pw.confirm} onChange={e => setPw(p => ({ ...p, confirm: e.target.value }))} placeholder="Repeat new password" required />
                    <button type="button" onClick={() => setShowPw(s => ({ ...s, confirm: !s.confirm }))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showPw.confirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={savingPw} className="min-w-[140px]">
                  {savingPw ? <><Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />Saving...</> : "Change Password"}
                </Button>
              </div>
            </form>
          </div>
        </div>

        {/* ── RIGHT sidebar ──────────────────────────────────────────────── */}
        <div className="space-y-5">

          {/* Employment Info (read-only) */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="flex items-center gap-2.5 px-5 py-4 border-b">
              <div className="h-7 w-7 rounded-lg bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center">
                <Briefcase className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h2 className="text-sm font-bold">Employment</h2>
                <p className="text-[10px] text-muted-foreground">Managed by admin</p>
              </div>
            </div>
            <div className="p-4 space-y-2.5">
              <InfoRow label="Department"     value={user.department_label || user.department} />
              <InfoRow label="Position"       value={user.position_label  || user.position}   />
              <InfoRow label="Employee ID"    value={user.employee_id}                          />
              <InfoRow label="Hire Date"      value={fmtDate(user.hire_date)}                   />
              <InfoRow label="Work Type"      value={user.work_type}                            />
              <InfoRow label="Contract Type"  value={user.contract_type}                        />
            </div>
          </div>

          {/* Work Schedule (read-only) */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="flex items-center gap-2.5 px-5 py-4 border-b">
              <div className="h-7 w-7 rounded-lg bg-purple-100 dark:bg-purple-900/40 flex items-center justify-center">
                <Clock className="h-4 w-4 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <h2 className="text-sm font-bold">Work Schedule</h2>
                <p className="text-[10px] text-muted-foreground">Managed by admin</p>
              </div>
            </div>
            <div className="p-4 space-y-2.5">
              <InfoRow label="Work Location"  value={user.work_location}                                       />
              <InfoRow label="Hours / Day"    value={user.work_hours_per_day ? `${user.work_hours_per_day} hrs` : undefined} />
              <InfoRow label="Shift"          value={user.shift_type}                                          />
            </div>
          </div>

          {/* Account info */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="flex items-center gap-2.5 px-5 py-4 border-b">
              <div className="h-7 w-7 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <h2 className="text-sm font-bold">Account</h2>
            </div>
            <div className="p-4 space-y-2.5">
              <InfoRow label="Status"      value={user.is_active ? "Active" : "Inactive"} />
              <InfoRow label="Member Since" value={fmtDate(user.created_at)}              />
              <InfoRow label="Last Login"   value={fmtDate(user.last_login_at)}           />
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}
