"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Switch } from "@/components/ui/switch"
import { PageHeader } from "@/components/layout/page-header"
import { PageSkeleton } from "@/components/ui/skeleton-loader"
import {
  Bell, CheckCircle2, Save, Send, MessageCircle, AlertCircle,
  Bot, Loader2, Building2, Radio, Package, Zap, Settings, Download,
} from "lucide-react"
import { notificationApi, type ClientGroup } from "@/lib/notification-api"
import { getPageCache, setPageCache } from "@/lib/page-cache"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"

// ─── Types ────────────────────────────────────────────────────────────────────
interface NotificationSettings {
  id?: number
  telegram_bot_token: string
  telegram_group_id: string
  internal_alert_group_id: string
  telegram_bot_username?: string
  checkin_notification: boolean
  checkout_notification: boolean
  birthday_notification: boolean
  todays_schedule_notification: boolean
  internal_alert_notification: boolean
  assignment_delivery_notification: boolean
  assignment_task_notification: boolean
  checkin_message_template: string
  checkout_message_template: string
  birthday_message_template: string
  todays_schedule_message_template: string
  internal_alert_message_template: string
  assignment_delivery_message_template: string
  assignment_task_message_template: string
}

type Tab = "team" | "clients"

// ─── Palette ─────────────────────────────────────────────────────────────────
const P = {
  bg: "#F8FAFC", surface: "#FFFFFF",
  border: "rgba(0,0,0,0.07)", borderBright: "rgba(0,0,0,0.13)",
  fg: "#0F172A", fgDim: "rgba(15,23,42,0.55)", fgFaint: "rgba(15,23,42,0.25)",
  blue: "#1D4ED8", blueLight: "rgba(29,78,216,0.08)", blueSoft: "rgba(29,78,216,0.14)",
}

const TELEGRAM_CSS = `
  @keyframes tg-float {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(-5px); }
  }
  @keyframes tg-pulse {
    0% { box-shadow: 0 0 0 0 rgba(29,78,216,0.35); }
    100% { box-shadow: 0 0 0 14px rgba(29,78,216,0); }
  }
  @keyframes tg-orbit {
    0% { transform: rotate(0deg) translateX(16px) rotate(0deg); }
    100% { transform: rotate(360deg) translateX(16px) rotate(-360deg); }
  }
  .tg-hero {
    position: relative;
    overflow: hidden;
    border: 1px solid rgba(29,78,216,0.16);
    background: linear-gradient(135deg, rgba(29,78,216,0.08), rgba(14,116,144,0.08));
  }
  .tg-hero::after {
    content: "";
    position: absolute;
    width: 220px;
    height: 220px;
    right: -90px;
    top: -110px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(14,116,144,0.14), rgba(14,116,144,0));
    pointer-events: none;
  }
  .tg-logo-wrap {
    animation: tg-float 3.5s ease-in-out infinite;
  }
  .tg-logo-core {
    animation: tg-pulse 2.4s ease-out infinite;
  }
  .tg-orbit {
    animation: tg-orbit 5s linear infinite;
  }
  .tg-module {
    position: relative;
    overflow: hidden;
  }
  .tg-module::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(120deg, rgba(255,255,255,0) 25%, rgba(255,255,255,0.25) 50%, rgba(255,255,255,0) 75%);
    transform: translateX(-140%);
    animation: tg-sweep 3.8s ease-in-out infinite;
  }
  @keyframes tg-sweep {
    0%, 45% { transform: translateX(-140%); }
    100% { transform: translateX(140%); }
  }
  .tg-flash-num {
    animation: tg-pulse 2s ease-out infinite;
  }
`

// ─── Helpers ──────────────────────────────────────────────────────────────────
const AVATAR_COLORS = ["#3b82f6","#8b5cf6","#ec4899","#10b981","#f59e0b","#ef4444","#6366f1","#14b8a6"]
const avatarColor = (s?: string | null) => { let h = 0; for (const c of (s || "")) h += c.charCodeAt(0); return AVATAR_COLORS[h % AVATAR_COLORS.length] }
const initials    = (s?: string | null) => (s || "").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "?"

// ─── Small reusable pieces ────────────────────────────────────────────────────
function Toast({ ok, msg, onClose }: { ok: boolean; msg: string; onClose: () => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", borderRadius: 10, background: ok ? "rgba(5,150,105,0.08)" : "rgba(220,38,38,0.08)", border: `1px solid ${ok ? "rgba(5,150,105,0.25)" : "rgba(220,38,38,0.25)"}`, fontSize: 13, color: ok ? "#065f46" : "#b91c1c" }}>
      {ok ? <CheckCircle2 style={{ width: 14, height: 14, flexShrink: 0 }} /> : <AlertCircle style={{ width: 14, height: 14, flexShrink: 0 }} />}
      <span style={{ flex: 1 }}>{msg}</span>
      <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "inherit", opacity: 0.5, fontSize: 14, lineHeight: 1 }}>✕</button>
    </div>
  )
}

function SectionCard({ icon, title, description, accent = P.blue, children }: {
  icon: React.ReactNode; title: string; description?: string; accent?: string; children: React.ReactNode
}) {
  return (
    <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 16, overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
      <div style={{ padding: "15px 22px", borderBottom: `1px solid ${P.border}`, display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 34, height: 34, borderRadius: 10, background: `${accent}18`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          {icon}
        </div>
        <div>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: P.fg, margin: 0 }}>{title}</h3>
          {description && <p style={{ fontSize: 12, color: P.fgDim, margin: "1px 0 0" }}>{description}</p>}
        </div>
      </div>
      <div style={{ padding: "20px 22px" }}>{children}</div>
    </div>
  )
}

function FieldRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: P.fgDim, marginBottom: 5 }}>{label}</label>
      {children}
      {hint && <p style={{ fontSize: 11, color: P.fgFaint, marginTop: 4 }}>{hint}</p>}
    </div>
  )
}

function ConnectedBadge({ on }: { on: boolean }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 99, background: on ? "rgba(16,185,129,0.1)" : "rgba(148,163,184,0.1)", color: on ? "#059669" : "#94a3b8", textTransform: "uppercase", letterSpacing: "0.05em" }}>
      <span style={{ width: 5, height: 5, borderRadius: "50%", background: on ? "#10b981" : "#cbd5e1" }} />
      {on ? "Connected" : "Not set"}
    </span>
  )
}

