"use client"

import React, { useState, useEffect, useCallback, useMemo } from "react"
import { Download, X, FileText, Maximize2, Minimize2, Loader2, Check, Copy, Printer, FileSpreadsheet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import * as XLSX from "xlsx"
import { registerKhmerPdfFont, KHMER_PDF_FONT } from "@/lib/pdf-khmer-font"
import type { ProdDeliverable, ProdTask } from "@/lib/production-api"

type MyDeliverable = ProdDeliverable & {
  crm_contract_id: number
  contract_title: string
  client_name: string
  is_owner?: boolean
}

type ParsedFormField = {
  label: string
  value: string
}

const COMPANY_NAME = "BG Operation"

function formatDate(date: string | null | undefined) {
  if (!date) return "No due date"
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

function sanitizeFileName(name: string | null | undefined, fallback = "Deliverable") {
  const clean = String(name || fallback)
    .replace(/[/\\?%*:|"<>]/g, "_")
    .trim()
    .slice(0, 50)
  return clean || fallback
}

function parseFormFieldsFromNotes(notes: string | null | undefined): ParsedFormField[] {
  const source = String(notes ?? "").trim()
  if (!source) return []

  const lines = source
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)

  const pairs: ParsedFormField[] = []
  for (const line of lines) {
    const idx = line.indexOf(":")
    if (idx <= 0) continue
    const label = line.slice(0, idx).trim()
    const value = line.slice(idx + 1).trim()
    if (!label || !value) continue
    pairs.push({ label, value })
  }

  return pairs
}

function renderTextWithClickableLinks(text: string) {
  if (!text) return null
  const urlRegex = /(https?:\/\/[^\s]+)/g
  const parts = text.split(urlRegex)
  return parts.map((part, i) => {
    if (part.match(urlRegex)) {
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:text-blue-800 underline font-medium break-all"
          onClick={e => e.stopPropagation()}
        >
          {part}
        </a>
      )
    }
    return part
  })
}

// Safely trigger download and defer blob revocation so browser finishes writing to disk
function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  // Keep object URL alive for 60 seconds so browser download manager finishes saving file
  setTimeout(() => {
    try {
      URL.revokeObjectURL(url)
    } catch {}
  }, 60_000)
}

interface RequestDetailModalProps {
  open: boolean
  deliverable: MyDeliverable | null
  onClose: () => void
  onEditScript?: (initialText: string) => void
}

export function RequestDetailModal({
  open,
  deliverable,
  onClose,
  onEditScript,
}: RequestDetailModalProps) {
  const [isExportingCsv, setIsExportingCsv] = useState(false)
  const [isExportingExcel, setIsExportingExcel] = useState(false)
  const [isExportingPdf, setIsExportingPdf] = useState(false)
  const [isMaximized, setIsMaximized] = useState(false)
  const [copiedCaption, setCopiedCaption] = useState(false)

  // Close on Escape key
  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [open, onClose])

  const rawNotes = useMemo(() => {
    if (!deliverable) return ""
    return deliverable.request_notes ?? deliverable.notes ?? ""
  }, [deliverable])

  const requestFormFields = useMemo(() => {
    return parseFormFieldsFromNotes(rawNotes)
  }, [rawNotes])

  const uniqueTaskAssignees = useMemo(() => {
    if (!deliverable) return []
    const tasks = (deliverable.tasks ?? []) as ProdTask[]
    const names = new Set<string>()
    tasks.forEach(t => {
      if (t.assignee_name) names.add(t.assignee_name)
      if (Array.isArray(t.assignees)) {
        t.assignees.forEach(a => { if (a.name) names.add(a.name) })
      }
    })
    return Array.from(names)
  }, [deliverable])

  // 1. Export Excel (.xlsx) — Native Excel format with perfect columns and Khmer font support
  const handleExportExcel = useCallback(async () => {
    if (!deliverable || isExportingExcel) return
    setIsExportingExcel(true)
    try {
      const overviewData: { Section: string; Field: string; Value: string }[] = [
        { Section: "Deliverable Info", Field: "Deliverable Title", Value: deliverable.name || "" },
        { Section: "Deliverable Info", Field: "Record ID", Value: String(deliverable.id) },
        { Section: "Deliverable Info", Field: "Due Date", Value: formatDate(deliverable.due_date) },
        { Section: "Deliverable Info", Field: "Request Date", Value: formatDate(deliverable.request_date) },
        { Section: "Deliverable Info", Field: "Requested By", Value: deliverable.requested_by_name ?? deliverable.requested_by ?? "-" },
        { Section: "Deliverable Info", Field: "Assigned Handler", Value: deliverable.assigned_to_name ?? deliverable.assigned_team ?? "Unassigned" },
        { Section: "Deliverable Info", Field: "Period", Value: deliverable.period_month ?? "-" },
        { Section: "Deliverable Info", Field: "Template", Value: deliverable.template_name ?? "Manual" },
        { Section: "Deliverable Info", Field: "Client", Value: deliverable.client_name ?? "-" },
        { Section: "Deliverable Info", Field: "Contract", Value: deliverable.contract_title ?? "-" },
        { Section: "Deliverable Info", Field: "Task Assignees", Value: uniqueTaskAssignees.length > 0 ? uniqueTaskAssignees.join(", ") : "None" },
      ]

      if (requestFormFields.length > 0) {
        requestFormFields.forEach(f => {
          overviewData.push({ Section: "Structured Form", Field: f.label, Value: f.value })
        })
      }

      if (deliverable.carry_over_note?.trim()) {
        overviewData.push({ Section: "Carry Over", Field: "Carry Over Note", Value: deliverable.carry_over_note.trim() })
      }

      const instructionsData = [
        { Field: "Deliverable", Value: deliverable.name },
        { Field: "Client", Value: deliverable.client_name ?? "-" },
        { Field: "Contract", Value: deliverable.contract_title ?? "-" },
        { Field: "Full Caption & Instructions", Value: rawNotes.trim() || "(No additional instructions provided)" },
      ]

      const wb = XLSX.utils.book_new()
      const wsOverview = XLSX.utils.json_to_sheet(overviewData)
      wsOverview["!cols"] = [{ wch: 20 }, { wch: 30 }, { wch: 60 }]
      XLSX.utils.book_append_sheet(wb, wsOverview, "Request Details")

      const wsInstructions = XLSX.utils.json_to_sheet(instructionsData)
      wsInstructions["!cols"] = [{ wch: 30 }, { wch: 80 }]
      XLSX.utils.book_append_sheet(wb, wsInstructions, "Caption & Instructions")

      const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" })
      const blob = new Blob([wbout], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
      const dateTag = new Date().toISOString().slice(0, 10)
      const safeTitle = sanitizeFileName(deliverable.name)
      triggerDownload(blob, `request-detail-${deliverable.id}-${safeTitle}-${dateTag}.xlsx`)
    } catch (err) {
      console.error("Excel export error:", err)
      alert("Failed to export Excel file.")
    } finally {
      setIsExportingExcel(false)
    }
  }, [deliverable, uniqueTaskAssignees, requestFormFields, rawNotes, isExportingExcel])

  // 2. Export CSV — Standard UTF-8 BOM CSV with structured columns
  const handleExportCsv = useCallback(async () => {
    if (!deliverable || isExportingCsv) return
    setIsExportingCsv(true)
    try {
      const rows: { Category: string; Field: string; Value: string }[] = [
        { Category: "Overview", Field: "Deliverable Title", Value: deliverable.name || "" },
        { Category: "Overview", Field: "Record ID", Value: String(deliverable.id) },
        { Category: "Overview", Field: "Due Date", Value: formatDate(deliverable.due_date) },
        { Category: "Overview", Field: "Request Date", Value: formatDate(deliverable.request_date) },
        { Category: "Overview", Field: "Requested By", Value: deliverable.requested_by_name ?? deliverable.requested_by ?? "-" },
        { Category: "Overview", Field: "Assigned Handler", Value: deliverable.assigned_to_name ?? deliverable.assigned_team ?? "Unassigned" },
        { Category: "Overview", Field: "Period", Value: deliverable.period_month ?? "-" },
        { Category: "Overview", Field: "Template", Value: deliverable.template_name ?? "Manual" },
        { Category: "Overview", Field: "Client", Value: deliverable.client_name ?? "-" },
        { Category: "Overview", Field: "Contract", Value: deliverable.contract_title ?? "-" },
        { Category: "Overview", Field: "Task Assignees", Value: uniqueTaskAssignees.length > 0 ? uniqueTaskAssignees.join(", ") : "None" },
      ]

      if (requestFormFields.length > 0) {
        requestFormFields.forEach(f => {
          rows.push({ Category: "Structured Form Fields", Field: f.label, Value: f.value })
        })
      }

      if (deliverable.carry_over_note?.trim()) {
        rows.push({ Category: "Carry Over", Field: "Carry Over Note", Value: deliverable.carry_over_note.trim() })
      }

      if (rawNotes.trim()) {
        rows.push({ Category: "Instructions", Field: "Caption & Detailed Instructions", Value: rawNotes.trim() })
      }

      const ws = XLSX.utils.json_to_sheet(rows)
      const csvData = XLSX.utils.sheet_to_csv(ws)
      // Add UTF-8 BOM (\uFEFF) to make Excel parse Khmer and UTF-8 characters properly
      const blob = new Blob(["\uFEFF" + csvData], { type: "text/csv;charset=utf-8;" })
      const dateTag = new Date().toISOString().slice(0, 10)
      const safeTitle = sanitizeFileName(deliverable.name)
      triggerDownload(blob, `request-detail-${deliverable.id}-${safeTitle}-${dateTag}.csv`)
    } catch (err) {
      console.error("CSV export error:", err)
      alert("Failed to export CSV.")
    } finally {
      setIsExportingCsv(false)
    }
  }, [deliverable, uniqueTaskAssignees, requestFormFields, rawNotes, isExportingCsv])

  // 3. Export PDF — Landscape A4 Orientation with full side-by-side details
  const handleExportPdf = useCallback(async () => {
    if (!deliverable || isExportingPdf) return
    setIsExportingPdf(true)
    try {
      const { pdf, Document, Page, Text, View, StyleSheet, Font } = await import("@react-pdf/renderer")
      registerKhmerPdfFont(Font)

      const dueDate = formatDate(deliverable.due_date)
      const requestDate = formatDate(deliverable.request_date)
      const requestedBy = String(deliverable.requested_by_name ?? deliverable.requested_by ?? "-")
      const assignedTo = String(deliverable.assigned_to_name ?? deliverable.assigned_team ?? "Unassigned")
      const period = String(deliverable.period_month ?? "-")
      const template = String(deliverable.template_name ?? "Manual")
      const client = String(deliverable.client_name ?? "-")
      const contract = String(deliverable.contract_title ?? "-")
      const carryOver = deliverable.carry_over_note?.trim() || ""
      const instructions = rawNotes.trim()

      const styles = StyleSheet.create({
        page: { padding: 24, fontSize: 9, color: "#1f2937", fontFamily: KHMER_PDF_FONT, backgroundColor: "#ffffff" },
        head: { borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 6, overflow: "hidden", marginBottom: 10 },
        headTop: { backgroundColor: "#0f172a", paddingVertical: 6, paddingHorizontal: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
        company: { color: "#f8fafc", fontSize: 10.5, fontWeight: "bold" },
        reportType: { color: "#cbd5e1", fontSize: 8 },
        headBody: { padding: 8, backgroundColor: "#f8fafc", borderTopWidth: 1, borderTopColor: "#e2e8f0", flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
        title: { fontSize: 12, fontWeight: "bold", color: "#0f172a", flex: 1 },
        subtitle: { fontSize: 8, color: "#64748b" },
        bodyContainer: { flexDirection: "row", gap: 10, flex: 1 },
        leftCol: { width: "48%" },
        rightCol: { width: "52%" },
        grid: { flexDirection: "row", flexWrap: "wrap", borderWidth: 1, borderColor: "#dbe2ea", borderRadius: 6, overflow: "hidden", marginBottom: 8 },
        cell: { width: "50%", borderRightWidth: 1, borderBottomWidth: 1, borderColor: "#e2e8f0", paddingVertical: 4, paddingHorizontal: 6 },
        cellLabel: { fontSize: 7, color: "#64748b", marginBottom: 1 },
        cellValue: { fontSize: 8.5, color: "#111827", fontWeight: "bold" },
        dueValue: { color: "#b91c1c" },
        section: { borderWidth: 1, borderColor: "#dbe2ea", borderRadius: 6, overflow: "hidden", marginBottom: 8 },
        sectionHead: { backgroundColor: "#f8fafc", borderBottomWidth: 1, borderBottomColor: "#dbe2ea", paddingHorizontal: 8, paddingVertical: 5, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
        sectionTitle: { fontSize: 8, color: "#334155", fontWeight: "bold", textTransform: "uppercase" },
        sectionBody: { padding: 6 },
        row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#eef2f7" },
        rowLabel: { width: "38%", backgroundColor: "#f8fafc", borderRightWidth: 1, borderRightColor: "#e2e8f0", paddingVertical: 4, paddingHorizontal: 6, fontSize: 8, color: "#475569", fontWeight: "bold" },
        rowValue: { width: "62%", paddingVertical: 4, paddingHorizontal: 6, fontSize: 8, color: "#111827" },
        captionBox: { backgroundColor: "#f8fafc", borderWidth: 1, borderColor: "#bfdbfe", borderRadius: 6, padding: 8, minHeight: 200 },
        captionText: { fontSize: 8.5, color: "#1e293b", lineHeight: 1.4 },
        carry: { borderWidth: 1, borderColor: "#c4b5fd", borderRadius: 6, backgroundColor: "#f5f3ff", padding: 6, marginTop: 4 },
        carryTitle: { fontSize: 7.5, color: "#5b21b6", fontWeight: "bold", marginBottom: 1 },
        carryBody: { fontSize: 8, color: "#4c1d95", lineHeight: 1.35 },
        foot: { marginTop: 6, fontSize: 7, color: "#94a3b8", textAlign: "right" },
      })

      const cells = [
        { label: "Due Date", value: dueDate, due: true },
        { label: "Request Date", value: requestDate },
        { label: "Client", value: client },
        { label: "Contract", value: contract },
        { label: "Assigned Handler", value: assignedTo },
        { label: "Requested By", value: requestedBy },
        { label: "Template", value: template },
        { label: "Period", value: period },
      ]

      const doc = (
        <Document>
          <Page size="A4" orientation="landscape" style={styles.page}>
            {/* Header Banner */}
            <View style={styles.head}>
              <View style={styles.headTop}>
                <Text style={styles.company}>{COMPANY_NAME}</Text>
                <Text style={styles.reportType}>Landscape Detail Report #{deliverable.id}</Text>
              </View>
              <View style={styles.headBody}>
                <Text style={styles.title}>{deliverable.name || "Deliverable"}</Text>
                <Text style={styles.subtitle}>Generated on: {new Date().toLocaleString()}</Text>
              </View>
            </View>

            {/* 2-Column Landscape Body */}
            <View style={styles.bodyContainer}>
              {/* Left Column: Metadata & Form Fields */}
              <View style={styles.leftCol}>
                <View style={styles.grid}>
                  {cells.map((cell, idx) => (
                    <View
                      key={`${cell.label}-${idx}`}
                      style={[
                        styles.cell,
                        ...(idx % 2 === 1 ? [{ borderRightWidth: 0 }] : []),
                        ...(idx >= 6 ? [{ borderBottomWidth: 0 }] : []),
                      ]}
                    >
                      <Text style={styles.cellLabel}>{cell.label}</Text>
                      <Text style={[styles.cellValue, ...(cell.due ? [styles.dueValue] : [])]}>{cell.value}</Text>
                    </View>
                  ))}
                </View>

                {requestFormFields.length > 0 && (
                  <View style={styles.section}>
                    <View style={styles.sectionHead}>
                      <Text style={styles.sectionTitle}>Structured Form Fields</Text>
                      <Text style={styles.cellLabel}>{requestFormFields.length} entries</Text>
                    </View>
                    <View style={styles.sectionBody}>
                      {requestFormFields.map((field, idx) => (
                        <View
                          key={`${field.label}-${idx}`}
                          style={[
                            styles.row,
                            ...(idx === requestFormFields.length - 1 ? [{ borderBottomWidth: 0 }] : []),
                          ]}
                        >
                          <Text style={styles.rowLabel}>{field.label}</Text>
                          <Text style={styles.rowValue}>{field.value}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {carryOver ? (
                  <View style={styles.carry}>
                    <Text style={styles.carryTitle}>Carry Over Notes</Text>
                    <Text style={styles.carryBody}>{carryOver}</Text>
                  </View>
                ) : null}
              </View>

              {/* Right Column: Instructions & Caption */}
              <View style={styles.rightCol}>
                <View style={styles.section}>
                  <View style={styles.sectionHead}>
                    <Text style={styles.sectionTitle}>Deliverable Caption & Detailed Instructions</Text>
                  </View>
                  <View style={styles.sectionBody}>
                    <View style={styles.captionBox}>
                      <Text style={styles.captionText}>{instructions || "(No additional instructions provided)"}</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>

            <Text style={styles.foot}>BG Operation Platform — My Work Deliverable Detail (Landscape A4)</Text>
          </Page>
        </Document>
      )

      const blob = await pdf(doc).toBlob()
      const dateTag = new Date().toISOString().slice(0, 10)
      const safeTitle = sanitizeFileName(deliverable.name)
      triggerDownload(blob, `request-detail-${deliverable.id}-${safeTitle}-${dateTag}.pdf`)
    } catch (err) {
      console.error("PDF generation failed:", err)
      alert("Failed to generate PDF export. Please try again.")
    } finally {
      setIsExportingPdf(false)
    }
  }, [deliverable, isExportingPdf, rawNotes, requestFormFields, uniqueTaskAssignees])

  // 4. Native Browser Print to PDF
  const handlePrint = useCallback(() => {
    window.print()
  }, [])

  const handleCopyCaption = useCallback(() => {
    const text = rawNotes || deliverable?.name || ""
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(text)
      setCopiedCaption(true)
      setTimeout(() => setCopiedCaption(false), 2000)
    }
  }, [rawNotes, deliverable])

  if (!open || !deliverable) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-900/60 backdrop-blur-xs transition-opacity duration-150 animate-in fade-in"
      onClick={onClose}
    >
      <div
        className={cn(
          "bg-white shadow-2xl flex flex-col overflow-hidden transition-all duration-200 border border-slate-300",
          isMaximized
            ? "w-[99vw] h-[98vh] rounded-xl"
            : "w-[96vw] max-w-7xl h-[88vh] max-h-[920px] rounded-2xl"
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="shrink-0 flex items-center justify-between border-b border-slate-200 bg-slate-50/95 px-4 py-2.5">
          <div className="flex items-center gap-2 min-w-0 pr-2">
            <div className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0" />
            <p className="text-sm font-bold text-slate-900 truncate">
              Request Detail — <span className="font-semibold text-slate-700">{deliverable.name}</span>
            </p>
            <span className="hidden sm:inline-flex text-[9px] uppercase tracking-wider font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full border border-blue-200">
              Landscape View
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            {/* Export Excel (.xlsx) */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isExportingExcel}
              className="h-7 px-2.5 text-[11px] font-semibold text-emerald-700 border-emerald-300 bg-emerald-50/60 hover:bg-emerald-100 hover:text-emerald-900 cursor-pointer transition-colors shadow-2xs"
              onClick={handleExportExcel}
              title="Download native Excel (.xlsx) spreadsheet with full formatting"
            >
              {isExportingExcel ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin text-emerald-600" />
                  <span>Excel...</span>
                </>
              ) : (
                <>
                  <FileSpreadsheet className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                  <span>Excel (.xlsx)</span>
                </>
              )}
            </Button>

            {/* Export CSV Button */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isExportingCsv}
              className="h-7 px-2.5 text-[11px] font-medium text-slate-700 border-slate-300 hover:bg-slate-100 hover:text-slate-900 cursor-pointer transition-colors shadow-2xs"
              onClick={handleExportCsv}
              title="Download structured data as CSV file"
            >
              {isExportingCsv ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin text-blue-600" />
                  <span>CSV...</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5 mr-1 text-slate-500" />
                  <span>CSV</span>
                </>
              )}
            </Button>

            {/* Export PDF Button (Landscape) */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isExportingPdf}
              className="h-7 px-2.5 text-[11px] font-medium text-slate-700 border-slate-300 hover:bg-slate-100 hover:text-slate-900 cursor-pointer transition-colors shadow-2xs"
              onClick={handleExportPdf}
              title="Download printable Landscape PDF report with Khmer font support"
            >
              {isExportingPdf ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin text-blue-600" />
                  <span>PDF...</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5 mr-1 text-slate-500" />
                  <span>PDF (Landscape)</span>
                </>
              )}
            </Button>

            {/* Print / Save as PDF Native */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-[11px] font-medium text-slate-600 border-slate-200 hover:bg-slate-100 cursor-pointer transition-colors shadow-2xs hidden sm:inline-flex"
              onClick={handlePrint}
              title="Print document or Save as PDF via native browser dialog"
            >
              <Printer className="h-3.5 w-3.5 mr-1 text-slate-500" />
              <span>Print</span>
            </Button>

            {/* Maximize / Restore Toggle */}
            <button
              type="button"
              onClick={() => setIsMaximized(prev => !prev)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer transition-colors ml-0.5"
              aria-label={isMaximized ? "Restore window size" : "Maximize window size"}
              title={isMaximized ? "Restore window size" : "Maximize window size"}
            >
              {isMaximized ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-red-50 hover:border-red-200 hover:text-red-700 cursor-pointer transition-colors"
              aria-label="Close modal"
              title="Close (Esc)"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Modal Landscape Body: 2 Columns Side-by-Side */}
        <div className="flex-1 min-h-0 p-4 md:p-5 bg-slate-50/50 overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full">
            {/* ── Left Column (5 of 12 cols): Overview & Structured Form Fields ── */}
            <div className="lg:col-span-5 h-full overflow-y-auto custom-scrollbar pr-1 flex flex-col gap-3.5">
              {/* Deliverable Metadata Card */}
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs shrink-0">
                <div className="flex items-start justify-between gap-2.5 pb-2.5 border-b border-slate-100">
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase font-bold tracking-[0.14em] text-blue-600">Request Detail Form</p>
                    <h2 className="text-base font-bold text-slate-900 leading-tight mt-0.5 break-words">{deliverable.name}</h2>
                  </div>
                  <div className="shrink-0 rounded-lg border border-red-200 bg-red-50/90 px-2.5 py-1 text-right shadow-2xs">
                    <p className="text-[8px] uppercase font-bold tracking-wider text-red-600">Due Date</p>
                    <p className="text-[12px] font-extrabold text-red-800">{formatDate(deliverable.due_date)}</p>
                  </div>
                </div>

                <div className="mt-2.5 rounded-lg border border-slate-200 overflow-hidden text-[11px] shadow-2xs">
                  <div className="grid grid-cols-[110px_minmax(0,1fr)]">
                    <div className="bg-slate-50 px-2.5 py-1.5 text-slate-500 font-semibold border-b border-r border-slate-200">Request Date</div>
                    <div className="px-2.5 py-1.5 font-medium text-slate-800 border-b border-slate-200">{formatDate(deliverable.request_date)}</div>

                    <div className="bg-slate-50 px-2.5 py-1.5 text-slate-500 font-semibold border-b border-r border-slate-200">Requested By</div>
                    <div className="px-2.5 py-1.5 font-medium text-slate-800 border-b border-slate-200">{deliverable.requested_by_name ?? deliverable.requested_by ?? "-"}</div>

                    <div className="bg-slate-50 px-2.5 py-1.5 text-slate-500 font-semibold border-b border-r border-slate-200">Assigned Handler</div>
                    <div className="px-2.5 py-1.5 font-medium text-slate-800 border-b border-slate-200 truncate">{deliverable.assigned_to_name ?? deliverable.assigned_team ?? "Unassigned"}</div>

                    <div className="bg-slate-50 px-2.5 py-1.5 text-slate-500 font-semibold border-b border-r border-slate-200">Template</div>
                    <div className="px-2.5 py-1.5 font-medium text-slate-800 border-b border-slate-200">{deliverable.template_name ?? "Manual"}</div>

                    <div className="bg-slate-50 px-2.5 py-1.5 text-slate-500 font-semibold border-b border-r border-slate-200">Period</div>
                    <div className="px-2.5 py-1.5 font-medium text-slate-800 border-b border-slate-200">{deliverable.period_month ?? "-"}</div>

                    <div className="bg-slate-50 px-2.5 py-1.5 text-slate-500 font-semibold border-b border-r border-slate-200">Client</div>
                    <div className="px-2.5 py-1.5 font-medium text-slate-800 border-b border-slate-200">{deliverable.client_name ?? "-"}</div>

                    <div className="bg-slate-50 px-2.5 py-1.5 text-slate-500 font-semibold border-b border-r border-slate-200">Contract</div>
                    <div className="px-2.5 py-1.5 font-medium text-slate-800 border-b border-slate-200 break-words">{deliverable.contract_title ?? "-"}</div>

                    <div className="bg-slate-50 px-2.5 py-1.5 text-slate-500 font-semibold border-r border-slate-200">Task Assignees</div>
                    <div className="px-2.5 py-1.5 font-medium text-slate-800">{uniqueTaskAssignees.length > 0 ? uniqueTaskAssignees.join(", ") : "None"}</div>
                  </div>
                </div>
              </div>

              {/* Structured Form Fields Table */}
              {requestFormFields.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs shrink-0">
                  <div className="px-3.5 py-2 border-b border-slate-200 bg-slate-50/90 flex items-center justify-between">
                    <p className="text-[10px] uppercase tracking-wider font-bold text-slate-700">Structured Form Fields</p>
                    <span className="text-[10px] font-semibold text-slate-500 bg-slate-200/60 px-1.5 py-0.5 rounded">{requestFormFields.length} fields</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-[11px]">
                      <tbody>
                        {requestFormFields.map((field, idx) => (
                          <tr key={`${field.label}-${idx}`} className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/60">
                            <th className="w-[36%] text-left align-top bg-slate-50/50 text-slate-600 font-semibold px-3 py-2 border-r border-slate-200">{field.label}</th>
                            <td className="px-3 py-2 text-slate-800 whitespace-pre-wrap">{field.value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Carry Over Notes if any */}
              {deliverable.carry_over_note && (
                <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-3 shadow-2xs shrink-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-purple-800 mb-1">Carry Over Note</p>
                  <p className="text-xs text-purple-900 whitespace-pre-wrap leading-relaxed">{deliverable.carry_over_note}</p>
                </div>
              )}
            </div>

            {/* ── Right Column (7 of 12 cols): Full-Height Caption & Instructions ── */}
            <div className="lg:col-span-7 h-full flex flex-col min-h-0">
              <div className="rounded-xl border border-blue-200 bg-white shadow-2xs flex-1 flex flex-col min-h-0 overflow-hidden">
                {/* Panel Header with Actions */}
                <div className="shrink-0 flex items-center justify-between px-4 py-2.5 border-b border-blue-100 bg-blue-50/60">
                  <div className="flex items-center gap-1.5 font-bold text-xs text-blue-950">
                    <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Deliverable Caption & Detailed Instructions</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyCaption}
                      className="px-2.5 py-1 rounded-md bg-white hover:bg-slate-50 border border-blue-200 text-blue-700 text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                    >
                      {copiedCaption ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Caption</span>
                        </>
                      )}
                    </button>
                    {onEditScript && (
                      <button
                        type="button"
                        onClick={() => {
                          const initial = rawNotes || deliverable?.name || ""
                          onEditScript(initial)
                          onClose()
                        }}
                        className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                      >
                        ✏️ Edit / Add Script
                      </button>
                    )}
                  </div>
                </div>

                {/* Large Scrollable Text Container */}
                <div className="flex-1 min-h-0 p-4 text-xs text-slate-800 font-sans leading-relaxed whitespace-pre-wrap overflow-y-auto custom-scrollbar bg-slate-50/20">
                  {rawNotes || deliverable.carry_over_note ? (
                    <div className="p-3 bg-white rounded-lg border border-slate-200/90 shadow-2xs min-h-full">
                      {renderTextWithClickableLinks(rawNotes || deliverable.carry_over_note || "")}
                    </div>
                  ) : (
                    <div className="space-y-1.5 py-2">
                      <p className="font-semibold text-slate-900">Caption / Topic:</p>
                      <p className="text-slate-700 italic bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
                        «{deliverable.name}»
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
