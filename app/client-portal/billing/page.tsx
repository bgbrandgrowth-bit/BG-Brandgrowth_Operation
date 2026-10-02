"use client"

import React, { useEffect, useState } from "react"
import {
  Loader2, Receipt, Calendar, Eye, X, CheckCircle, CreditCard,
  Download, Building2, User, Mail, Phone, Package,
  Sparkles, Check, Clock, AlertTriangle, FileText, ShieldCheck,
  PenTool, CheckCircle2, Printer, FileSpreadsheet
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog"
import { useClientPortal } from "@/contexts/client-portal-context"
import { portalApi } from "@/lib/portal-api"

// ─── Palette ──────────────────────────────────────────────────────────────────
const P = {
  bg:          "#F8FAFC",
  surface:     "#FFFFFF",
  surfaceHov:  "#F1F5F9",
  border:      "rgba(0,0,0,0.08)",
  borderBright:"rgba(0,0,0,0.15)",
  purple:      "#1D4ED8",
  purpleDim:   "rgba(29,78,216,0.7)",
  purpleFaint: "rgba(29,78,216,0.06)",
  purpleSoft:  "rgba(29,78,216,0.12)",
  fg:          "#0F172A",
  fgDim:       "rgba(15,23,42,0.65)",
  fgFaint:     "rgba(15,23,42,0.35)",
}

function fmt(n: number, cur = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(n)
}

const payBtnFlash: React.CSSProperties = {
  animation: "payFlash 1.4s ease-in-out infinite",
}

// inject keyframes once
if (typeof window !== "undefined" && !document.getElementById("pay-flash-style")) {
  const s = document.createElement("style")
  s.id = "pay-flash-style"
  s.textContent = `@keyframes payFlash { 0%,100%{opacity:1;box-shadow:0 0 0 0 rgba(5,150,105,0.5)} 50%{opacity:0.75;box-shadow:0 0 0 6px rgba(5,150,105,0)} }`
  document.head.appendChild(s)
}

// ─── Types ────────────────────────────────────────────────────────────────────
interface InvoicePackageService {
  id: number
  name: string
  category: string | null
  description: string | null
  qty?: number
  unit_price?: number
  amount?: number
  total_price?: number
  pricing_type?: string | null
  deliverables?: string[]
}

interface InvoicePackage {
  id: number
  name: string
  description: string | null
  duration: string | null
  original_price?: number
  discount_percent?: number
  discount_amount?: number
  final_price?: number
  services: InvoicePackageService[]
}

interface InvoiceServiceDetails {
  id: number
  name: string
  category: string | null
  description: string | null
  qty?: number
  unit_price?: number
  amount?: number
  pricing_type?: string | null
  deliverables?: string[]
}

interface InvoiceDetail {
  id: number
  invoice_number: string | null
  service: string | null
  client_name: string | null
  company_name?: string | null
  contact_name?: string | null
  client_email?: string | null
  client_phone?: string | null
  client_address?: string | null
  original_amount?: number
  discount_percent?: number
  discount_amount?: number
  amount: number
  tax_amount: number
  total_amount: number
  currency: string
  status: string
  raw_status?: string
  issue_date: string | null
  due_date: string | null
  paid_date: string | null
  signed?: boolean
  signed_by?: string | null
  signed_at?: string | null
  issuer_signed_by?: string | null
  notes: string | null
  package?: InvoicePackage | null
  service_details?: InvoiceServiceDetails | null
  items: { id: number; description: string; quantity: number; unit_price: number; total: number }[]
}

// ─── Status config ────────────────────────────────────────────────────────────
const STATUS_MAP: Record<string, { bg: string; color: string; border: string; label: string; icon: React.ReactNode }> = {
  sent:      { bg: "rgba(29,78,216,0.08)",  color: "#1D4ED8", border: "rgba(29,78,216,0.25)", label: "Sent",     icon: <FileText className="w-3 h-3" /> },
  pending:   { bg: "rgba(245,158,11,0.1)",  color: "#b45309", border: "rgba(245,158,11,0.3)", label: "Due",      icon: <Clock className="w-3 h-3" /> },
  paid:      { bg: "rgba(16,185,129,0.12)", color: "#059669", border: "rgba(16,185,129,0.3)", label: "Paid",     icon: <CheckCircle className="w-3 h-3" /> },
  overdue:   { bg: "rgba(220,38,38,0.1)",   color: "#dc2626", border: "rgba(220,38,38,0.3)", label: "Overdue",  icon: <AlertTriangle className="w-3 h-3" /> },
  cancelled: { bg: "rgba(100,116,139,0.1)", color: "#64748b", border: "rgba(100,116,139,0.3)",label: "Cancelled",icon: <X className="w-3 h-3" /> },
}

function Pill({ status }: { status: string }) {
  const st = STATUS_MAP[status] ?? { bg: "rgba(100,116,139,0.1)", color: "#64748b", border: "rgba(100,116,139,0.2)", label: status, icon: null }
  return (
    <span style={{
      background: st.bg,
      color: st.color,
      border: `1px solid ${st.border}`,
      fontSize: 11,
      fontWeight: 700,
      padding: "4px 10px",
      borderRadius: 99,
      whiteSpace: "nowrap",
      display: "inline-flex",
      alignItems: "center",
      gap: 5
    }}>
      {st.icon}
      {st.label}
    </span>
  )
}

// ── Ultra Clean, Professional Layout with BG Digital Branding & Spacious Sign Block ──
function buildInvoiceHtml(invoice: InvoiceDetail) {
  const fmtCur = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: invoice.currency || "USD" }).format(n)
  const statusColors: Record<string, string> = {
    paid: "#059669", pending: "#b45309", sent: "#1D4ED8", overdue: "#dc2626", cancelled: "#64748b",
  }
  const statusColor = statusColors[invoice.status] ?? "#64748b"
  const statusLabel = STATUS_MAP[invoice.status]?.label ?? invoice.status
  const logoUrl = typeof window !== "undefined" ? `${window.location.origin}/bg-logo.png` : "/bg-logo.png"

  const packageServices = invoice.package?.services ?? []
  const hasPackageServices = packageServices.length > 0

  const originalTotal = invoice.original_amount && invoice.original_amount > invoice.amount ? invoice.original_amount : (invoice.package?.original_price ?? invoice.amount)
  const discountAmt = invoice.discount_amount ?? invoice.package?.discount_amount ?? 0
  const discountPct = invoice.discount_percent ?? invoice.package?.discount_percent ?? 0
  const hasDiscount = discountAmt > 0 || (originalTotal > invoice.amount)

  const itemRows = invoice.items.map(item => `
    <tr>
      <td style="padding:7px 12px;font-size:12px;color:#0F172A;border-bottom:1px solid #e2e8f0;font-weight:700;">
        <div>${item.description}</div>
        ${hasDiscount ? `<div style="font-size:10px;color:#059669;margin-top:1px;font-weight:700;">Includes ${discountPct > 0 ? `${discountPct}% Package Discount` : 'Special Package Savings'}</div>` : ''}
      </td>
      <td style="padding:7px 12px;text-align:center;font-size:12px;color:#64748b;border-bottom:1px solid #e2e8f0;">${item.quantity}</td>
      <td style="padding:7px 12px;text-align:right;font-size:12px;color:#64748b;border-bottom:1px solid #e2e8f0;">
        ${hasDiscount ? `<div style="text-decoration:line-through;color:#94a3b8;font-size:10px;">${fmtCur(originalTotal)}</div>` : ''}
        <div style="font-weight:700;color:#0F172A;">${fmtCur(item.unit_price)}</div>
      </td>
      <td style="padding:7px 12px;text-align:right;font-size:12px;font-weight:800;color:#0F172A;border-bottom:1px solid #e2e8f0;">${fmtCur(item.total)}</td>
    </tr>`).join("")

  const servicesHtml = hasPackageServices ? `
    <div style="margin-top:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;break-inside:avoid;page-break-inside:avoid;">
      <div style="display:flex;align-items:center;justify-content:space-between;font-size:9.5px;font-weight:800;color:#1D4ED8;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">
        <span>Included Services in ${invoice.package?.name ?? "Package"}</span>
        <span style="color:#64748b;font-weight:700;">${packageServices.length} Services</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(2, 1fr);gap:6px;">
        ${packageServices.map(s => {
          const qty = s.qty ?? 1
          const unit = s.unit_price ?? s.amount ?? 0
          const lineTotal = s.total_price ?? (qty * unit)
          return `
          <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:6px;padding:5px 8px;break-inside:avoid;">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:6px;">
              <span style="font-size:10.5px;font-weight:700;color:#0F172A;">✓ ${s.name}</span>
              <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                <span style="font-size:8.5px;font-weight:700;padding:1px 4px;border-radius:3px;background:#f1f5f9;color:#334155;border:1px solid #e2e8f0;">Qty: ${qty}</span>
                ${unit > 0 ? `<span style="font-size:9.5px;font-weight:800;color:#0F172A;">${qty > 1 ? `${qty} × ${fmtCur(unit)} = ${fmtCur(lineTotal)}` : fmtCur(unit)}</span>` : ""}
              </div>
            </div>
            ${s.description ? `<div style="font-size:9px;color:#64748b;margin-top:1px;line-height:1.2;">${s.description}</div>` : ""}
          </div>
        `}).join("")}
      </div>
    </div>` : ""

  return `
<div class="invoice-container" id="invoice-render-root" style="max-width:760px;margin:0 auto;padding:18px 20px;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;box-sizing:border-box;">
  
  <!-- Clean Header: Logo, Brand Info, Invoice # & Status -->
  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding-bottom:8px;border-bottom:2px solid #1D4ED8;">
    <div style="display:flex;align-items:center;gap:10px;">
      <img src="${logoUrl}" alt="Brand Growth Logo" style="width:42px;height:42px;object-fit:contain;border-radius:8px;" onerror="this.style.display='none'"/>
      <div>
        <div style="font-size:19px;font-weight:900;color:#0F172A;letter-spacing:-0.02em;line-height:1.1;">BG Digital</div>
        <div style="font-size:9.5px;color:#64748b;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;margin-top:1px;">Digital Marketing & Media Agency</div>
        <div style="font-size:10px;color:#1D4ED8;font-weight:600;margin-top:1px;">bg.brandgrowth@gmail.com</div>
      </div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:19px;font-weight:900;color:#0F172A;letter-spacing:-0.02em;margin-bottom:2px;">${invoice.invoice_number ?? "—"}</div>
      <div><span style="display:inline-block;padding:2px 9px;border-radius:99px;font-size:9.5px;font-weight:800;background:${statusColor}18;color:${statusColor};border:1px solid ${statusColor}44;">${statusLabel}</span></div>
    </div>
  </div>

  <!-- Meta Info Grid (Billed To & Issued By) -->
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;break-inside:avoid;page-break-inside:avoid;">
    <div style="background:#f8fafc;border-radius:8px;padding:8px 12px;border:1px solid #e2e8f0;border-left:3.5px solid #1D4ED8;">
      <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:2px;">Billed To (Client)</div>
      <div style="font-size:13.5px;font-weight:800;color:#0F172A;">${invoice.client_name ?? "Valued Client"}</div>
      ${invoice.company_name && invoice.company_name !== invoice.client_name ? `<div style="font-size:11px;color:#475569;margin-top:1px;">Company: <strong>${invoice.company_name}</strong></div>` : ""}
      ${invoice.client_email ? `<div style="font-size:11px;color:#475569;margin-top:1px;">Email: ${invoice.client_email}</div>` : ""}
      ${invoice.client_phone ? `<div style="font-size:11px;color:#475569;margin-top:1px;">Phone: ${invoice.client_phone}</div>` : ""}
      ${invoice.service ? `<div style="margin-top:2px;font-size:11px;color:#1D4ED8;font-weight:700;">Package: ${invoice.service}</div>` : ""}
    </div>
    <div style="background:#f8fafc;border-radius:8px;padding:8px 12px;border:1px solid #e2e8f0;border-left:3.5px solid #64748b;">
      <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:2px;">Issued By</div>
      <div style="font-size:13.5px;font-weight:800;color:#0F172A;">BG Digital</div>
      <div style="font-size:11px;color:#475569;margin-top:1px;">Creative Media Production & Digital Marketing</div>
      <div style="font-size:11px;color:#475569;margin-top:1px;">Finance & Client Accounts Department</div>
      <div style="font-size:11px;color:#1D4ED8;font-weight:600;margin-top:1px;">bg.brandgrowth@gmail.com</div>
    </div>
  </div>

  <!-- Dates Bar -->
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px;break-inside:avoid;page-break-inside:avoid;">
    <div style="background:#ffffff;border-radius:6px;padding:6px 10px;border:1px solid #e2e8f0;">
      <div style="font-size:8.5px;font-weight:700;color:#94a3b8;letter-spacing:0.08em;text-transform:uppercase;">Issue Date</div>
      <div style="font-size:11.5px;font-weight:700;color:#0F172A;margin-top:1px;">${invoice.issue_date ?? "—"}</div>
    </div>
    <div style="background:#ffffff;border-radius:6px;padding:6px 10px;border:1px solid #e2e8f0;">
      <div style="font-size:8.5px;font-weight:700;color:#94a3b8;letter-spacing:0.08em;text-transform:uppercase;">Due Date</div>
      <div style="font-size:11.5px;font-weight:700;color:#0F172A;margin-top:1px;">${invoice.due_date ?? "—"}</div>
    </div>
    <div style="background:#ffffff;border-radius:6px;padding:6px 10px;border:1px solid #e2e8f0;">
      <div style="font-size:8.5px;font-weight:700;color:#94a3b8;letter-spacing:0.08em;text-transform:uppercase;">Payment Status</div>
      <div style="font-size:11.5px;font-weight:800;color:${statusColor};margin-top:1px;">${invoice.paid_date ? `Paid on ${invoice.paid_date}` : statusLabel}</div>
    </div>
  </div>

  <!-- Line Items Table -->
  ${invoice.items.length > 0 ? `
  <table style="width:100%;border-collapse:collapse;border-radius:6px;overflow:hidden;border:1px solid #e2e8f0;margin-top:2px;break-inside:avoid;page-break-inside:avoid;">
    <thead>
      <tr style="background:#1D4ED8;color:#ffffff;">
        <th style="padding:6px 10px;font-size:8.5px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;text-align:left;">Description / Service</th>
        <th style="padding:6px 10px;font-size:8.5px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;text-align:center;">Qty</th>
        <th style="padding:6px 10px;font-size:8.5px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;text-align:right;">Price Before / After</th>
        <th style="padding:6px 10px;font-size:8.5px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;text-align:right;">Total Due</th>
      </tr>
    </thead>
    <tbody>${itemRows}</tbody>
  </table>` : ""}

  <!-- Package Breakdown Cards -->
  ${servicesHtml}

  <!-- Summary Calculation Box -->
  <div style="margin-left:auto;width:300px;margin-top:8px;break-inside:avoid;page-break-inside:avoid;">
    ${hasDiscount ? `
      <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#475569;padding:1px 0;"><span>Original Value (Before Discount)</span><span style="font-weight:600;text-decoration:line-through;color:#64748b;">${fmtCur(originalTotal)}</span></div>
      <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#059669;font-weight:700;padding:1px 0;"><span>Package Discount ${discountPct > 0 ? `(${discountPct}% OFF)` : ''}</span><span>-${fmtCur(discountAmt > 0 ? discountAmt : (originalTotal - invoice.amount))}</span></div>
    ` : `
      <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#475569;padding:1px 0;"><span>Subtotal</span><span style="font-weight:600;">${fmtCur(invoice.amount)}</span></div>
    `}
    ${invoice.tax_amount > 0 ? `<div style="display:flex;justify-content:space-between;font-size:10.5px;color:#475569;padding:1px 0;"><span>Tax / VAT</span><span>${fmtCur(invoice.tax_amount)}</span></div>` : ""}
    <div style="display:flex;justify-content:space-between;font-size:13.5px;font-weight:900;color:#0F172A;padding:6px 10px;background:#f0f7ff;border-radius:6px;margin-top:2px;border:1.5px solid #bfdbfe;">
      <span>Total Due (After Discount)</span>
      <span>${fmtCur(invoice.total_amount)}</span>
    </div>
  </div>

  ${invoice.notes ? `
  <div style="background:#f8fafc;border-radius:6px;padding:6px 10px;border:1px solid #e2e8f0;margin-top:6px;break-inside:avoid;page-break-inside:avoid;">
    <div style="font-size:8.5px;font-weight:800;color:#64748b;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:1px;">Invoice Notes</div>
    <div style="font-size:10px;color:#475569;white-space:pre-wrap;line-height:1.25;">${invoice.notes}</div>
  </div>` : ""}

  <!-- SIGNING BLOCK WITH STYLIZED SIGNATURE FONT AND BG DIGITAL BRANDING -->
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:10px;padding-top:8px;border-top:1.5px solid #e2e8f0;break-inside:avoid;page-break-inside:avoid;">
    
    <!-- Provider Signing Box -->
    <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;min-height:136px;break-inside:avoid;">
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:3px;">
          <span style="font-size:8.5px;font-weight:800;color:#1D4ED8;letter-spacing:0.08em;text-transform:uppercase;">ISSUED & AUTHORIZED BY</span>
          <span style="font-size:8px;font-weight:700;color:#1D4ED8;background:#eff6ff;padding:1px 5px;border-radius:3px;border:1px solid #bfdbfe;">BG Digital</span>
        </div>
        <div style="font-size:11px;font-weight:800;color:#0F172A;">BG Digital</div>
      </div>

      <!-- Signature with Cursive Font and Underline -->
      <div style="margin-top:18px;">
        <div style="font-family:'Brush Script MT','Segoe Script',cursive,sans-serif;font-size:24px;color:#1D4ED8;min-height:30px;line-height:1.2;border-bottom:1.5px solid #0F172A;padding-bottom:3px;">
          BG Digital
        </div>
        <div style="font-size:8px;font-weight:800;color:#64748b;text-align:center;text-transform:uppercase;letter-spacing:0.05em;margin-top:3px;">
          Authorized Representative Signature & Seal
        </div>

        <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:9px;color:#334155;">
          <span>Representative: <strong>BG Digital</strong></span>
          <span>Date: <strong>${invoice.issue_date ?? "____/____/20__"}</strong></span>
        </div>
      </div>
    </div>

    <!-- Client Signing Box (Cursive Client Name with Clean Line) -->
    <div style="background:#ffffff;border:1.5px dashed #64748b;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;min-height:136px;break-inside:avoid;">
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:3px;">
          <span style="font-size:8.5px;font-weight:800;color:#0F172A;letter-spacing:0.08em;text-transform:uppercase;">CLIENT ACCEPTANCE & SIGNATURE</span>
          <span style="font-size:8px;font-weight:700;color:#059669;background:#ecfdf5;padding:1px 5px;border-radius:3px;border:1px solid #a7f3d0;">✍️ Sign Here</span>
        </div>
        <div style="font-size:11px;font-weight:800;color:#0F172A;">${invoice.client_name ?? "Valued Client"}</div>
      </div>

      <!-- Client Signature in Cursive Signature Font with Underline -->
      <div style="margin-top:18px;">
        <div style="font-family:'Brush Script MT','Segoe Script',cursive,sans-serif;font-size:24px;color:#0F172A;min-height:30px;line-height:1.2;border-bottom:1.5px solid #0F172A;padding-bottom:3px;">
          ${invoice.client_name ?? "Client Signature"}
        </div>
        <div style="font-size:8px;font-weight:800;color:#0F172A;text-align:center;text-transform:uppercase;letter-spacing:0.05em;margin-top:3px;">
          Authorized Client Signature / Official Stamp
        </div>

        <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:9px;color:#334155;">
          <span>Client: <strong>${invoice.client_name ?? "________________"}</strong></span>
          <span>Date: <strong>____ / ____ / 20____</strong></span>
        </div>
      </div>
    </div>

  </div>

  <div style="margin-top:10px;padding-top:5px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;break-inside:avoid;">
    <div style="font-size:8.5px;font-weight:800;color:#1D4ED8;">BG Digital</div>
    <div style="font-size:8px;color:#94a3b8;">Thank you for partnering with BG Digital · ${invoice.invoice_number ?? ""}</div>
  </div>
</div>
`
}