function NotifModule({
  icon, label, description, enabled, onToggle,
  template, onTemplateChange, variables,
  onTest, testing, testResult,
}: {
  icon: string; label: string; description: string
  enabled: boolean; onToggle: (v: boolean) => void
  template: string; onTemplateChange: (v: string) => void; variables: string
  onTest: () => void; testing: boolean
  testResult: { success: boolean; message: string } | null
}) {
  return (
    <div style={{ border: `1px solid ${enabled ? P.blueSoft : P.border}`, borderRadius: 12, padding: "14px 16px", background: enabled ? P.blueLight : "transparent", transition: "all .2s" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: enabled ? 12 : 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 20 }}>{icon}</span>
          <div>
            <p style={{ fontSize: 13, fontWeight: 600, color: P.fg, margin: 0 }}>{label}</p>
            <p style={{ fontSize: 11, color: P.fgDim, margin: 0 }}>{description}</p>
          </div>
        </div>
        <Switch checked={enabled} onCheckedChange={onToggle} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
        <textarea
          value={template}
          onChange={e => onTemplateChange(e.target.value)}
          rows={Math.min(10, Math.max(2, template.split("\n").length + 1))}
          style={{ width: "100%", fontSize: 12, fontFamily: "monospace", padding: "8px 10px", borderRadius: 8, border: `1px solid ${P.borderBright}`, background: P.surface, color: P.fg, resize: "vertical", boxSizing: "border-box", outline: "none", opacity: enabled ? 1 : 0.55 }}
        />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <p style={{ fontSize: 10, color: P.fgFaint, margin: 0, flex: 1 }}>
            Variables: <code style={{ background: "rgba(0,0,0,0.05)", padding: "1px 5px", borderRadius: 3 }}>{variables}</code>
          </p>
          <button onClick={onTest} disabled={testing || !enabled} style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 11px", borderRadius: 7, border: `1px solid ${P.borderBright}`, background: P.surface, fontSize: 11, fontWeight: 600, color: P.fgDim, cursor: testing || !enabled ? "not-allowed" : "pointer", opacity: testing || !enabled ? 0.45 : 1 }}>
            {testing ? <Loader2 style={{ width: 11, height: 11 }} className="animate-spin" /> : <Send style={{ width: 11, height: 11 }} />}
            {testing ? "Sending…" : "Test"}
          </button>
        </div>
        {testResult && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, padding: "6px 10px", borderRadius: 7, background: testResult.success ? "rgba(5,150,105,0.07)" : "rgba(220,38,38,0.07)", color: testResult.success ? "#065f46" : "#dc2626" }}>
            {testResult.success ? <CheckCircle2 style={{ width: 12, height: 12 }} /> : <AlertCircle style={{ width: 12, height: 12 }} />}
            {testResult.message}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Client Group Row ─────────────────────────────────────────────────────────
const DEFAULT_REQUEST_TEMPLATE = "📋 <b>New Request</b>\n━━━━━━━━━━━━━━━━\n📌 <b>{request_title}</b>\n👤 Client: {client_name}\n📋 Contract: {contract}\n🏷️ Type: {request_type}\n🗂️ Category: {service_category}\n🛠️ Service: {service}\n📊 Status: <b>{status}</b>\n⚡ Priority: {priority}\n📅 Due: {due_date}"
const DEFAULT_DELIVERY_TEMPLATE = "📦 <b>Delivery Update</b>\n━━━━━━━━━━━━━━━━\n📌 <b>#{delivery_id} - {delivery_name}</b>\n📝 Task: <b>{task_name}</b>\n👤 Client: {client_name}\n📋 Contract: {contract}\n📊 Status: <b>{delivery_status}</b>\n📅 Due: {due_date}\n🏁 Completed: {complete_date}\n⏱️ {work_status}"

function ClientGroupRow({ client, botConfigured, onSaved }: {
  client: ClientGroup
  botConfigured: boolean
  onSaved: (updated: ClientGroup) => void
}) {
  const [groupId,   setGroupId]   = useState(client.telegram_group_id ?? "")
  const [notifyReq, setNotifyReq] = useState(client.telegram_notify_requests)
  const [notifyDel, setNotifyDel] = useState(client.telegram_notify_deliverables)
  const [requestTemplate, setRequestTemplate] = useState(
    client.request_message_template ?? DEFAULT_REQUEST_TEMPLATE
  )
  const [deliveryTemplate, setDeliveryTemplate] = useState(
    client.delivery_message_template ?? DEFAULT_DELIVERY_TEMPLATE
  )
  const [saving,    setSaving]    = useState(false)
  const [testingType, setTestingType] = useState<"request" | "delivery" | null>(null)
  const [result,   setResult]     = useState<{ success: boolean; message: string } | null>(null)

  const isDirty =
    groupId !== (client.telegram_group_id ?? "") ||
    notifyReq !== client.telegram_notify_requests ||
    notifyDel !== client.telegram_notify_deliverables ||
    requestTemplate !== (client.request_message_template ?? DEFAULT_REQUEST_TEMPLATE) ||
    deliveryTemplate !== (client.delivery_message_template ?? DEFAULT_DELIVERY_TEMPLATE)

  const handleSave = async () => {
    setSaving(true); setResult(null)
    try {
      const res = await notificationApi.updateClientGroup(client.id, {
        telegram_group_id: groupId.trim() || null,
        telegram_notify_requests: notifyReq,
        telegram_notify_deliverables: notifyDel,
        request_message_template: requestTemplate.trim() || null,
        delivery_message_template: deliveryTemplate.trim() || null,
      }) as any
      if (res?.success) {
        onSaved({
          ...client,
          telegram_group_id: groupId.trim() || null,
          telegram_notify_requests: notifyReq,
          telegram_notify_deliverables: notifyDel,
          request_message_template: requestTemplate.trim() || null,
          delivery_message_template: deliveryTemplate.trim() || null,
          connected: !!groupId.trim(),
        })
        setResult({ success: true, message: "Saved" })
        setTimeout(() => setResult(null), 3000)
      } else {
        setResult({ success: false, message: res?.message ?? "Save failed" })
      }
    } catch { setResult({ success: false, message: "Network error" }) }
    finally { setSaving(false) }
  }

  const handleTest = async (templateType: "request" | "delivery") => {
    setTestingType(templateType); setResult(null)
    try {
      const template = templateType === "request" ? requestTemplate : deliveryTemplate
      const res = await notificationApi.testClientGroup(client.id, templateType, template) as any
      setResult({ success: res?.success ?? false, message: res?.message ?? "Done" })
      setTimeout(() => setResult(null), 5000)
    } catch { setResult({ success: false, message: "Test failed" }) }
    finally { setTestingType(null) }
  }

  const connected = !!groupId.trim()

  return (
    <div style={{ border: `1px solid ${connected ? P.blueSoft : P.border}`, borderRadius: 12, padding: "14px 16px", background: connected ? "rgba(29,78,216,0.02)" : P.surface, transition: "all .2s" }}>
      <div className="grid grid-cols-1 xl:grid-cols-[340px,1fr] gap-3">
        <div>
          {/* Client identity row */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: avatarColor(client.name), display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
              {initials(client.name)}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 13, fontWeight: 600, color: P.fg, margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{client.name}</p>
              {client.contact && <p style={{ fontSize: 11, color: P.fgDim, margin: 0 }}>{client.contact}</p>}
            </div>
            <ConnectedBadge on={connected} />
          </div>

          {/* Group ID input */}
          <div style={{ marginBottom: 10 }}>
            <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: P.fgDim, marginBottom: 4 }}>Telegram Group ID</label>
            <input
              value={groupId}
              onChange={e => setGroupId(e.target.value)}
              placeholder="e.g. -1001234567890"
              style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: `1px solid ${P.borderBright}`, fontSize: 12, color: P.fg, fontFamily: "monospace", background: P.surface, outline: "none", boxSizing: "border-box" }}
            />
            <p style={{ fontSize: 10, color: P.fgFaint, margin: "3px 0 0" }}>Add the bot to the group, then paste the group's chat ID (negative number)</p>
          </div>

          {/* Notification toggles */}
          <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
            <button
              onClick={() => setNotifyReq(v => !v)}
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 11px", borderRadius: 8, border: `1px solid ${notifyReq ? "rgba(29,78,216,0.3)" : P.border}`, background: notifyReq ? P.blueLight : "transparent", fontSize: 11, fontWeight: 600, color: notifyReq ? P.blue : P.fgDim, cursor: "pointer", transition: "all .15s" }}
            >
              <Zap style={{ width: 11, height: 11 }} />
              Requests {notifyReq ? "On" : "Off"}
            </button>
            <button
              onClick={() => setNotifyDel(v => !v)}
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 11px", borderRadius: 8, border: `1px solid ${notifyDel ? "rgba(16,185,129,0.3)" : P.border}`, background: notifyDel ? "rgba(16,185,129,0.07)" : "transparent", fontSize: 11, fontWeight: 600, color: notifyDel ? "#059669" : P.fgDim, cursor: "pointer", transition: "all .15s" }}
            >
              <Package style={{ width: 11, height: 11 }} />
              Deliveries {notifyDel ? "On" : "Off"}
            </button>
          </div>

          {/* Action row */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              onClick={handleSave} disabled={saving || !isDirty}
              style={{ display: "flex", alignItems: "center", gap: 5, padding: "6px 14px", borderRadius: 8, background: P.blue, color: "white", border: "none", fontSize: 12, fontWeight: 600, cursor: saving || !isDirty ? "not-allowed" : "pointer", opacity: saving || !isDirty ? 0.6 : 1 }}
            >
              {saving ? <Loader2 style={{ width: 11, height: 11 }} className="animate-spin" /> : <Save style={{ width: 11, height: 11 }} />}
              {saving ? "Saving…" : "Save"}
            </button>
            {result && (
              <span style={{ fontSize: 11, fontWeight: 600, color: result.success ? "#059669" : "#dc2626", display: "flex", alignItems: "center", gap: 4 }}>
                {result.success ? <CheckCircle2 style={{ width: 11, height: 11 }} /> : <AlertCircle style={{ width: 11, height: 11 }} />}
                {result.message}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {/* Request template module */}
          <div style={{ border: `1px solid ${notifyReq ? P.blueSoft : P.border}`, borderRadius: 10, padding: "10px 12px", background: notifyReq ? P.blueLight : "transparent", opacity: notifyReq ? 1 : 0.55, transition: "all .2s" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 7 }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: P.blue, margin: 0 }}>Request Alert Template</p>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    onClick={() => setRequestTemplate(DEFAULT_REQUEST_TEMPLATE)}
                    style={{ padding: "3px 8px", borderRadius: 6, border: `1px solid ${P.borderBright}`, background: P.surface, fontSize: 10, fontWeight: 600, color: P.fgDim, cursor: "pointer" }}
                  >Reset</button>
                  <button
                    onClick={() => handleTest("request")}
                    disabled={testingType === "request" || !connected || !botConfigured}
                    style={{ display: "flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 7, border: `1px solid ${P.borderBright}`, background: P.surface, fontSize: 11, fontWeight: 600, color: P.fgDim, cursor: testingType === "request" || !connected || !botConfigured ? "not-allowed" : "pointer", opacity: testingType === "request" || !connected || !botConfigured ? 0.5 : 1 }}
                  >
                    {testingType === "request" ? <Loader2 style={{ width: 10, height: 10 }} className="animate-spin" /> : <Send style={{ width: 10, height: 10 }} />}
                    {testingType === "request" ? "Testing..." : "Test"}
                  </button>
                </div>
              </div>
              <textarea
                value={requestTemplate}
                onChange={e => setRequestTemplate(e.target.value)}
                rows={7}
                style={{ width: "100%", fontSize: 11, fontFamily: "monospace", padding: "8px 10px", borderRadius: 8, border: `1px solid ${P.borderBright}`, background: P.surface, color: P.fg, resize: "vertical", boxSizing: "border-box", outline: "none" }}
              />
              <p style={{ fontSize: 10, color: P.fgFaint, margin: "4px 0 0" }}>Variables: {'{client_name}'}, {'{contract}'}, {'{request_title}'}, {'{request_type}'}, {'{service_category}'}, {'{service}'}, {'{priority}'}, {'{due_date}'}</p>
          </div>

          {/* Delivery template module */}
          <div className="tg-module" style={{ border: `1px solid ${notifyDel ? "rgba(16,185,129,0.25)" : P.border}`, borderRadius: 10, padding: "10px 12px", background: notifyDel ? "rgba(16,185,129,0.07)" : "transparent", opacity: notifyDel ? 1 : 0.55, transition: "all .2s" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 7 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <span style={{ fontSize: 13 }}>📦</span>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#059669", margin: 0 }}>Delivery Update Template</p>
                  <span className="tg-flash-num" style={{ minWidth: 16, height: 16, borderRadius: 99, background: "#059669", color: "#fff", fontSize: 9, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 4px" }}>02</span>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    onClick={() => setDeliveryTemplate(DEFAULT_DELIVERY_TEMPLATE)}
                    style={{ padding: "3px 8px", borderRadius: 6, border: `1px solid ${P.borderBright}`, background: P.surface, fontSize: 10, fontWeight: 600, color: P.fgDim, cursor: "pointer" }}
                  >Reset</button>
                  <button
                    onClick={() => handleTest("delivery")}
                    disabled={testingType === "delivery" || !connected || !botConfigured}
                    style={{ display: "flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 7, border: `1px solid ${P.borderBright}`, background: P.surface, fontSize: 11, fontWeight: 600, color: P.fgDim, cursor: testingType === "delivery" || !connected || !botConfigured ? "not-allowed" : "pointer", opacity: testingType === "delivery" || !connected || !botConfigured ? 0.5 : 1 }}
                  >
                    {testingType === "delivery" ? <Loader2 style={{ width: 10, height: 10 }} className="animate-spin" /> : <Send style={{ width: 10, height: 10 }} />}
                    {testingType === "delivery" ? "Testing..." : "Test"}
                  </button>
                </div>
              </div>
              <textarea
                value={deliveryTemplate}
                onChange={e => setDeliveryTemplate(e.target.value)}
                rows={8}
                style={{ width: "100%", fontSize: 11, fontFamily: "monospace", padding: "8px 10px", borderRadius: 8, border: `1px solid ${P.borderBright}`, background: P.surface, color: P.fg, resize: "vertical", boxSizing: "border-box", outline: "none" }}
              />
              <p style={{ fontSize: 10, color: P.fgFaint, margin: "4px 0 0" }}>Variables: {'{delivery_id}'}, {'{client_name}'}, {'{contract}'}, {'{delivery_name}'}, {'{task_name}'}, {'{delivery_status}'}, {'{status}'}, {'{due_date}'}, {'{complete_date}'}, {'{work_status}'}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function NotificationsPage() {
  const _initCache = getPageCache<NotificationSettings>("admin_notifications")
  const [loading,        setLoading]        = useState(!_initCache)
  const [clientsLoading, setClientsLoading] = useState(true)
  const loadingRef = useRef(false)

  const [saving,              setSaving]              = useState(false)
  const [testing,             setTesting]             = useState(false)
  const [testingTemplate,     setTestingTemplate]     = useState<string | null>(null)
  const [globalToast,         setGlobalToast]         = useState<{ ok: boolean; msg: string } | null>(null)
  const [connTestResult,      setConnTestResult]      = useState<{ success: boolean; message: string } | null>(null)
  const [templateTestResults, setTemplateTestResults] = useState<Record<string, { success: boolean; message: string }>>({})
  const [internalAnnouncement, setInternalAnnouncement] = useState("")
  const [internalAlertSending, setInternalAlertSending] = useState(false)
  const [internalAlertResult,  setInternalAlertResult]  = useState<{ ok: boolean; msg: string } | null>(null)

  const DEFAULTS: NotificationSettings = {
    telegram_bot_token: "", telegram_group_id: "", internal_alert_group_id: "",
    checkin_notification: true, checkout_notification: true, birthday_notification: true,
    todays_schedule_notification: false, internal_alert_notification: false,
    assignment_delivery_notification: false, assignment_task_notification: false,
    checkin_message_template:  "🕐 <b>ATTENDANCE CHECK-IN</b> 🕐\n📝 <b>{name}</b> has checked in at <b>{time}</b>\n{status}\n\n📦 Active Deliveries:\n{active_deliveries}\n\n👍Great work today👍",
    checkout_message_template: "👋 {name} just clocked out! 🏁\n\n⏰ Time: {time}\n⌛ Hours worked: {hours}\n\n📊 Daily Task Report:\n━━━━━━━━━━━━━━━━\n📝 Total: {total_tasks}\n✅ Completed: {completed_tasks}\n⏳ Pending: {pending_tasks}\n🎯 Completion Rate: {completion_rate}%\n\n✅ Completed Tasks:\n{completed_task_list}\n\n⏳ Pending Tasks:\n{pending_task_list}\n\nGreat work today! 💪",
    birthday_message_template: "🎉 Happy Birthday {name}! 🎂",
    todays_schedule_message_template: "📅 Today's Schedule – {date}\n━━━━━━━━━━━━━━━━\n{events_list}\n\nTotal: {event_count} event(s) today.",
    internal_alert_message_template: "🚨 <b>INTERNAL ALERT</b>\n━━━━━━━━━━━━━━━━\n{announcement}\n\nDate: {date}\nTime: {time}",    assignment_delivery_message_template: "👷 <b>DELIVERY ASSIGNED</b>\n━━━━━━━━━━━━━━━━\nAssigned To: {staff_name}\nDelivery: {delivery_name}\nContract: {contract}\nClient: {client_name}\nDue Date: {due_date}\n\nDate: {date}\nTime: {time}",
    assignment_task_message_template: "📋 <b>TASK ASSIGNED</b>\n━━━━━━━━━━━━━━━━\nAssigned To: {staff_name}\nTask: {task_title}\nDelivery: {delivery_name}\nContract: {contract}\nClient: {client_name}\nDue Date: {due_date}\n\nDate: {date}\nTime: {time}",  }

  const [activeTab,  setActiveTab]  = useState<Tab>("team")
  const [settings,   setSettings]   = useState<NotificationSettings>(
    _initCache ? { ...DEFAULTS, ..._initCache } : DEFAULTS
  )
  const [clients, setClients] = useState<ClientGroup[]>([])

  // ── Load ──────────────────────────────────────────────────────────────────
  const loadSettings = async (background = false) => {
    if (loadingRef.current) return
    loadingRef.current = true
    if (!background) setLoading(true)
    try {
      const res = await notificationApi.getSettings() as any
      if (res?.success && res.data) {
        // Merge with defaults so new fields always have a value even before migration runs
        const merged: NotificationSettings = {
          telegram_bot_token: res.data.telegram_bot_token ?? "",
          telegram_group_id: res.data.telegram_group_id ?? "",
          internal_alert_group_id: res.data.internal_alert_group_id ?? "",
          telegram_bot_username: res.data.telegram_bot_username,
          checkin_notification: res.data.checkin_notification ?? true,
          checkout_notification: res.data.checkout_notification ?? true,
          birthday_notification: res.data.birthday_notification ?? true,
          todays_schedule_notification: res.data.todays_schedule_notification ?? false,
          internal_alert_notification: res.data.internal_alert_notification ?? false,
          assignment_delivery_notification: res.data.assignment_delivery_notification ?? false,
          assignment_task_notification: res.data.assignment_task_notification ?? false,
          checkin_message_template: res.data.checkin_message_template ?? "🕐 <b>ATTENDANCE CHECK-IN</b> 🕐\n📝 <b>{name}</b> has checked in at <b>{time}</b>\n{status}\n\n📦 Active Deliveries:\n{active_deliveries}\n\n👍Great work today👍",
          checkout_message_template: res.data.checkout_message_template ?? "",
          birthday_message_template: res.data.birthday_message_template ?? "🎉 Happy Birthday {name}! 🎂",
          todays_schedule_message_template: res.data.todays_schedule_message_template ?? "📅 Today's Schedule – {date}\n━━━━━━━━━━━━━━━━\n{events_list}\n\nTotal: {event_count} event(s) today.",
          internal_alert_message_template: res.data.internal_alert_message_template ?? "🚨 <b>INTERNAL ALERT</b>\n━━━━━━━━━━━━━━━━\n{announcement}\n\nDate: {date}\nTime: {time}",
          assignment_delivery_message_template: res.data.assignment_delivery_message_template ?? "👷 <b>DELIVERY ASSIGNED</b>\n━━━━━━━━━━━━━━━━\nAssigned To: {staff_name}\nDelivery: {delivery_name}\nContract: {contract}\nClient: {client_name}\nDue Date: {due_date}\n\nDate: {date}\nTime: {time}",
          assignment_task_message_template: res.data.assignment_task_message_template ?? "📋 <b>TASK ASSIGNED</b>\n━━━━━━━━━━━━━━━━\nAssigned To: {staff_name}\nTask: {task_title}\nDelivery: {delivery_name}\nContract: {contract}\nClient: {client_name}\nDue Date: {due_date}\n\nDate: {date}\nTime: {time}",
        }
        setSettings(merged)
        setPageCache("admin_notifications", merged)
      }
    } catch {}
    finally { if (!background) setLoading(false); loadingRef.current = false }
  }

  const loadClients = useCallback(async () => {
    setClientsLoading(true)
    try {
      const res = await notificationApi.getClientGroups()
      if (res?.success) setClients(res.data ?? [])
    } catch {}
    finally { setClientsLoading(false) }
  }, [])

  useEffect(() => { loadSettings(!!_initCache) }, [])
  useEffect(() => { if (activeTab === "clients") loadClients() }, [activeTab])
  useAutoRefresh(loadSettings, 30_000)

  // ── Actions ───────────────────────────────────────────────────────────────
  const handleSave = async () => {
    setSaving(true)
    try {
      // Strip empty-string credential fields so the backend never overwrites a saved token with ""
      const payload: Record<string, any> = { ...settings }
      if (!payload.telegram_bot_token?.trim()) delete payload.telegram_bot_token
      if (!payload.telegram_bot_username?.trim()) delete payload.telegram_bot_username
      const res = await notificationApi.updateSettings(payload) as any
      if (res?.success) setGlobalToast({ ok: true, msg: "Settings saved successfully!" })
      else setGlobalToast({ ok: false, msg: res?.message ?? "Save failed" })
    } catch (e: any) {
      setGlobalToast({ ok: false, msg: e.message ?? "Save failed" })
    } finally {
      setSaving(false)
      setTimeout(() => setGlobalToast(null), 4000)
    }
  }

  const handleTestConn = async () => {
    if (!settings.telegram_bot_token || !settings.telegram_group_id) {
      setConnTestResult({ success: false, message: "Enter Bot Token and Group ID first" }); return
    }
    setTesting(true); setConnTestResult(null)
    try {
      const res = await notificationApi.testTelegram(settings.telegram_bot_token, settings.telegram_group_id) as any
      setConnTestResult({ success: res?.success ?? false, message: res?.message ?? "Done" })
    } catch (e: any) { setConnTestResult({ success: false, message: e.message ?? "Failed" }) }
    finally { setTesting(false) }
  }

  const handleTestTemplate = async (type: string, template: string) => {
    if (!settings.telegram_bot_token || !settings.telegram_group_id) {
      setTemplateTestResults(p => ({ ...p, [type]: { success: false, message: "Configure Telegram first" } })); return
    }
    setTestingTemplate(type)
    setTemplateTestResults(p => { const n = { ...p }; delete n[type]; return n })
    try {
      const res = await notificationApi.testTemplate(template, type) as any
      setTemplateTestResults(p => ({ ...p, [type]: { success: res?.success ?? false, message: res?.message ?? "Done" } }))
      setTimeout(() => setTemplateTestResults(p => { const n = { ...p }; delete n[type]; return n }), 5000)
    } catch (e: any) {
      setTemplateTestResults(p => ({ ...p, [type]: { success: false, message: e.message ?? "Failed" } }))
    } finally { setTestingTemplate(null) }
  }

  const handleSendInternalAlert = async () => {
    if (!internalAnnouncement.trim()) return
    setInternalAlertSending(true)
    setInternalAlertResult(null)
    try {
      const res = await notificationApi.sendInternalAlert(
        internalAnnouncement.trim(),
        settings.internal_alert_message_template
      ) as any
      setInternalAlertResult({ ok: res?.success ?? false, msg: res?.message ?? "Done" })
      if (res?.success) setInternalAnnouncement("")
    } catch (e: any) {
      setInternalAlertResult({ ok: false, msg: e.message ?? "Failed to send" })
    } finally {
      setInternalAlertSending(false)
    }
  }

  // Bot configured?
  const botConfigured = !!settings.telegram_bot_token

  const connectedClients = clients.filter(c => c.connected).length

  const exportDefaults = () => {
    const data = {
      team: {
        checkin:              DEFAULTS.checkin_message_template,
        checkout:             DEFAULTS.checkout_message_template,
        birthday:             DEFAULTS.birthday_message_template,
        todays_schedule:      DEFAULTS.todays_schedule_message_template,
        internal_alert:       DEFAULTS.internal_alert_message_template,
        assignment_delivery:  DEFAULTS.assignment_delivery_message_template,
        assignment_task:      DEFAULTS.assignment_task_message_template,
      },
      client: {
        request_alert:    DEFAULT_REQUEST_TEMPLATE,
        delivery_update:  DEFAULT_DELIVERY_TEMPLATE,
      },
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement("a")
    a.href     = url
    a.download = "notification-default-templates.json"
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) return <PageSkeleton />

  const TABS: { key: Tab; label: string; icon: typeof Bell; badge?: number | string }[] = [
    { key: "team", label: "Bot + Team Alerts", icon: Bell, badge: !botConfigured ? "!" : undefined },
    { key: "clients", label: "Client Groups", icon: Building2, badge: connectedClients || undefined },
  ]

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Page Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-border/40">
        <div>
          <h1 className="text-sm md:text-base font-bold text-foreground leading-tight">Notification Channels &amp; Bot Automations</h1>
          <p className="text-[11px] text-muted-foreground">Configure Telegram bot integration, automated alert triggers, and client broadcast groups</p>
        </div>
        <button
          onClick={exportDefaults}
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-border/60 bg-card hover:bg-muted text-xs font-medium text-foreground transition-colors cursor-pointer"
        >
          <Download className="w-3 h-3" />
          Export Defaults
        </button>
      </div>

      <div className="w-full space-y-3">
        <style dangerouslySetInnerHTML={{ __html: TELEGRAM_CSS }} />

          <div className="tg-hero" style={{ marginBottom: 14, borderRadius: 14, padding: "14px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: 10, fontWeight: 700, color: P.fgFaint, letterSpacing: "0.08em", textTransform: "uppercase" }}>Telegram Network</p>
              <p style={{ margin: "2px 0 0", fontSize: 13, fontWeight: 700, color: P.fg }}>Bot, Team Alerts, and Client Groups</p>
              <p style={{ margin: "2px 0 0", fontSize: 11, color: P.fgDim }}>Real-time alerts with template-driven messages · {connectedClients}/{clients.length} clients connected</p>
              <button
                onClick={exportDefaults}
                style={{ marginTop: 8, display: "inline-flex", alignItems: "center", gap: 5, padding: "5px 12px", borderRadius: 8, border: `1px solid ${P.borderBright}`, background: P.surface, fontSize: 11, fontWeight: 600, color: P.fgDim, cursor: "pointer" }}
              >
                <Download style={{ width: 11, height: 11 }} />
                Export Default Templates
              </button>
            </div>
            <div className="tg-logo-wrap" style={{ position: "relative", width: 42, height: 42, flexShrink: 0 }}>
              <div className="tg-logo-core" style={{ width: 42, height: 42, borderRadius: 12, background: "linear-gradient(145deg, #1D4ED8, #0ea5e9)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 18px rgba(29,78,216,0.3)" }}>
                <Bot style={{ width: 19, height: 19, color: "#fff" }} />
              </div>
              <div className="tg-orbit" style={{ position: "absolute", left: "50%", top: "50%", transformOrigin: "center" }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#0ea5e9", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 0 0 3px rgba(14,165,233,0.18)" }}>
                  <Send style={{ width: 6, height: 6, color: "#fff" }} />
                </div>
              </div>
            </div>
          </div>

          {/* Global toast */}
          {globalToast && (
            <div style={{ marginBottom: 16 }}>
              <Toast ok={globalToast.ok} msg={globalToast.msg} onClose={() => setGlobalToast(null)} />
            </div>
          )}

          {/* ── Tab bar ── */}
          <div style={{ display: "flex", gap: 4, marginBottom: 20, background: P.surface, border: `1px solid ${P.border}`, borderRadius: 12, padding: 4, maxWidth: 760 }}>
            {TABS.map(t => (
              <button key={t.key} onClick={() => setActiveTab(t.key)} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "8px 10px", borderRadius: 9, border: "none", background: activeTab === t.key ? P.blue : "transparent", color: activeTab === t.key ? "white" : P.fgDim, fontSize: 12, fontWeight: 600, cursor: "pointer", transition: "all .15s", position: "relative" }}>
                <t.icon style={{ width: 13, height: 13 }} />{t.label}
                {t.badge !== undefined && (
                  <span style={{ position: "absolute", top: 4, right: 8, minWidth: 16, height: 16, borderRadius: 99, background: activeTab === t.key ? "rgba(255,255,255,0.3)" : "#ef4444", color: "white", fontSize: 9, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px" }}>
                    {t.badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* ══════════════ TAB: TEAM ALERTS ══════════════ */}
          {activeTab === "team" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4 items-start">
                <SectionCard
                  icon={<Bot style={{ width: 16, height: 16, color: P.blue }} />}
                  title="Telegram Bot Configuration"
                  description="One bot handles all notifications — team and per-client groups"
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
                    <FieldRow label="Bot Token" hint="Get your token from @BotFather on Telegram">
                      <input
                        type="password"
                        value={settings.telegram_bot_token}
                        onChange={e => setSettings(s => ({ ...s, telegram_bot_token: e.target.value }))}
                        placeholder="1234567890:ABC-DEF…"
                        style={{ width: "100%", padding: "8px 12px", borderRadius: 9, border: `1px solid ${P.borderBright}`, fontSize: 13, fontFamily: "monospace", background: P.surface, color: P.fg, outline: "none", boxSizing: "border-box" }}
                      />
                    </FieldRow>
                    <FieldRow label="Internal Team Group ID" hint="The Telegram group for your internal team (check-in / check-out / birthday alerts)">
                      <input
                        value={settings.telegram_group_id}
                        onChange={e => setSettings(s => ({ ...s, telegram_group_id: e.target.value }))}
                        placeholder="-1001234567890"
                        style={{ width: "100%", padding: "8px 12px", borderRadius: 9, border: `1px solid ${P.borderBright}`, fontSize: 13, fontFamily: "monospace", background: P.surface, color: P.fg, outline: "none", boxSizing: "border-box" }}
                      />
                    </FieldRow>

                    <div style={{ display: "flex", alignItems: "center", gap: 10, paddingTop: 4 }}>
                      <button
                        onClick={handleTestConn} disabled={testing || !settings.telegram_bot_token || !settings.telegram_group_id}
                        style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 16px", borderRadius: 9, border: `1px solid ${P.borderBright}`, background: P.surface, fontSize: 12, fontWeight: 600, color: P.fgDim, cursor: "pointer", opacity: testing || !botConfigured ? 0.6 : 1 }}
                      >
                        {testing ? <Loader2 style={{ width: 13, height: 13 }} className="animate-spin" /> : <Radio style={{ width: 13, height: 13 }} />}
                        {testing ? "Testing…" : "Test Connection"}
                      </button>
                      {connTestResult && (
                        <span style={{ fontSize: 12, fontWeight: 600, color: connTestResult.success ? "#059669" : "#dc2626", display: "flex", alignItems: "center", gap: 5 }}>
                          {connTestResult.success ? <CheckCircle2 style={{ width: 13, height: 13 }} /> : <AlertCircle style={{ width: 13, height: 13 }} />}
                          {connTestResult.message}
                        </span>
                      )}
                    </div>
                  </div>
                </SectionCard>

                <SectionCard
                  icon={<Settings style={{ width: 16, height: 16, color: "#8b5cf6" }} />}
                  title="How It Works"
                  accent="#8b5cf6"
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {[
                      { icon: "🤖", title: "One Bot, Multiple Groups", desc: "Add your bot to each Telegram group (team group + per-client groups). The same bot token is used for all." },
                      { icon: "👥", title: "Team Group", desc: "Check-in / check-out / birthday alerts go to your internal team group (configured above)." },
                      { icon: "📬", title: "Client Groups", desc: "Each client has their own group. Request alerts and delivery status updates are sent to that group." },
                      { icon: "🔑", title: "Get Group ID", desc: "Add @userinfobot to the group and type /start — it will reply with the group's chat ID." },
                    ].map(row => (
                      <div key={row.title} style={{ display: "flex", gap: 12, padding: "10px 14px", borderRadius: 10, background: P.bg }}>
                        <span style={{ fontSize: 18, flexShrink: 0 }}>{row.icon}</span>
                        <div>
                          <p style={{ fontSize: 12, fontWeight: 700, color: P.fg, margin: "0 0 2px" }}>{row.title}</p>
                          <p style={{ fontSize: 12, color: P.fgDim, margin: 0 }}>{row.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </SectionCard>
              </div>

              <SectionCard
                icon={<Bell style={{ width: 16, height: 16, color: "#8b5cf6" }} />}
                title="Team Notification Modules"
                description="Sent to your internal team Telegram group"
                accent="#8b5cf6"
              >
                <div className="grid grid-cols-1 xl:grid-cols-[1fr,360px] gap-4 items-start">
                  {/* Left: attendance + birthday modules */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <NotifModule
                      icon="✅" label="Check-in" description="Alert when an employee checks in"
                      enabled={settings.checkin_notification} onToggle={v => setSettings(s => ({ ...s, checkin_notification: v }))}
                      template={settings.checkin_message_template} onTemplateChange={v => setSettings(s => ({ ...s, checkin_message_template: v }))}
                      variables="{name}, {time}, {status}, {active_deliveries}"
                      onTest={() => handleTestTemplate("checkin", settings.checkin_message_template)}
                      testing={testingTemplate === "checkin"} testResult={templateTestResults["checkin"] ?? null}
                    />
                    <NotifModule
                      icon="👋" label="Check-out" description="Alert on clock-out with full daily task summary"
                      enabled={settings.checkout_notification} onToggle={v => setSettings(s => ({ ...s, checkout_notification: v }))}
                      template={settings.checkout_message_template} onTemplateChange={v => setSettings(s => ({ ...s, checkout_message_template: v }))}
                      variables="{name}, {time}, {hours}, {total_tasks}, {completed_tasks}, {pending_tasks}, {completion_rate}, {completed_task_list}, {pending_task_list}"
                      onTest={() => handleTestTemplate("checkout", settings.checkout_message_template)}
                      testing={testingTemplate === "checkout"} testResult={templateTestResults["checkout"] ?? null}
                    />
                    <NotifModule
                      icon="🎂" label="Birthday" description="Send birthday wishes on an employee's special day"
                      enabled={settings.birthday_notification} onToggle={v => setSettings(s => ({ ...s, birthday_notification: v }))}
                      template={settings.birthday_message_template} onTemplateChange={v => setSettings(s => ({ ...s, birthday_message_template: v }))}
                      variables="{name}"
                      onTest={() => handleTestTemplate("birthday", settings.birthday_message_template)}
                      testing={testingTemplate === "birthday"} testResult={templateTestResults["birthday"] ?? null}
                    />
                  </div>

                  {/* Right: Today's Schedule — always shows template */}
                  <div style={{ border: `1px solid ${settings.todays_schedule_notification ? P.blueSoft : P.border}`, borderRadius: 12, padding: "14px 16px", background: settings.todays_schedule_notification ? P.blueLight : "transparent", transition: "all .2s", display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 20 }}>📅</span>
                        <div>
                          <p style={{ fontSize: 13, fontWeight: 600, color: P.fg, margin: 0 }}>Today's Schedule</p>
                          <p style={{ fontSize: 11, color: P.fgDim, margin: 0 }}>Send today's event lineup every morning at 07:00</p>
                        </div>
                      </div>
                      <Switch
                        checked={settings.todays_schedule_notification}
                        onCheckedChange={v => setSettings(s => ({ ...s, todays_schedule_notification: v }))}
                      />
                    </div>
                    <textarea
                      value={settings.todays_schedule_message_template}
                      onChange={e => setSettings(s => ({ ...s, todays_schedule_message_template: e.target.value }))}
                      rows={8}
                      style={{ width: "100%", fontSize: 12, fontFamily: "monospace", padding: "8px 10px", borderRadius: 8, border: `1px solid ${P.borderBright}`, background: P.surface, color: P.fg, resize: "vertical", boxSizing: "border-box", outline: "none" }}
                    />
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <p style={{ fontSize: 10, color: P.fgFaint, margin: 0, flex: 1 }}>
                        Variables: <code style={{ background: "rgba(0,0,0,0.05)", padding: "1px 5px", borderRadius: 3 }}>{"{date}"}, {"{event_count}"}, {"{events_list}"}</code>
                      </p>
                      <button
                        onClick={() => handleTestTemplate("todays_schedule", settings.todays_schedule_message_template)}
                        disabled={testingTemplate === "todays_schedule"}
                        style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 11px", borderRadius: 7, border: `1px solid ${P.borderBright}`, background: P.surface, fontSize: 11, fontWeight: 600, color: P.fgDim, cursor: testingTemplate === "todays_schedule" ? "not-allowed" : "pointer", opacity: testingTemplate === "todays_schedule" ? 0.6 : 1 }}
                      >
                        {testingTemplate === "todays_schedule" ? <Loader2 style={{ width: 11, height: 11 }} className="animate-spin" /> : <Send style={{ width: 11, height: 11 }} />}
                        {testingTemplate === "todays_schedule" ? "Sending…" : "Test"}
                      </button>
                    </div>
                    {templateTestResults["todays_schedule"] && (
                      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, padding: "6px 10px", borderRadius: 7, background: templateTestResults["todays_schedule"].success ? "rgba(5,150,105,0.07)" : "rgba(220,38,38,0.07)", color: templateTestResults["todays_schedule"].success ? "#065f46" : "#dc2626" }}>
                        {templateTestResults["todays_schedule"].success ? <CheckCircle2 style={{ width: 12, height: 12 }} /> : <AlertCircle style={{ width: 12, height: 12 }} />}
                        {templateTestResults["todays_schedule"].message}
                      </div>
                    )}
                    <p style={{ fontSize: 11, color: P.fgFaint, margin: 0, paddingTop: 4, borderTop: `1px solid ${P.border}` }}>
                      Runs automatically at <strong>07:00</strong> every day via the scheduler.
                    </p>
                  </div>
                </div>
              </SectionCard>

              <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4 items-start">
                <SectionCard
                  icon={<MessageCircle style={{ width: 16, height: 16, color: "#7c3aed" }} />}
                  title="Secondary Internal Alert Group"
                  description="Use a separate Telegram group for announcements with its own template"
                  accent="#7c3aed"
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div>
                      <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: P.fg }}>Enable Secondary Group</p>
                      <p style={{ margin: "2px 0 0", fontSize: 11, color: P.fgDim }}>Template test and announcement sending use this group ID.</p>
                    </div>
                    <Switch
                      checked={settings.internal_alert_notification}
                      onCheckedChange={v => setSettings(s => ({ ...s, internal_alert_notification: v }))}
                    />
                  </div>

                  <FieldRow label="Secondary Internal Group ID" hint="Separate internal announcements group, e.g. operations-only broadcast room">
                    <input
                      value={settings.internal_alert_group_id}
                      onChange={e => setSettings(s => ({ ...s, internal_alert_group_id: e.target.value }))}
                      placeholder="-1001234567890"
                      style={{ width: "100%", padding: "8px 12px", borderRadius: 9, border: `1px solid ${P.borderBright}`, fontSize: 13, fontFamily: "monospace", background: P.surface, color: P.fg, outline: "none", boxSizing: "border-box" }}
                    />
                  </FieldRow>

                  <div style={{ border: `1px solid ${settings.internal_alert_notification ? P.blueSoft : P.border}`, borderRadius: 10, padding: "10px 12px", background: settings.internal_alert_notification ? P.blueLight : "transparent" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 7 }}>
                      <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: P.fg }}>Internal Alert Template</p>
                      <button
                        onClick={() => handleTestTemplate("internal_alert", settings.internal_alert_message_template)}
                        disabled={testingTemplate === "internal_alert" || !botConfigured || !settings.internal_alert_group_id.trim()}
                        style={{ display: "flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 7, border: `1px solid ${P.borderBright}`, background: P.surface, fontSize: 11, fontWeight: 600, color: P.fgDim, cursor: testingTemplate === "internal_alert" || !botConfigured || !settings.internal_alert_group_id.trim() ? "not-allowed" : "pointer", opacity: testingTemplate === "internal_alert" || !botConfigured || !settings.internal_alert_group_id.trim() ? 0.5 : 1 }}
                      >
                        {testingTemplate === "internal_alert" ? <Loader2 style={{ width: 10, height: 10 }} className="animate-spin" /> : <Send style={{ width: 10, height: 10 }} />}
                        {testingTemplate === "internal_alert" ? "Testing..." : "Test"}
                      </button>
                    </div>
                    <textarea
                      value={settings.internal_alert_message_template}
                      onChange={e => setSettings(s => ({ ...s, internal_alert_message_template: e.target.value }))}
                      rows={6}
                      style={{ width: "100%", fontSize: 12, fontFamily: "monospace", padding: "8px 10px", borderRadius: 8, border: `1px solid ${P.borderBright}`, background: P.surface, color: P.fg, resize: "vertical", boxSizing: "border-box", outline: "none" }}
                    />
                    <p style={{ fontSize: 10, color: P.fgFaint, margin: "4px 0 0" }}>Variables: {'{announcement}'}, {'{date}'}, {'{time}'}</p>
                    {templateTestResults["internal_alert"] && (
                      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, padding: "6px 10px", borderRadius: 7, background: templateTestResults["internal_alert"].success ? "rgba(5,150,105,0.07)" : "rgba(220,38,38,0.07)", color: templateTestResults["internal_alert"].success ? "#065f46" : "#dc2626", marginTop: 8 }}>
                        {templateTestResults["internal_alert"].success ? <CheckCircle2 style={{ width: 12, height: 12 }} /> : <AlertCircle style={{ width: 12, height: 12 }} />}
                        {templateTestResults["internal_alert"].message}
                      </div>
                    )}
                  </div>

                  <NotifModule
                    icon="📦" label="Delivery Assigned" description="Alert when a deliverable is assigned to a staff member"
                    enabled={settings.assignment_delivery_notification} onToggle={v => setSettings(s => ({ ...s, assignment_delivery_notification: v }))}
                    template={settings.assignment_delivery_message_template} onTemplateChange={v => setSettings(s => ({ ...s, assignment_delivery_message_template: v }))}
                    variables="{staff_name}, {delivery_name}, {contract}, {client_name}, {due_date}, {date}, {time}"
                    onTest={() => handleTestTemplate("assignment_delivery", settings.assignment_delivery_message_template)}
                    testing={testingTemplate === "assignment_delivery"} testResult={templateTestResults["assignment_delivery"] ?? null}
                  />

                  <NotifModule
                    icon="📋" label="Task Assigned" description="Alert when a task is assigned to a staff member"
                    enabled={settings.assignment_task_notification} onToggle={v => setSettings(s => ({ ...s, assignment_task_notification: v }))}
                    template={settings.assignment_task_message_template} onTemplateChange={v => setSettings(s => ({ ...s, assignment_task_message_template: v }))}
                    variables="{staff_name}, {task_title}, {delivery_name}, {contract}, {client_name}, {due_date}, {date}, {time}"
                    onTest={() => handleTestTemplate("assignment_task", settings.assignment_task_message_template)}
                    testing={testingTemplate === "assignment_task"} testResult={templateTestResults["assignment_task"] ?? null}
                  />

                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: P.fgDim }}>Announcement</label>
                    <textarea
                      value={internalAnnouncement}
                      onChange={e => { if (e.target.value.length <= 4096) setInternalAnnouncement(e.target.value) }}
                      disabled={!botConfigured || !settings.internal_alert_group_id.trim() || internalAlertSending}
                      placeholder="Type announcement for the secondary internal group..."
                      rows={3}
                      style={{ width: "100%", fontSize: 13, padding: "10px 12px", borderRadius: 8, border: `1px solid ${P.borderBright}`, background: botConfigured ? P.surface : "rgba(0,0,0,0.03)", color: P.fg, resize: "vertical", boxSizing: "border-box", outline: "none", fontFamily: "inherit", opacity: (!botConfigured || !settings.internal_alert_group_id.trim()) ? 0.6 : 1 }}
                    />
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <span style={{ fontSize: 11, color: P.fgFaint }}>{internalAnnouncement.length}/4096</span>
                      <button
                        onClick={handleSendInternalAlert}
                        disabled={!botConfigured || !settings.internal_alert_group_id.trim() || internalAlertSending || !internalAnnouncement.trim()}
                        style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 18px", borderRadius: 8, background: "#7c3aed", color: "white", border: "none", fontSize: 13, fontWeight: 700, cursor: (!botConfigured || !settings.internal_alert_group_id.trim() || internalAlertSending || !internalAnnouncement.trim()) ? "not-allowed" : "pointer", opacity: (!botConfigured || !settings.internal_alert_group_id.trim() || internalAlertSending || !internalAnnouncement.trim()) ? 0.5 : 1 }}
                      >
                        {internalAlertSending ? <Loader2 style={{ width: 14, height: 14 }} className="animate-spin" /> : <Send style={{ width: 14, height: 14 }} />}
                        {internalAlertSending ? "Sending…" : "Send Announcement"}
                      </button>
                    </div>
                    {internalAlertResult && (
                      <Toast ok={internalAlertResult.ok} msg={internalAlertResult.msg} onClose={() => setInternalAlertResult(null)} />
                    )}
                  </div>
                  </div>
                </SectionCard>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button onClick={handleSave} disabled={saving} style={{ display: "flex", alignItems: "center", gap: 7, padding: "9px 22px", borderRadius: 10, background: P.blue, color: "white", border: "none", fontSize: 13, fontWeight: 700, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}>
                  {saving ? <Loader2 style={{ width: 14, height: 14 }} className="animate-spin" /> : <Save style={{ width: 14, height: 14 }} />}
                  {saving ? "Saving…" : "Save Team Settings"}
                </button>
              </div>
            </div>
          )}

          {/* ══════════════ TAB: CLIENT GROUPS ══════════════ */}
          {activeTab === "clients" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {!botConfigured && (
                <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", borderRadius: 10, background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)", fontSize: 13, color: "#b45309" }}>
                  <AlertCircle style={{ width: 14, height: 14, flexShrink: 0 }} />
                  Configure the bot token in <button onClick={() => setActiveTab("team")} style={{ background: "none", border: "none", fontWeight: 700, color: "#b45309", cursor: "pointer", padding: 0, textDecoration: "underline" }}>Bot + Team Alerts</button> before setting up client groups.
                </div>
              )}

              <div className="grid grid-cols-1 2xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-4 items-start">
                <SectionCard
                  icon={<Building2 style={{ width: 16, height: 16, color: "#059669" }} />}
                  title="Client Telegram Groups"
                  description={`Each client has one Telegram group — set its ID to enable request alerts and delivery status updates · ${connectedClients}/${clients.length} connected`}
                  accent="#059669"
                >
                  {clientsLoading ? (
                    <div style={{ display: "flex", justifyContent: "center", padding: "32px 0" }}>
                      <Loader2 style={{ width: 22, height: 22, color: P.fgFaint }} className="animate-spin" />
                    </div>
                  ) : clients.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "32px 0", color: P.fgFaint }}>
                      <MessageCircle style={{ width: 32, height: 32, margin: "0 auto 10px" }} />
                      <p style={{ fontSize: 13 }}>No clients found. Add clients in CRM first.</p>
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {clients.map(client => (
                        <ClientGroupRow
                          key={client.id}
                          client={client}
                          botConfigured={botConfigured}
                          onSaved={updated => setClients(prev => prev.map(c => c.id === updated.id ? updated : c))}
                        />
                      ))}
                    </div>
                  )}
                </SectionCard>

                {/* What clients receive */}
                <SectionCard
                  icon={<Zap style={{ width: 16, height: 16, color: "#f59e0b" }} />}
                  title="What Each Client Group Receives"
                  accent="#f59e0b"
                >
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
                    {[
                      { icon: "⚡", title: "New Request Alert", desc: "Sent when a client submits a work request via the client portal", toggle: "Requests" },
                      { icon: "📦", title: "Delivery Status Update", desc: "Sent when a deliverable status changes (In Progress → Review → Done)", toggle: "Deliveries" },
                    ].map(item => (
                      <div key={item.title} style={{ padding: "12px 14px", borderRadius: 10, background: P.bg, border: `1px solid ${P.border}` }}>
                        <p style={{ fontSize: 20, margin: "0 0 6px" }}>{item.icon}</p>
                        <p style={{ fontSize: 12, fontWeight: 700, color: P.fg, margin: "0 0 4px" }}>{item.title}</p>
                        <p style={{ fontSize: 11, color: P.fgDim, margin: "0 0 6px" }}>{item.desc}</p>
                        <span style={{ fontSize: 10, fontWeight: 700, color: P.blue, background: P.blueLight, padding: "2px 7px", borderRadius: 99 }}>Toggle: "{item.toggle}"</span>
                      </div>
                    ))}
                  </div>
                </SectionCard>
              </div>
            </div>
          )}

      </div>
    </div>
  )
}
