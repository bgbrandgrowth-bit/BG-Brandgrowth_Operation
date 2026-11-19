"use client"

import React, { useState } from "react"
import {
  X, Check, ArrowRight, XCircle, Clock, Globe, MessageSquare,
  Users, Bell, Building2, Package, Tag, FileText, Calendar,
  Trash2, Loader2, ExternalLink, ShieldCheck, AlertCircle
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  productionApi,
  classifyClientRequest,
  type InboxItem, type InboxStatus, type InboxSource
} from "@/lib/production-api"
import { appConfirm } from "@/lib/app-dialog"

interface InboxDetailSidePanelProps {
  item: InboxItem | null
  onClose: () => void
  onApproved: (id: number) => void
  onRejected: (id: number) => void
  onConvert: (item: InboxItem) => void
  onDeleted: (id: number) => void
}

const STATUS_CONFIG: Record<string, { label: string; badge: string; dot: string }> = {
  new:       { label: "New Incoming", badge: "bg-blue-50 text-blue-700 border-blue-200", dot: "bg-blue-500" },
  approved:  { label: "Ready to Convert", badge: "bg-amber-50 text-amber-800 border-amber-200", dot: "bg-amber-500" },
  converted: { label: "Converted", badge: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  rejected:  { label: "Rejected", badge: "bg-red-50 text-red-600 border-red-200", dot: "bg-red-400" },
  notification: { label: "System Alert", badge: "bg-purple-50 text-purple-700 border-purple-200", dot: "bg-purple-500" },
}

const SOURCE_ICONS: Record<string, React.ElementType> = {
  client_portal: Globe,
  telegram: MessageSquare,
  internal: Users,
  system: Bell,
}

const PRIORITY_BADGE: Record<string, string> = {
  urgent: "bg-red-50 text-red-700 border-red-200 font-bold",
  high:   "bg-orange-50 text-orange-700 border-orange-200",
  medium: "bg-yellow-50 text-yellow-700 border-yellow-200",
  low:    "bg-slate-50 text-slate-600 border-slate-200",
}

const SERVICE_COLORS: Record<string, string> = {
  "Performance Marketing" : "bg-amber-100 text-amber-700 border-amber-200",
  "Photo Shooting"        : "bg-purple-100 text-purple-700 border-purple-200",
  "Content Creation"      : "bg-green-100 text-green-700 border-green-200",
  "Design Production"     : "bg-violet-100 text-violet-700 border-violet-200",
  "Video Production"      : "bg-red-100 text-red-700 border-red-200",
  "Social Media"          : "bg-blue-100 text-blue-700 border-blue-200",
  "Digital Marketing"     : "bg-indigo-100 text-indigo-700 border-indigo-200",
  "IT Support"            : "bg-teal-100 text-teal-700 border-teal-200",
  "Strategy and Planning" : "bg-cyan-100 text-cyan-700 border-cyan-200",
  "Artworks logo"         : "bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200",
  "System Alert"          : "bg-purple-100 text-purple-700 border-purple-200",
  "Service Not Specified" : "bg-slate-100 text-slate-600 border-slate-200",
  design                  : "bg-violet-100 text-violet-700 border-violet-200",
  video                   : "bg-red-100 text-red-700 border-red-200",
  post                    : "bg-blue-100 text-blue-700 border-blue-200",
  ads                     : "bg-amber-100 text-amber-700 border-amber-200",
  copy                    : "bg-green-100 text-green-700 border-green-200",
  other                   : "bg-gray-100 text-gray-600 border-gray-200",
}

function getServiceBadgeColor(name?: string | null): string {
  if (!name) return "bg-slate-100 text-slate-600 border-slate-200";
  if (SERVICE_COLORS[name]) return SERVICE_COLORS[name];
  const match = Object.keys(SERVICE_COLORS).find(k => k.toLowerCase() === name.toLowerCase());
  if (match) return SERVICE_COLORS[match];
  return "bg-indigo-50 text-indigo-700 border-indigo-200";
}

export default function InboxDetailSidePanel({
  item,
  onClose,
  onApproved,
  onRejected,
  onConvert,
  onDeleted,
}: InboxDetailSidePanelProps) {
  const [acting, setActing] = useState(false)

  if (!item) return null

  const queue = classifyClientRequest(item)
  const SourceIcon = SOURCE_ICONS[item.source] ?? Users
  const statusCfg = STATUS_CONFIG[queue] ?? STATUS_CONFIG[item.status] ?? { label: item.status, badge: "bg-slate-100 text-slate-700", dot: "bg-slate-400" }
  const serviceName = item.service_name || (item.type === "notification" ? "System Alert" : "Service Not Specified")

  const handleApprove = async () => {
    setActing(true)
    try {
      await onApproved(item.id)
    } finally {
      setActing(false)
    }
  }

  const handleReject = async () => {
    setActing(true)
    try {
      await onRejected(item.id)
    } finally {
      setActing(false)
    }
  }

  const handleDelete = async () => {
    if (!(await appConfirm(`Move request "${item.title}" to Recycle Bin?`))) return
    onDeleted(item.id)
    onClose()
  }

  return (
    <aside className="w-[440px] xl:w-[480px] flex-shrink-0 bg-white border-l border-slate-200/80 flex flex-col h-full z-20 shadow-2xl overflow-hidden animate-in slide-in-from-right duration-200">
      {/* ── Top Header ── */}
      <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/70">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-slate-400 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
            #REQ-{item.id}
          </span>
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${statusCfg.badge}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
            <span>{statusCfg.label}</span>
          </span>
        </div>

        <button
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
          title="Close detail panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* ── Action Bar for Approval/Conversion ── */}
      {(queue === "new" || queue === "approved" || queue === "rejected") && (
        <div className="px-5 py-3 bg-blue-50/40 border-b border-blue-100 flex items-center justify-between gap-2">
          {queue === "new" && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="text-xs h-8 text-red-600 border-red-200 hover:bg-red-50 gap-1.5"
                onClick={handleReject}
                disabled={acting}
              >
                <XCircle className="w-3.5 h-3.5" /> Reject
              </Button>
              <Button
                size="sm"
                className="text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 font-semibold"
                onClick={handleApprove}
                disabled={acting}
              >
                {acting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} Approve Request
              </Button>
            </>
          )}

          {queue === "approved" && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="text-xs h-8 text-red-600 border-red-200 hover:bg-red-50 gap-1.5"
                onClick={handleReject}
                disabled={acting}
              >
                <XCircle className="w-3.5 h-3.5" /> Reject
              </Button>
              <Button
                size="sm"
                className="text-xs h-8 bg-blue-600 hover:bg-blue-700 text-white gap-1.5 font-semibold shadow-2xs"
                onClick={() => onConvert(item)}
              >
                <ArrowRight className="w-3.5 h-3.5" /> Convert to Deliverable
              </Button>
            </>
          )}

          {queue === "rejected" && (
            <>
              <span className="text-xs text-red-600 font-medium">Request is currently rejected</span>
              <Button
                size="sm"
                className="text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 font-semibold"
                onClick={handleApprove}
                disabled={acting}
              >
                {acting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} Re-approve
              </Button>
            </>
          )}
        </div>
      )}

      {/* Converted Deliverable Notification */}
      {queue === "converted" && (
        <div className="px-5 py-3 bg-emerald-50 border-b border-emerald-100 flex items-center gap-2 text-xs text-emerald-800 font-medium">
          <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>Successfully converted to Deliverable #{item.converted_deliverable_id}</span>
        </div>
      )}

      {/* ── Scrollable Body ── */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 text-sm">
        {/* Title Section */}
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-2">
            <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold border ${getServiceBadgeColor(serviceName)}`}>
              {serviceName}
            </span>
            {item.service_type && (
              <span className="text-[10px] px-2 py-0.5 rounded-md font-medium bg-slate-100 text-slate-700 border border-slate-200">
                {item.service_type}
              </span>
            )}
          </div>
          <h1 className="text-base font-bold text-slate-900 leading-snug break-words">
            {item.title}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Received {new Date(item.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
          </p>
        </div>

        {/* ── Key Properties Card ── */}
        <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs">
          {/* Priority */}
          <div>
            <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
              Priority
            </label>
            <span className={`inline-block px-2 py-0.5 rounded-full font-semibold capitalize border ${PRIORITY_BADGE[item.priority || "medium"] ?? "bg-slate-100 text-slate-600"}`}>
              {item.priority || "Medium"}
            </span>
          </div>

          {/* Intake Source */}
          <div>
            <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
              Source
            </label>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white border border-slate-200 font-medium text-slate-700">
              <SourceIcon className="w-3.5 h-3.5 text-blue-500" />
              <span className="capitalize">{item.source.replace(/_/g, " ")}</span>
            </span>
          </div>

          {/* Service */}
          <div>
            <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
              Service
            </label>
            <div className="font-semibold text-slate-700 bg-white border border-slate-200 rounded-md px-2 py-1 truncate">
              {serviceName}
            </div>
          </div>

          {/* Service Type */}
          {item.service_type && (
            <div>
              <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                Service Type
              </label>
              <div className="font-medium text-slate-700 bg-white border border-slate-200 rounded-md px-2 py-1 truncate">
                {item.service_type}
              </div>
            </div>
          )}

          {/* Due Date */}
          {item.due_date && (
            <div>
              <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                Requested Due Date
              </label>
              <div className="font-medium text-slate-700 bg-white border border-slate-200 rounded-md px-2 py-1 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-slate-400" />
                <span>{new Date(item.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
              </div>
            </div>
          )}
        </div>

        {/* ── Context & Contract Info ── */}
        <div className="p-3.5 bg-blue-50/50 border border-blue-100 rounded-xl space-y-2">
          <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">Contract Details</span>
          {item.client_name && (
            <div className="flex items-center gap-2 text-xs text-slate-800">
              <Building2 className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
              <span className="font-semibold">{item.client_name}</span>
            </div>
          )}
          {item.contract_title && (
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Package className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
              <span>{item.contract_title}</span>
            </div>
          )}
          {item.requested_by && (
            <div className="flex items-center gap-2 text-xs text-slate-600 pt-1 border-t border-blue-100/60">
              <Users className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
              <span className="text-slate-400">Requested by:</span>
              <span className="font-medium text-slate-700">{item.requested_by}</span>
            </div>
          )}
          {item.assigned_to_name && (
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Users className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
              <span className="text-slate-400">Triage Assignee:</span>
              <span className="font-medium text-slate-700">{item.assigned_to_name}</span>
            </div>
          )}
        </div>

        {/* ── Description / Content Section ── */}
        <div>
          <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 mb-2">
            <FileText className="w-3.5 h-3.5" /> Request Description
          </label>
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 leading-relaxed whitespace-pre-wrap min-h-[90px]">
            {item.description || item.notes || <span className="text-slate-400 italic">No detailed description provided with this request.</span>}
          </div>
        </div>

        {/* ── Custom Field Specifications (if any) ── */}
        {item.notes && item.description && item.notes !== item.description && (
          <div>
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 mb-2">
              <Tag className="w-3.5 h-3.5" /> Intake Notes / Form Data
            </label>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 whitespace-pre-wrap font-mono">
              {item.notes}
            </div>
          </div>
        )}
      </div>

      {/* ── Bottom Action Footer ── */}
      <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between">
        <button
          onClick={handleDelete}
          className="text-xs text-red-500 hover:text-red-700 hover:bg-red-50 px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 font-medium"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Move to Trash</span>
        </button>
        <Button variant="outline" size="sm" className="text-xs h-8" onClick={onClose}>
          Close
        </Button>
      </div>
    </aside>
  )
}