// ── Direct PDF Download Generator (Downloads .pdf file directly!) ──────────────
async function downloadDirectPdf(invoice: InvoiceDetail) {
  if (typeof window === "undefined") return

  try {
    if (!(window as any).html2pdf) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement("script")
        script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"
        script.onload = () => resolve()
        script.onerror = () => reject(new Error("Failed to load html2pdf script"))
        document.head.appendChild(script)
      })
    }

    const container = document.createElement("div")
    container.style.position = "fixed"
    container.style.left = "-9999px"
    container.style.top = "0"
    container.style.width = "760px"
    container.style.zIndex = "-1"
    container.innerHTML = buildInvoiceHtml(invoice)
    document.body.appendChild(container)

    const opt = {
      margin: [5, 5, 5, 5],
      filename: `Invoice-${invoice.invoice_number || invoice.id}.pdf`,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, letterRendering: true, scrollY: 0 },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
    }

    await (window as any).html2pdf().set(opt).from(container.firstElementChild || container).save()
    document.body.removeChild(container)
  } catch (err) {
    console.error("Direct PDF download fallback to print:", err)
    printInvoice(invoice)
  }
}

// ── Export to Excel (.xlsx) with Embedded Logo & Matching Template Styling ──────
async function exportInvoiceToExcel(invoice: InvoiceDetail) {
  const ExcelJSModule = await import("exceljs")
  const ExcelJS = ExcelJSModule.default || ExcelJSModule

  const workbook = new ExcelJS.Workbook()
  workbook.creator = "BG Digital"
  workbook.lastModifiedBy = "Brand Growth Portal"
  workbook.created = new Date()

  const sheetName = (invoice.invoice_number || `Invoice_${invoice.id}`).replace(/[/\\?*:[\]]/g, "_")
  const ws = workbook.addWorksheet(sheetName, {
    views: [{ showGridLines: true }]
  })

  // Define Column Widths (Spacious & Clean, no text truncation)
  ws.columns = [
    { key: "A", width: 4 },
    { key: "B", width: 38 },
    { key: "C", width: 16 },
    { key: "D", width: 30 },
    { key: "E", width: 22 },
    { key: "F", width: 6 }
  ]

  const originalTotal = invoice.original_amount && invoice.original_amount > invoice.amount ? invoice.original_amount : (invoice.package?.original_price ?? invoice.amount)
  const discountAmt = invoice.discount_amount ?? invoice.package?.discount_amount ?? 0
  const discountPct = invoice.discount_percent ?? invoice.package?.discount_percent ?? 0
  const hasDiscount = discountAmt > 0 || (originalTotal > invoice.amount)
  const packageServices = invoice.package?.services ?? []

  // Row 2: Executive Slate-Navy Header Banner
  ws.mergeCells("B2:E2")
  const titleCell = ws.getCell("B2")
  titleCell.value = "          BG DIGITAL"
  titleCell.font = { name: "Arial", size: 16, bold: true, color: { argb: "FFFFFFFF" } }
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } }
  titleCell.alignment = { vertical: "middle", horizontal: "center" }
  ws.getRow(2).height = 46

  // Embed Transparent Logo Image directly inside the Header Banner
  try {
    const logoRes = await fetch("/bg-logo.png")
    if (logoRes.ok) {
      const blob = await logoRes.blob()
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onloadend = () => resolve(reader.result as string)
        reader.onerror = reject
        reader.readAsDataURL(blob)
      })

      const imageId = workbook.addImage({
        base64: base64Data,
        extension: "png",
      })

      ws.addImage(imageId, {
        tl: { col: 1.08, row: 1.06 },
        ext: { width: 44, height: 44 },
      })
    }
  } catch (e) {
    console.warn("Logo embedding in Excel skipped:", e)
  }

  // Row 3: Subtitle
  ws.mergeCells("B3:E3")
  const subCell = ws.getCell("B3")
  subCell.value = "Digital Marketing & Creative Production Agency  ·  bg.brandgrowth@gmail.com"
  subCell.font = { name: "Arial", size: 9.5, color: { argb: "FF64748B" } }
  subCell.alignment = { vertical: "middle", horizontal: "center" }
  ws.getRow(3).height = 20

  // Row 5: Invoice Header Info
  ws.getCell("B5").value = "INVOICE NUMBER:"
  ws.getCell("B5").font = { name: "Arial", size: 9, bold: true, color: { argb: "FF64748B" } }
  ws.getCell("C5").value = invoice.invoice_number ?? `INV-${invoice.id}`
  ws.getCell("C5").font = { name: "Arial", size: 12, bold: true, color: { argb: "FF0F172A" } }

  ws.getCell("D5").value = "PAYMENT STATUS:"
  ws.getCell("D5").font = { name: "Arial", size: 9, bold: true, color: { argb: "FF64748B" } }
  ws.getCell("E5").value = (STATUS_MAP[invoice.status]?.label ?? invoice.status).toUpperCase()
  ws.getCell("E5").font = { name: "Arial", size: 11, bold: true, color: { argb: invoice.status === "paid" ? "FF059669" : "FF2563EB" } }

  // Row 6: Dates
  ws.getCell("B6").value = "ISSUE DATE:"
  ws.getCell("B6").font = { name: "Arial", size: 9, bold: true, color: { argb: "FF94A3B8" } }
  ws.getCell("C6").value = invoice.issue_date ?? "—"
  ws.getCell("C6").font = { name: "Arial", size: 10, color: { argb: "FF334155" } }

  ws.getCell("D6").value = "DUE DATE:"
  ws.getCell("D6").font = { name: "Arial", size: 9, bold: true, color: { argb: "FF94A3B8" } }
  ws.getCell("E6").value = invoice.due_date ?? "—"
  ws.getCell("E6").font = { name: "Arial", size: 10, color: { argb: "FF334155" } }

  // Row 8-11: Client & Issuer Grid
  ws.getCell("B8").value = "BILLED TO (CLIENT)"
  ws.getCell("B8").font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF2563EB" } }
  ws.getCell("D8").value = "ISSUED BY"
  ws.getCell("D8").font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF475569" } }

  ws.getCell("B9").value = invoice.client_name ?? "Valued Client"
  ws.getCell("B9").font = { name: "Arial", size: 12, bold: true, color: { argb: "FF0F172A" } }
  ws.getCell("D9").value = "BG Digital"
  ws.getCell("D9").font = { name: "Arial", size: 11, bold: true, color: { argb: "FF0F172A" } }

  ws.getCell("B10").value = invoice.company_name ? `Company: ${invoice.company_name}` : (invoice.client_email ? `Email: ${invoice.client_email}` : "")
  ws.getCell("B10").font = { name: "Arial", size: 9.5, color: { argb: "FF475569" } }
  ws.getCell("D10").value = "Finance & Accounts: bg.brandgrowth@gmail.com"
  ws.getCell("D10").font = { name: "Arial", size: 9.5, color: { argb: "FF475569" } }

  ws.getCell("B11").value = invoice.client_phone ? `Phone: ${invoice.client_phone}` : ""
  ws.getCell("B11").font = { name: "Arial", size: 9.5, color: { argb: "FF475569" } }
  ws.getCell("D11").value = "Agency Email: bg.brandgrowth@gmail.com"
  ws.getCell("D11").font = { name: "Arial", size: 9.5, color: { argb: "FF475569" } }

  let curRow = 13

  // Line Items Section Header
  ws.getCell(`B${curRow}`).value = "INVOICE LINE ITEMS"
  ws.getCell(`B${curRow}`).font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF334155" } }
  curRow++

  // Table Headers (Deep Slate 800)
  const itemHeaderRow = ws.getRow(curRow)
  itemHeaderRow.values = ["", "Description / Service", "Quantity", "Price (Before / After)", "Total Amount"]
  itemHeaderRow.eachCell((cell, colNumber) => {
    if (colNumber >= 2 && colNumber <= 5) {
      cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } }
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } }
      cell.alignment = { vertical: "middle", horizontal: colNumber === 2 ? "left" : (colNumber === 3 ? "center" : "right") }
    }
  })
  itemHeaderRow.height = 24
  curRow++

  // Line Item Rows
  invoice.items.forEach(item => {
    const row = ws.getRow(curRow)
    const priceDesc = hasDiscount ? `${fmt(originalTotal, invoice.currency)} -> ${fmt(item.unit_price, invoice.currency)}` : fmt(item.unit_price, invoice.currency)
    row.values = ["", item.description, item.quantity, priceDesc, fmt(item.total, invoice.currency)]
    row.eachCell((cell, colNumber) => {
      if (colNumber >= 2 && colNumber <= 5) {
        cell.font = { name: "Arial", size: 10, bold: colNumber === 5, color: { argb: "FF0F172A" } }
        cell.alignment = { vertical: "middle", horizontal: colNumber === 2 ? "left" : (colNumber === 3 ? "center" : "right") }
        cell.border = { bottom: { style: "thin", color: { argb: "FFE2E8F0" } } }
      }
    })
    row.height = 22
    curRow++
  })

  // Package Services Breakdown Section (if package exists)
  if (packageServices.length > 0) {
    curRow += 1
    ws.getCell(`B${curRow}`).value = `INCLUDED SERVICES IN ${invoice.package?.name?.toUpperCase() ?? "PACKAGE"} (${packageServices.length} Services)`
    ws.getCell(`B${curRow}`).font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF2563EB" } }
    curRow++

    const pkgHeader = ws.getRow(curRow)
    pkgHeader.values = ["", "Service Name", "Quantity", "Unit Rate", "Subtotal"]
    pkgHeader.eachCell((cell, colNumber) => {
      if (colNumber >= 2 && colNumber <= 5) {
        cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF334155" } }
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } }
        cell.alignment = { vertical: "middle", horizontal: colNumber === 2 ? "left" : (colNumber === 3 ? "center" : "right") }
      }
    })
    pkgHeader.height = 20
    curRow++

    packageServices.forEach(s => {
      const qty = s.qty ?? 1
      const unit = s.unit_price ?? s.amount ?? 0
      const lineTotal = s.total_price ?? (qty * unit)
      const pRow = ws.getRow(curRow)
      pRow.values = ["", `✓ ${s.name}`, qty, fmt(unit, invoice.currency), fmt(lineTotal, invoice.currency)]
      pRow.eachCell((cell, colNumber) => {
        if (colNumber >= 2 && colNumber <= 5) {
          cell.font = { name: "Arial", size: 9, color: { argb: "FF334155" } }
          cell.alignment = { vertical: "middle", horizontal: colNumber === 2 ? "left" : (colNumber === 3 ? "center" : "right") }
          cell.border = { bottom: { style: "thin", color: { argb: "FFF1F5F9" } } }
        }
      })
      pRow.height = 19
      curRow++
    })
  }

  // Totals & Discount Summary
  curRow += 1
  if (hasDiscount) {
    ws.getCell(`D${curRow}`).value = "Original Value (Before Discount):"
    ws.getCell(`D${curRow}`).font = { name: "Arial", size: 9.5, color: { argb: "FF64748B" } }
    ws.getCell(`E${curRow}`).value = fmt(originalTotal, invoice.currency)
    ws.getCell(`E${curRow}`).alignment = { horizontal: "right" }
    ws.getCell(`E${curRow}`).font = { name: "Arial", size: 9.5, strike: true, color: { argb: "FF94A3B8" } }
    curRow++

    ws.getCell(`D${curRow}`).value = `Package Discount ${discountPct > 0 ? `(${discountPct}% OFF)` : ''}:`
    ws.getCell(`D${curRow}`).font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF059669" } }
    ws.getCell(`E${curRow}`).value = `-${fmt(discountAmt > 0 ? discountAmt : (originalTotal - invoice.amount), invoice.currency)}`
    ws.getCell(`E${curRow}`).alignment = { horizontal: "right" }
    ws.getCell(`E${curRow}`).font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF059669" } }
    curRow++
  }

  if (invoice.tax_amount > 0) {
    ws.getCell(`D${curRow}`).value = "Tax / VAT:"
    ws.getCell(`D${curRow}`).font = { name: "Arial", size: 9.5, color: { argb: "FF64748B" } }
    ws.getCell(`E${curRow}`).value = fmt(invoice.tax_amount, invoice.currency)
    ws.getCell(`E${curRow}`).alignment = { horizontal: "right" }
    curRow++
  }

  // Grand Total Due Row (Deep Slate Navy Bar)
  const grandRow = ws.getRow(curRow)
  ws.getCell(`D${curRow}`).value = "TOTAL DUE (AFTER DISCOUNT):"
  ws.getCell(`D${curRow}`).font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } }
  ws.getCell(`D${curRow}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } }
  ws.getCell(`D${curRow}`).alignment = { vertical: "middle", horizontal: "right" }

  ws.getCell(`E${curRow}`).value = fmt(invoice.total_amount, invoice.currency)
  ws.getCell(`E${curRow}`).font = { name: "Arial", size: 12.5, bold: true, color: { argb: "FFFFFFFF" } }
  ws.getCell(`E${curRow}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } }
  ws.getCell(`E${curRow}`).alignment = { vertical: "middle", horizontal: "right" }
  grandRow.height = 28
  curRow += 2

  // Signatures Section in Excel (Clear Space for Pen Signature & Client Acceptance)
  ws.getCell(`B${curRow}`).value = "ISSUED & AUTHORIZED BY (BG DIGITAL)"
  ws.getCell(`B${curRow}`).font = { name: "Arial", size: 9, bold: true, color: { argb: "FF334155" } }
  ws.getCell(`D${curRow}`).value = `CLIENT ACCEPTANCE & SIGNATURE (${invoice.client_name ?? "CLIENT"})`
  ws.getCell(`D${curRow}`).font = { name: "Arial", size: 9, bold: true, color: { argb: "FF334155" } }
  curRow++

  ws.getCell(`B${curRow}`).value = "BG Digital"
  ws.getCell(`B${curRow}`).font = { name: "Arial", size: 10, bold: true, color: { argb: "FF0F172A" } }
  ws.getCell(`D${curRow}`).value = `Client Name: ${invoice.client_name ?? "Valued Client"}`
  ws.getCell(`D${curRow}`).font = { name: "Arial", size: 10, bold: true, color: { argb: "FF0F172A" } }
  curRow += 2

  ws.getCell(`B${curRow}`).value = "Signature: ___________________________________"
  ws.getCell(`B${curRow}`).font = { name: "Arial", size: 10, color: { argb: "FF0F172A" } }
  ws.getCell(`D${curRow}`).value = "Signature: ___________________________________"
  ws.getCell(`D${curRow}`).font = { name: "Arial", size: 10, color: { argb: "FF0F172A" } }
  curRow++

  ws.getCell(`B${curRow}`).value = `Date: ${invoice.issue_date ?? "____/____/20__"}`
  ws.getCell(`B${curRow}`).font = { name: "Arial", size: 9, color: { argb: "FF64748B" } }
  ws.getCell(`D${curRow}`).value = "Date: ____ / ____ / 20____"
  ws.getCell(`D${curRow}`).font = { name: "Arial", size: 9, color: { argb: "FF64748B" } }
  curRow += 2

  if (invoice.notes) {
    ws.getCell(`B${curRow}`).value = `Notes: ${invoice.notes}`
    ws.getCell(`B${curRow}`).font = { name: "Arial", size: 9, italic: true, color: { argb: "FF64748B" } }
    curRow++
  }

  // Export File Buffer & Trigger Download
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `Invoice-${invoice.invoice_number || invoice.id}.xlsx`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.URL.revokeObjectURL(url)
}

// ── PDF / Print Window ────────────────────────────────────────────────────────
function printInvoice(invoice: InvoiceDetail) {
  const content = buildInvoiceHtml(invoice)
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>Invoice ${invoice.invoice_number ?? ""} — ${invoice.client_name ?? "Client"}</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:#fff;color:#0F172A;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    @page{size:A4 portrait;margin:5mm 6mm}
    @media print{
      body{padding:0;margin:0}
      .no-print{display:none!important}
      .invoice-container{padding:0!important;max-width:100%!important}
      div, table, tr, td{break-inside:avoid!important;page-break-inside:avoid!important}
    }
    .action-bar{position:fixed;bottom:20px;right:20px;display:flex;gap:10px;z-index:9999}
    .btn{padding:10px 18px;border:none;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.2);display:inline-flex;align-items:center;gap:6px}
    .btn-pdf{background:#10B981;color:#fff}
    .btn-print{background:#1D4ED8;color:#fff}
  </style>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>
</head>
<body>
${content}
<div class="no-print action-bar">
  <button class="btn btn-pdf" onclick="saveDirectPDF()">📥 Save PDF File</button>
  <button class="btn btn-print" onclick="window.print()">🖨️ Print</button>
</div>
<script>
  function saveDirectPDF() {
    const el = document.getElementById('invoice-render-root');
    const opt = {
      margin: [5, 5, 5, 5],
      filename: 'Invoice-${invoice.invoice_number || invoice.id}.pdf',
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, scrollY: 0 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
    };
    html2pdf().set(opt).from(el).save();
  }
  window.onload = function() {
    setTimeout(function() {
      window.print();
    }, 400);
  };
</script>
</body>
</html>`

  const win = window.open("", "_blank", "width=920,height=780")
  if (!win) return
  win.document.write(html)
  win.document.close()
}

// ─── Modal ────────────────────────────────────────────────────────────────────
function InvoiceDetailModal({ id, open, onClose, onMarkPaid }: { id: number | null; open: boolean; onClose: () => void; onMarkPaid: (id: number) => Promise<void> }) {
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [marking, setMarking] = useState(false)
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [exportingExcel, setExportingExcel] = useState(false)

  useEffect(() => {
    if (!open || !id) return
    setLoading(true)
    portalApi.invoiceDetail(id)
      .then(res => setInvoice(res?.invoice ?? res ?? null))
      .finally(() => setLoading(false))
  }, [open, id])

  const canPay = invoice && !['paid', 'cancelled'].includes(invoice.status)

  const handlePay = async () => {
    if (!invoice) return
    setMarking(true)
    await onMarkPaid(invoice.id)
    setInvoice(prev => prev ? { ...prev, status: 'paid', paid_date: new Date().toISOString().slice(0, 10) } : prev)
    setMarking(false)
  }

  const handleDirectDownload = async () => {
    if (!invoice) return
    setDownloadingPdf(true)
    try {
      await downloadDirectPdf(invoice)
    } finally {
      setDownloadingPdf(false)
    }
  }

  const handleExcelExport = async () => {
    if (!invoice) return
    setExportingExcel(true)
    try {
      await exportInvoiceToExcel(invoice)
    } catch (err) {
      console.error("Excel export error:", err)
    } finally {
      setExportingExcel(false)
    }
  }

  const packageServices = invoice?.package?.services ?? []
  const hasPackage = Boolean(invoice?.package || packageServices.length > 0)
  const serviceDetails = invoice?.service_details

  const originalTotal = invoice?.original_amount && invoice.original_amount > (invoice.amount ?? 0)
    ? invoice.original_amount
    : (invoice?.package?.original_price ?? invoice?.amount ?? 0)
  const discountAmt = invoice?.discount_amount ?? invoice?.package?.discount_amount ?? 0
  const discountPct = invoice?.discount_percent ?? invoice?.package?.discount_percent ?? 0
  const hasDiscount = discountAmt > 0 || (originalTotal > (invoice?.amount ?? 0))

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent
        className="sm:max-w-3xl md:max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl p-0 shadow-2xl border-0"
        style={{ background: "#ffffff" }}
      >
        {/* Top Accent Gradient Header */}
        <div style={{
          background: "linear-gradient(135deg, #0F172A 0%, #1E3A8A 50%, #1D4ED8 100%)",
          padding: "22px 26px",
          color: "#ffffff",
          position: "relative",
          borderTopLeftRadius: "1.5rem",
          borderTopRightRadius: "1.5rem",
        }}>
          {/* Header row: BG Digital Logo + Title & Invoice Details */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {/* Official BG Logo */}
              <div style={{
                width: 54,
                height: 54,
                borderRadius: 14,
                background: "rgba(255,255,255,0.95)",
                padding: 3,
                boxShadow: "0 6px 16px rgba(0,0,0,0.25)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}>
                <img
                  src="/bg-logo.png"
                  alt="Brand Growth Logo"
                  style={{ width: "100%", height: "100%", objectFit: "contain" }}
                  onError={e => { (e.currentTarget as HTMLElement).style.display = "none" }}
                />
              </div>

              <div>
                <h2 style={{ fontSize: 20, fontWeight: 900, letterSpacing: "-0.02em", color: "#ffffff", margin: 0 }}>
                  BG Digital
                </h2>
                <p style={{ fontSize: 12, color: "rgba(255,255,255,0.75)", marginTop: 1 }}>
                  Digital Marketing & Creative Production Agency
                </p>
                {invoice?.client_name && (
                  <p style={{ fontSize: 13, color: "#93c5fd", fontWeight: 700, marginTop: 3, display: "flex", alignItems: "center", gap: 6 }}>
                    <User className="w-3.5 h-3.5 text-blue-300" />
                    Client: <span style={{ color: "#ffffff" }}>{invoice.client_name}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Right: Invoice # & Status */}
            <div className="flex sm:flex-col items-start sm:items-end justify-between sm:justify-center gap-2">
              <div className="text-left sm:text-right">
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "rgba(255,255,255,0.7)" }}>
                  Invoice Number
                </span>
                <p style={{ fontSize: 18, fontWeight: 800, color: "#ffffff", letterSpacing: "-0.01em", margin: 0 }}>
                  {invoice?.invoice_number || (loading ? "Loading..." : `#${id}`)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {invoice && <Pill status={invoice.status} />}
                <button
                  onClick={onClose}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 99,
                    background: "rgba(255,255,255,0.15)",
                    border: "none",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#ffffff",
                    transition: "background .15s"
                  }}
                  onMouseOver={e => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.25)" }}
                  onMouseOut={e => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.15)" }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div style={{ padding: "22px 26px" }} className="space-y-5">
          {loading ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "80px 0", gap: 12 }}>
              <Loader2 className="h-8 w-8 animate-spin" style={{ color: P.purple }} />
              <p style={{ fontSize: 13, color: P.fgDim, fontWeight: 500 }}>Loading invoice details...</p>
            </div>
          ) : invoice ? (
            <>
              {/* Client & Issuer Information Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Billed To (Client Header) */}
                <div style={{
                  background: "linear-gradient(135deg, rgba(29,78,216,0.04) 0%, rgba(248,250,252,0.9) 100%)",
                  border: `1px solid rgba(29,78,216,0.18)`,
                  borderRadius: 16,
                  padding: "16px 20px",
                  position: "relative"
                }}>
                  <div className="flex items-center justify-between mb-2">
                    <span style={{ fontSize: 11, fontWeight: 800, color: P.purple, letterSpacing: "0.08em", textTransform: "uppercase", display: "flex", alignItems: "center", gap: 5 }}>
                      <User className="w-3.5 h-3.5" /> Billed To (Client)
                    </span>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 99, background: P.purpleSoft, color: P.purple }}>
                      Client Portal
                    </span>
                  </div>

                  <h3 style={{ fontSize: 17, fontWeight: 800, color: P.fg, margin: "0 0 4px" }}>
                    {invoice.client_name ?? "Valued Client"}
                  </h3>

                  {invoice.company_name && invoice.company_name !== invoice.client_name && (
                    <p style={{ fontSize: 13, fontWeight: 600, color: P.fgDim, margin: "2px 0", display: "flex", alignItems: "center", gap: 6 }}>
                      <Building2 className="w-3.5 h-3.5 text-slate-400" /> {invoice.company_name}
                    </p>
                  )}

                  {invoice.client_email && (
                    <p style={{ fontSize: 12, color: P.fgDim, margin: "2px 0", display: "flex", alignItems: "center", gap: 6 }}>
                      <Mail className="w-3.5 h-3.5 text-slate-400" /> {invoice.client_email}
                    </p>
                  )}

                  {invoice.client_phone && (
                    <p style={{ fontSize: 12, color: P.fgDim, margin: "2px 0", display: "flex", alignItems: "center", gap: 6 }}>
                      <Phone className="w-3.5 h-3.5 text-slate-400" /> {invoice.client_phone}
                    </p>
                  )}

                  {invoice.service && (
                    <div style={{ marginTop: 10, paddingTop: 8, borderTop: `1px dashed rgba(29,78,216,0.15)` }}>
                      <span style={{ fontSize: 11, color: P.fgFaint, fontWeight: 600 }}>Selected Service / Package:</span>
                      <p style={{ fontSize: 13, fontWeight: 700, color: P.purple, margin: "2px 0 0" }}>{invoice.service}</p>
                    </div>
                  )}
                </div>

                {/* Issued By (BG Digital) */}
                <div style={{
                  background: "#F8FAFC",
                  border: `1px solid ${P.border}`,
                  borderRadius: 16,
                  padding: "16px 20px"
                }}>
                  <div className="flex items-center justify-between mb-2">
                    <span style={{ fontSize: 11, fontWeight: 800, color: P.fgFaint, letterSpacing: "0.08em", textTransform: "uppercase", display: "flex", alignItems: "center", gap: 5 }}>
                      <Building2 className="w-3.5 h-3.5" /> Issued By
                    </span>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 99, background: "rgba(100,116,139,0.1)", color: "#475569" }}>
                      Provider
                    </span>
                  </div>

                  <h3 style={{ fontSize: 16, fontWeight: 800, color: P.fg, margin: "0 0 4px" }}>
                    BG Digital
                  </h3>
                  <p style={{ fontSize: 12, color: P.fgDim, margin: "2px 0" }}>
                    Official Digital Media Production & Marketing Agency
                  </p>
                  <p style={{ fontSize: 12, color: P.purple, fontWeight: 600, margin: "4px 0 0", display: "flex", alignItems: "center", gap: 6 }}>
                    <Mail className="w-3.5 h-3.5 text-blue-600" /> bg.brandgrowth@gmail.com
                  </p>
                </div>
              </div>

              {/* Key Invoice Dates Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div style={{ background: "#F8FAFC", border: `1px solid ${P.border}`, borderRadius: 14, padding: "12px 16px" }}>
                  <p style={{ fontSize: 11, fontWeight: 700, color: P.fgFaint, textTransform: "uppercase", letterSpacing: "0.05em", display: "flex", alignItems: "center", gap: 4 }}>
                    <Calendar className="w-3.5 h-3.5 text-blue-600" /> Issue Date
                  </p>
                  <p style={{ fontSize: 14, fontWeight: 700, color: P.fg, marginTop: 4 }}>{invoice.issue_date ?? "—"}</p>
                </div>

                <div style={{ background: "#F8FAFC", border: `1px solid ${P.border}`, borderRadius: 14, padding: "12px 16px" }}>
                  <p style={{ fontSize: 11, fontWeight: 700, color: P.fgFaint, textTransform: "uppercase", letterSpacing: "0.05em", display: "flex", alignItems: "center", gap: 4 }}>
                    <Clock className="w-3.5 h-3.5 text-amber-600" /> Due Date
                  </p>
                  <p style={{ fontSize: 14, fontWeight: 700, color: invoice.status === 'overdue' ? "#dc2626" : P.fg, marginTop: 4 }}>{invoice.due_date ?? "—"}</p>
                </div>

                <div style={{ background: "#F8FAFC", border: `1px solid ${P.border}`, borderRadius: 14, padding: "12px 16px" }}>
                  <p style={{ fontSize: 11, fontWeight: 700, color: P.fgFaint, textTransform: "uppercase", letterSpacing: "0.05em", display: "flex", alignItems: "center", gap: 4 }}>
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Payment Status
                  </p>
                  <p style={{ fontSize: 13, fontWeight: 700, color: invoice.paid_date ? "#059669" : (STATUS_MAP[invoice.status]?.color ?? P.fg), marginTop: 4 }}>
                    {invoice.paid_date ? `Paid on ${invoice.paid_date}` : (STATUS_MAP[invoice.status]?.label ?? invoice.status)}
                  </p>
                </div>
              </div>

              {/* Line Items Table */}
              {invoice.items.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p style={{ fontSize: 11, fontWeight: 800, color: P.fgFaint, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                      Invoice Line Items
                    </p>
                    <span style={{ fontSize: 12, color: P.fgDim }}>
                      {invoice.items.length} {invoice.items.length === 1 ? "item" : "items"}
                    </span>
                  </div>

                  <div style={{ border: `1px solid ${P.border}`, borderRadius: 16, overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.03)" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr style={{ background: P.purpleFaint, borderBottom: `1px solid ${P.border}` }}>
                          <th style={{ padding: "12px 18px", textAlign: "left", fontSize: 11, fontWeight: 800, color: P.fgDim, letterSpacing: "0.06em", textTransform: "uppercase" }}>
                            Description
                          </th>
                          <th style={{ padding: "12px 18px", textAlign: "center", fontSize: 11, fontWeight: 800, color: P.fgDim, letterSpacing: "0.06em", textTransform: "uppercase" }} className="hidden sm:table-cell">
                            Qty
                          </th>
                          <th style={{ padding: "12px 18px", textAlign: "right", fontSize: 11, fontWeight: 800, color: P.fgDim, letterSpacing: "0.06em", textTransform: "uppercase" }} className="hidden sm:table-cell">
                            Price Before / After
                          </th>
                          <th style={{ padding: "12px 18px", textAlign: "right", fontSize: 11, fontWeight: 800, color: P.fgDim, letterSpacing: "0.06em", textTransform: "uppercase" }}>
                            Total Due
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoice.items.map((item, i) => (
                          <tr key={item.id} style={{ borderTop: i > 0 ? `1px solid ${P.border}` : "none", background: "#ffffff" }}>
                            <td style={{ padding: "14px 18px" }}>
                              <p style={{ fontSize: 14, fontWeight: 700, color: P.fg, margin: 0 }}>{item.description}</p>
                              {hasDiscount && (
                                <div className="flex items-center gap-2 mt-1">
                                  <span style={{ fontSize: 11, fontWeight: 700, color: "#059669", background: "rgba(16,185,129,0.1)", padding: "1px 6px", borderRadius: 4 }}>
                                    {discountPct > 0 ? `${discountPct}% Package Discount` : 'Discount Applied'}
                                  </span>
                                </div>
                              )}
                            </td>
                            <td style={{ padding: "14px 18px", textAlign: "center", fontSize: 13, color: P.fgDim }} className="hidden sm:table-cell">
                              {item.quantity}
                            </td>
                            <td style={{ padding: "14px 18px", textAlign: "right", fontSize: 13, color: P.fgDim }} className="hidden sm:table-cell">
                              {hasDiscount ? (
                                <div>
                                  <span style={{ textDecoration: "line-through", color: "#94a3b8", fontSize: 12, marginRight: 6 }}>
                                    {fmt(originalTotal, invoice.currency)}
                                  </span>
                                  <span style={{ fontWeight: 700, color: P.fg }}>
                                    {fmt(item.unit_price, invoice.currency)}
                                  </span>
                                </div>
                              ) : (
                                fmt(item.unit_price, invoice.currency)
                              )}
                            </td>
                            <td style={{ padding: "14px 18px", textAlign: "right", fontSize: 14, fontWeight: 800, color: P.fg }}>
                              {fmt(item.total, invoice.currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Package Services Breakdown */}
              {hasPackage && packageServices.length > 0 && (
                <div style={{
                  background: "linear-gradient(135deg, rgba(29,78,216,0.03) 0%, rgba(240,249,255,0.7) 100%)",
                  border: `1.5px solid rgba(29,78,216,0.18)`,
                  borderRadius: 18,
                  padding: "20px 22px",
                  boxShadow: "0 2px 10px rgba(29,78,216,0.03)"
                }}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        background: "linear-gradient(135deg,#3b82f6,#1D4ED8)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "#fff",
                        boxShadow: "0 2px 6px rgba(29,78,216,0.3)"
                      }}>
                        <Package className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 style={{ fontSize: 15, fontWeight: 800, color: P.fg, margin: 0 }}>
                          Included Services & Features
                        </h4>
                        <p style={{ fontSize: 12, color: P.purple, fontWeight: 600 }}>
                          {invoice.package?.name ?? invoice.service ?? "Selected Package"} Breakdown
                        </p>
                      </div>
                    </div>

                    {/* Price Before and After Discount Header Pill */}
                    <div className="flex items-center gap-2 flex-wrap">
                      {hasDiscount && (
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 shadow-sm text-xs">
                          <span style={{ color: "#64748b" }}>Original Value:</span>
                          <span style={{ textDecoration: "line-through", color: "#94a3b8", fontWeight: 600 }}>
                            {fmt(originalTotal, invoice.currency)}
                          </span>
                          <span style={{ color: "#059669", fontWeight: 800, background: "rgba(16,185,129,0.12)", padding: "1px 6px", borderRadius: 4 }}>
                            {discountPct > 0 ? `${discountPct}% OFF` : `-${fmt(discountAmt, invoice.currency)}`}
                          </span>
                          <span style={{ color: P.fg, fontWeight: 800 }}>
                            {fmt(invoice.amount, invoice.currency)}
                          </span>
                        </div>
                      )}
                      <span style={{ fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 99, background: "#F1F5F9", color: "#475569", border: "1px solid #E2E8F0" }}>
                        {packageServices.length} {packageServices.length === 1 ? "Service" : "Services"}
                      </span>
                    </div>
                  </div>

                  {invoice.package?.description && (
                    <p style={{ fontSize: 12, color: P.fgDim, marginBottom: 14, lineHeight: 1.5 }}>
                      {invoice.package.description}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                    {packageServices.map((svc) => {
                      const qty = svc.qty ?? 1
                      const unit = svc.unit_price ?? svc.amount ?? 0
                      const total = svc.total_price ?? (qty * unit)
                      return (
                        <div
                          key={svc.id}
                          style={{
                            background: "#ffffff",
                            border: `1px solid rgba(29,78,216,0.12)`,
                            borderRadius: 14,
                            padding: "14px 16px",
                            boxShadow: "0 1px 4px rgba(0,0,0,0.02)",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "space-between"
                          }}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-3 mb-1">
                              <div className="flex items-center gap-2">
                                <div style={{ width: 22, height: 22, borderRadius: 99, background: "rgba(16,185,129,0.15)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                </div>
                                <span style={{ fontSize: 13, fontWeight: 700, color: P.fg, lineHeight: 1.3 }}>
                                  {svc.name}
                                </span>
                              </div>

                              {/* Amount and Qty display */}
                              <div className="flex items-center gap-1.5 flex-shrink-0">
                                <span style={{
                                  fontSize: 11,
                                  fontWeight: 700,
                                  padding: "2px 8px",
                                  borderRadius: 6,
                                  background: "#F1F5F9",
                                  color: "#334155",
                                  border: "1px solid #E2E8F0"
                                }}>
                                  Qty: {qty}
                                </span>
                                {unit > 0 && (
                                  <span style={{
                                    fontSize: 12,
                                    fontWeight: 800,
                                    color: "#0F172A",
                                    background: "rgba(15,23,42,0.05)",
                                    padding: "2px 8px",
                                    borderRadius: 6,
                                    border: "1px solid rgba(15,23,42,0.1)"
                                  }}>
                                    {qty > 1 ? `${qty} × ${fmt(unit, invoice.currency)} = ${fmt(total, invoice.currency)}` : fmt(unit, invoice.currency)}
                                  </span>
                                )}
                              </div>
                            </div>

                            {svc.description && (
                              <p style={{ fontSize: 11, color: P.fgDim, marginTop: 6, lineHeight: 1.45, paddingLeft: 30 }}>
                                {svc.description}
                              </p>
                            )}
                          </div>

                          {svc.deliverables && svc.deliverables.length > 0 && (
                            <div style={{ marginTop: 10, paddingTop: 8, borderTop: `1px solid ${P.border}`, paddingLeft: 30 }}>
                              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 3 }}>
                                {svc.deliverables.map((deliv, di) => (
                                  <li key={di} style={{ fontSize: 11, color: P.fgDim, display: "flex", alignItems: "center", gap: 5 }}>
                                    <span style={{ color: "#10b981", fontWeight: 700 }}>•</span> {deliv}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Single Service Deliverables (if not package) */}
              {!hasPackage && serviceDetails && serviceDetails.deliverables && serviceDetails.deliverables.length > 0 && (
                <div style={{
                  background: "#F8FAFC",
                  border: `1px solid ${P.border}`,
                  borderRadius: 16,
                  padding: "16px 20px"
                }}>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-blue-600" />
                      <h4 style={{ fontSize: 13, fontWeight: 800, color: P.fg, margin: 0 }}>
                        Service Deliverables ({serviceDetails.name})
                      </h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 6, background: "#F1F5F9", color: "#334155", border: "1px solid #E2E8F0" }}>
                        Qty: {serviceDetails.qty ?? 1}
                      </span>
                      {(serviceDetails.amount || serviceDetails.unit_price) && (serviceDetails.amount ?? serviceDetails.unit_price ?? 0) > 0 && (
                        <span style={{ fontSize: 12, fontWeight: 800, color: "#0F172A", background: "rgba(16,185,129,0.08)", padding: "2px 8px", borderRadius: 6, border: "1px solid rgba(16,185,129,0.2)" }}>
                          {fmt(serviceDetails.amount ?? serviceDetails.unit_price ?? 0, invoice.currency)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                    {serviceDetails.deliverables.map((deliv, idx) => (
                      <div key={idx} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: P.fgDim }}>
                        <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                        <span>{deliv}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Summary and Grand Total Card: Showing Before and After Discount */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-5 rounded-2xl"
                style={{ background: "#F8FAFC", border: `1px solid ${P.border}` }}
              >
                <div className="space-y-1.5">
                  <span style={{ fontSize: 11, fontWeight: 800, color: P.fgFaint, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                    Payment Summary
                  </span>
                  <div className="flex flex-col gap-1 text-xs text-slate-600">
                    {hasDiscount ? (
                      <>
                        <div className="flex items-center gap-3">
                          <span className="text-slate-500">Price Before Discount:</span>
                          <span style={{ textDecoration: "line-through", color: "#94a3b8", fontWeight: 700 }}>
                            {fmt(originalTotal, invoice.currency)}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-emerald-600 font-bold">
                          <span>Package Discount {discountPct > 0 ? `(${discountPct}% OFF)` : ''}:</span>
                          <span>-{fmt(discountAmt > 0 ? discountAmt : (originalTotal - invoice.amount), invoice.currency)}</span>
                        </div>
                        <div className="flex items-center gap-3 font-semibold text-slate-800">
                          <span>Package Price (After Discount):</span>
                          <span>{fmt(invoice.amount, invoice.currency)}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-3">
                        <span>Subtotal:</span>
                        <strong className="text-slate-800">{fmt(invoice.amount, invoice.currency)}</strong>
                      </div>
                    )}
                    {invoice.tax_amount > 0 && (
                      <div className="flex items-center gap-3">
                        <span>Tax / VAT:</span>
                        <strong className="text-slate-800">{fmt(invoice.tax_amount, invoice.currency)}</strong>
                      </div>
                    )}
                  </div>
                </div>

                <div style={{
                  background: "linear-gradient(135deg,#1E3A8A,#1D4ED8)",
                  borderRadius: 16,
                  padding: "14px 28px",
                  color: "#ffffff",
                  textAlign: "right",
                  boxShadow: "0 4px 14px rgba(29,78,216,0.25)"
                }}>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.8)", textTransform: "uppercase", letterSpacing: "0.08em", margin: 0 }}>
                    Total Due (After Discount)
                  </p>
                  <p style={{ fontSize: 24, fontWeight: 900, color: "#ffffff", margin: "3px 0 0", letterSpacing: "-0.02em" }}>
                    {fmt(invoice.total_amount, invoice.currency)}
                  </p>
                </div>
              </div>

              {/* SPACIOUS SIGNATURE & AUTHORIZATION SECTION (BG DIGITAL & CLIENT NAME) */}
              <div style={{
                background: "#F8FAFC",
                border: `1.5px solid rgba(29,78,216,0.18)`,
                borderRadius: 20,
                padding: "20px 22px"
              }}>
                <div className="flex items-center justify-between mb-4">
                  <span style={{ fontSize: 11, fontWeight: 800, color: P.purple, letterSpacing: "0.08em", textTransform: "uppercase", display: "flex", alignItems: "center", gap: 6 }}>
                    <PenTool className="w-3.5 h-3.5 text-blue-600" /> Authorized Signatures & Authorization
                  </span>
                  <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 10px", borderRadius: 99, background: "rgba(16,185,129,0.1)", color: "#059669", border: "1px solid rgba(16,185,129,0.2)", display: "flex", alignItems: "center", gap: 4 }}>
                    <CheckCircle2 className="w-3.5 h-3.5" /> Legally Binding Record
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Provider Signature Card */}
                  <div style={{
                    background: "#ffffff",
                    border: `1px solid ${P.border}`,
                    borderRadius: 14,
                    padding: "16px 18px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    minHeight: 144
                  }}>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span style={{ fontSize: 10, fontWeight: 800, color: P.purple, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                          ISSUED & AUTHORIZED BY
                        </span>
                        <span style={{ fontSize: 9, fontWeight: 700, background: P.purpleSoft, color: P.purple, padding: "1px 6px", borderRadius: 4 }}>
                          BG Digital
                        </span>
                      </div>
                      <p style={{ fontWeight: 800, color: P.fg, fontSize: 13, margin: "2px 0 0" }}>
                        BG Digital
                      </p>
                    </div>

                    {/* Signature font with clean line & signing room */}
                    <div style={{ marginTop: 18 }}>
                      <div style={{
                        fontFamily: "'Brush Script MT', 'Segoe Script', cursive, sans-serif",
                        fontSize: 26,
                        color: P.purple,
                        borderBottom: `1.5px solid #0F172A`,
                        paddingBottom: 4,
                        lineHeight: 1.2,
                        userSelect: "none"
                      }}>
                        BG Digital
                      </div>
                      <p style={{ fontSize: 9, fontWeight: 700, color: P.fgFaint, textTransform: "uppercase", letterSpacing: "0.06em", textAlign: "center", marginTop: 4 }}>
                        Authorized Representative Signature & Official Seal
                      </p>

                      <div className="flex items-center justify-between mt-3 pt-2 text-xs border-t border-slate-100 text-slate-600">
                        <span>Representative: <strong className="text-slate-900">BG Digital</strong></span>
                        <span>Date: <strong className="text-slate-900">{invoice.issue_date ?? "____/____/20__"}</strong></span>
                      </div>
                    </div>
                  </div>

                  {/* Client Signature & Authorization Card */}
                  <div style={{
                    background: "#ffffff",
                    border: `1.5px dashed rgba(29,78,216,0.4)`,
                    borderRadius: 14,
                    padding: "16px 18px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    minHeight: 144
                  }}>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span style={{ fontSize: 10, fontWeight: 800, color: P.fg, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                          CLIENT ACCEPTANCE & SIGNATURE
                        </span>
                        <span style={{ fontSize: 9, fontWeight: 800, background: "#EFF6FF", color: "#1D4ED8", padding: "1px 6px", borderRadius: 4, border: "1px solid #BFDBFE" }}>
                          ✍️ SIGN HERE
                        </span>
                      </div>
                      <p style={{ fontWeight: 800, color: P.fg, fontSize: 13, margin: "2px 0 0" }}>
                        {invoice.client_name ?? "Valued Client"}
                      </p>
                    </div>

                    {/* Client Signature in signature font with clean line & signing room */}
                    <div style={{ marginTop: 18 }}>
                      <div style={{
                        fontFamily: "'Brush Script MT', 'Segoe Script', cursive, sans-serif",
                        fontSize: 26,
                        color: "#0F172A",
                        borderBottom: `1.5px solid #0F172A`,
                        paddingBottom: 4,
                        lineHeight: 1.2,
                        userSelect: "none"
                      }}>
                        {invoice.client_name ?? "Client Signature"}
                      </div>
                      <p style={{ fontSize: 9, fontWeight: 800, color: P.fg, textTransform: "uppercase", letterSpacing: "0.06em", textAlign: "center", marginTop: 4 }}>
                        Authorized Client Signature / Official Stamp
                      </p>

                      <div className="flex items-center justify-between mt-3 pt-2 text-xs border-t border-slate-100 text-slate-600">
                        <div>
                          Client: <strong className="text-slate-900">{invoice.client_name ?? "________________"}</strong>
                        </div>
                        <div className="text-right">
                          Date: <strong className="text-slate-900">____ / ____ / 20____</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Invoice Notes */}
              {invoice.notes && (
                <div style={{ background: P.purpleFaint, borderRadius: 14, padding: "14px 18px", border: `1px solid rgba(29,78,216,0.12)` }}>
                  <p style={{ fontSize: 11, fontWeight: 800, color: P.purple, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4, display: "flex", alignItems: "center", gap: 5 }}>
                    <FileText className="w-3.5 h-3.5" /> Notes & Instructions
                  </p>
                  <p style={{ fontSize: 13, color: P.fgDim, whiteSpace: "pre-wrap", lineHeight: 1.5, margin: 0 }}>{invoice.notes}</p>
                </div>
              )}
            </>
          ) : null}

          {/* Footer Actions */}
          <DialogFooter style={{ marginTop: 24, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, borderTop: `1px solid ${P.border}`, paddingTop: 18 }}>
            <div className="flex items-center gap-2 flex-wrap">
              {invoice && (
                <>
                  <Button
                    onClick={handleDirectDownload}
                    disabled={downloadingPdf}
                    style={{
                      borderRadius: 12,
                      gap: 7,
                      height: 42,
                      fontWeight: 700,
                      background: "linear-gradient(135deg, #1D4ED8, #1E40AF)",
                      color: "#fff",
                      border: "none",
                      boxShadow: "0 2px 8px rgba(29,78,216,0.25)"
                    }}
                  >
                    {downloadingPdf ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Download className="h-4 w-4" />}
                    Save PDF
                  </Button>

                  <Button
                    onClick={handleExcelExport}
                    disabled={exportingExcel}
                    style={{
                      borderRadius: 12,
                      gap: 7,
                      height: 42,
                      fontWeight: 700,
                      background: "linear-gradient(135deg, #10B981, #059669)",
                      color: "#fff",
                      border: "none",
                      boxShadow: "0 2px 8px rgba(5,150,105,0.25)"
                    }}
                  >
                    {exportingExcel ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <FileSpreadsheet className="h-4 w-4" />}
                    Export Excel
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() => printInvoice(invoice)}
                    style={{ borderRadius: 12, gap: 6, height: 42, fontWeight: 600 }}
                  >
                    <Printer className="h-4 w-4 text-slate-600" />
                    Print
                  </Button>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              {canPay && (
                <Button
                  onClick={handlePay}
                  disabled={marking}
                  style={{
                    borderRadius: 12,
                    background: "linear-gradient(135deg, #10B981, #059669)",
                    color: "#fff",
                    border: "none",
                    height: 42,
                    padding: "0 22px",
                    fontWeight: 700,
                    boxShadow: "0 4px 14px rgba(5,150,105,0.3)",
                    ...(marking ? {} : payBtnFlash)
                  }}
                >
                  {marking ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CreditCard className="h-4 w-4 mr-2" />}
                  Pay the bill
                </Button>
              )}
              <Button
                variant="outline"
                onClick={onClose}
                style={{ borderRadius: 12, height: 42, fontWeight: 600 }}
              >
                Close
              </Button>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function BillingPage() {
  const { invoices, refreshInvoices } = useClientPortal()
  const [selectedId, setSelectedId]       = useState<number | null>(null)
  const [modalOpen, setModalOpen]         = useState(false)
  const [markingId, setMarkingId]         = useState<number | null>(null)
  const [downloadingId, setDownloadingId] = useState<number | null>(null)
  const [exportingId, setExportingId]     = useState<number | null>(null)

  const handleDownload = async (id: number) => {
    setDownloadingId(id)
    try {
      const res = await portalApi.invoiceDetail(id)
      const inv = (res as any)?.invoice ?? res ?? null
      if (inv) await downloadDirectPdf(inv)
    } finally {
      setDownloadingId(null)
    }
  }

  const handleExportExcel = async (id: number) => {
    setExportingId(id)
    try {
      const res = await portalApi.invoiceDetail(id)
      const inv = (res as any)?.invoice ?? res ?? null
      if (inv) await exportInvoiceToExcel(inv)
    } finally {
      setExportingId(null)
    }
  }

  const handleMarkPaid = async (id: number) => {
    setMarkingId(id)
    try {
      await portalApi.markInvoicePaid(id)
      await refreshInvoices()
    } catch {
      // ignore — modal already shows optimistic update
    } finally {
      setMarkingId(null)
    }
  }

  const totalPaid = invoices.filter(i => i.status === "paid").reduce((s, i) => s + i.total_amount, 0)
  const totalDue  = invoices.filter(i => i.status === "sent" || i.status === "pending" || i.status === "overdue").reduce((s, i) => s + i.total_amount, 0)
  const overdue   = invoices.filter(i => i.status === "overdue").length

  return (
    <div style={{ backgroundColor: P.bg, minHeight: "100%", fontFamily: "inherit" }}>

      {/* Header */}
      <div style={{ padding: "32px 32px 24px", borderBottom: `1px solid ${P.border}`, background: "#ffffff" }}>
        <p style={{ fontSize: 11, fontWeight: 700, color: P.purpleDim, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6 }}>
          Client Portal
        </p>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: P.fg, margin: 0, letterSpacing: "-0.01em", display: "flex", alignItems: "center", gap: 10 }}>
          <Receipt style={{ width: 22, height: 22, color: P.purple }} />
          Billing & Invoices
        </h1>
        <p style={{ fontSize: 13, color: P.fgDim, marginTop: 4 }}>Manage invoices, view service package breakdowns, and track payment receipts.</p>
      </div>

      <div style={{ padding: "24px 32px", display: "flex", flexDirection: "column", gap: 20 }}>

        {/* KPI summary */}
        {invoices.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
            {[
              { label: "Total Paid",   value: fmt(totalPaid), color: "#059669" },
              { label: "Outstanding",  value: fmt(totalDue),  color: totalDue > 0 ? "#b45309" : P.fg },
              { label: "Overdue",      value: overdue,        color: overdue  > 0 ? "#dc2626" : P.fg },
            ].map((k: { label: string; value: string | number; color: string }) => (
              <div key={k.label} style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 16, padding: "18px 22px", boxShadow: "0 1px 6px rgba(109,40,217,0.04)" }}>
                <p style={{ fontSize: 24, fontWeight: 800, color: k.color, margin: 0, letterSpacing: "-0.02em" }}>{k.value}</p>
                <p style={{ fontSize: 12, color: P.fgDim, marginTop: 4, fontWeight: 500 }}>{k.label}</p>
              </div>
            ))}
          </div>
        )}

        {invoices.length === 0 ? (
          <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 18, padding: "64px 32px", textAlign: "center" }}>
            <Receipt style={{ width: 40, height: 40, color: P.fgFaint, margin: "0 auto 12px" }} />
            <p style={{ fontSize: 15, fontWeight: 600, color: P.fg }}>No invoices found</p>
            <p style={{ fontSize: 13, color: P.fgDim, marginTop: 4 }}>When you purchase a package or submit service requests, invoices will appear here.</p>
          </div>
        ) : (
          <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 18, overflow: "hidden", boxShadow: "0 1px 8px rgba(15,23,42,0.04)" }}>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: P.purpleFaint, borderBottom: `1px solid ${P.border}` }}>
                    {["Invoice #", "Service / Package", "Due Date", "Amount", "Status", "Actions"].map((h, i) => (
                      <th key={i} style={{ padding: "14px 20px", textAlign: i >= 3 ? (i === 3 ? "right" : i === 4 ? "center" : "right") : "left", fontSize: 11, fontWeight: 800, color: P.fgDim, letterSpacing: "0.06em", textTransform: "uppercase" }}
                        className={i === 1 ? "hidden sm:table-cell" : i === 2 ? "hidden md:table-cell" : ""}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv, i) => (
                    <tr
                      key={inv.id}
                      style={{
                        borderTop: i > 0 ? `1px solid ${P.border}` : "none",
                        background: inv.status === "overdue" ? "rgba(220,38,38,0.02)" : "transparent",
                        transition: "background .15s"
                      }}
                      onMouseOver={e => { (e.currentTarget as HTMLElement).style.background = "#F8FAFC" }}
                      onMouseOut={e => { (e.currentTarget as HTMLElement).style.background = inv.status === "overdue" ? "rgba(220,38,38,0.02)" : "transparent" }}
                    >
                      <td style={{ padding: "14px 20px" }}>
                        <p style={{ fontSize: 13, fontWeight: 700, color: P.fg, margin: 0 }}>{inv.invoice_number || `#${inv.id}`}</p>
                      </td>
                      <td style={{ padding: "14px 20px" }} className="hidden sm:table-cell">
                        <p style={{ fontSize: 13, color: P.fg, fontWeight: 500, maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", margin: 0 }}>
                          {inv.service ?? "—"}
                        </p>
                      </td>
                      <td style={{ padding: "14px 20px" }} className="hidden md:table-cell">
                        {inv.due_date ? (
                          <span style={{ fontSize: 13, color: P.fgDim, display: "flex", alignItems: "center", gap: 5 }}>
                            <Calendar style={{ width: 13, height: 13, color: P.fgFaint }} />{inv.due_date}
                          </span>
                        ) : <span style={{ fontSize: 13, color: P.fgFaint }}>—</span>}
                      </td>
                      <td style={{ padding: "14px 20px", textAlign: "right" }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: P.fg }}>{fmt(inv.total_amount, inv.currency)}</span>
                      </td>
                      <td style={{ padding: "14px 20px", textAlign: "center" }}>
                        <Pill status={inv.status} />
                      </td>
                      <td style={{ padding: "14px 20px", textAlign: "right" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8 }}>
                          {!['paid','cancelled'].includes(inv.status) && (
                            <button
                              onClick={() => handleMarkPaid(inv.id)}
                              disabled={markingId === inv.id}
                              style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 8, background: "rgba(5,150,105,0.1)", color: "#059669", fontSize: 12, fontWeight: 700, border: "1px solid rgba(5,150,105,0.3)", cursor: markingId === inv.id ? "not-allowed" : "pointer", opacity: markingId === inv.id ? 0.6 : 1, ...(markingId !== inv.id ? payBtnFlash : {}) }}
                            >
                              {markingId === inv.id
                                ? <Loader2 style={{ width: 12, height: 12 }} className="animate-spin" />
                                : <CreditCard style={{ width: 12, height: 12 }} />}
                              Pay
                            </button>
                          )}
                          <button
                            onClick={() => handleDownload(inv.id)}
                            disabled={downloadingId === inv.id}
                            style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 8, background: "rgba(29,78,216,0.08)", color: P.purple, fontSize: 12, fontWeight: 600, border: "1px solid rgba(29,78,216,0.2)", cursor: downloadingId === inv.id ? "not-allowed" : "pointer", opacity: downloadingId === inv.id ? 0.6 : 1 }}
                            title="Download PDF"
                          >
                            {downloadingId === inv.id
                              ? <Loader2 style={{ width: 12, height: 12 }} className="animate-spin" />
                              : <Download style={{ width: 12, height: 12 }} />}
                            PDF
                          </button>
                          <button
                            onClick={() => handleExportExcel(inv.id)}
                            disabled={exportingId === inv.id}
                            style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 8, background: "rgba(16,185,129,0.08)", color: "#059669", fontSize: 12, fontWeight: 600, border: "1px solid rgba(16,185,129,0.2)", cursor: exportingId === inv.id ? "not-allowed" : "pointer", opacity: exportingId === inv.id ? 0.6 : 1 }}
                            title="Export to Excel Spreadsheet"
                          >
                            {exportingId === inv.id
                              ? <Loader2 style={{ width: 12, height: 12 }} className="animate-spin" />
                              : <FileSpreadsheet style={{ width: 12, height: 12 }} />}
                            Excel
                          </button>
                          <button
                            onClick={() => { setSelectedId(inv.id); setModalOpen(true) }}
                            style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 14px", borderRadius: 8, background: P.purpleFaint, color: P.purple, fontSize: 12, fontWeight: 700, border: "none", cursor: "pointer" }}
                          >
                            <Eye style={{ width: 13, height: 13 }} /> View
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <InvoiceDetailModal
        id={selectedId}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onMarkPaid={handleMarkPaid}
      />
    </div>
  )
}
