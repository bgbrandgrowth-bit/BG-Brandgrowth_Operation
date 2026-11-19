import React from "react"
import { formatCurrency } from "@/lib/utils"
import type { ExpenseRecord } from "@/lib/finance-api"
import { registerKhmerPdfFont, KHMER_PDF_FONT } from "@/lib/pdf-khmer-font"
import { checkIsPayrollGroup } from "@/lib/expenses-payroll-sort"

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
const COMPANY_NAME = "Brand Growth Digital Marketing"
const REPORT_DEPARTMENT = "Finance Division"
const to2 = (n: number) => String(n).padStart(2, "0")
const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : ""

export interface ExportExpensesPdfParams {
  filterMonth: string
  filterYear: number
  records: ExpenseRecord[]
  grandTotal: number
  reportRows: Array<{
    id: number
    date?: string | null
    title?: string
    positionOrService?: string
    vendor?: string
    paymentMethod?: string
    approval?: string
    paid?: string
    amount?: number
    total?: number
    [key: string]: any
  }>
  categoryGroups: Array<{
    name: string
    items: ExpenseRecord[]
    total: number
  }>
}

export async function generateExpensesPdfBlob({
  filterMonth,
  filterYear,
  records,
  grandTotal,
  reportRows,
  categoryGroups,
}: ExportExpensesPdfParams): Promise<{ blob: Blob; url: string; name: string }> {
  const { pdf, Document, Page, Text, View, StyleSheet, Font } = await import("@react-pdf/renderer")
  registerKhmerPdfFont(Font)

  const monthTitle = filterMonth === "all" ? `All Months ${filterYear}` : `${MONTHS[Number(filterMonth) - 1]} ${filterYear}`
  const monthTag   = filterMonth === "all" ? "all-months" : `${filterYear}-${to2(Number(filterMonth))}`
  const rlu        = new Map(reportRows.map(r => [r.id, r]))
  const generatedOn = new Date().toLocaleDateString("en-US", { weekday:"short", month:"short", day:"numeric", year:"numeric" })

  const approvedTotal = records.filter(r => r.approval_status === "approved").reduce((s, r) => s + Number(r.amount||0), 0)
  const pendingTotal  = records.filter(r => r.approval_status === "pending").reduce((s, r) => s + Number(r.amount||0), 0)

  const C = {
    brand:      "#4F46E5",
    brandMid:   "#6366F1",
    brandLight: "#EEF2FF",
    brandPale:  "#F5F3FF",
    cyan:       "#0891B2",
    cyanLight:  "#E0F2FE",
    green:      "#16A34A",
    greenLight: "#DCFCE7",
    amber:      "#D97706",
    amberLight: "#FEF3C7",
    red:        "#DC2626",
    redLight:   "#FEE2E2",
    sl900:      "#0F172A",
    sl800:      "#1E293B",
    sl700:      "#334155",
    sl600:      "#475569",
    sl500:      "#64748B",
    sl400:      "#94A3B8",
    sl300:      "#CBD5E1",
    sl200:      "#E2E8F0",
    sl100:      "#F1F5F9",
    sl50:       "#F8FAFC",
    white:      "#FFFFFF",
  }

  const S = StyleSheet.create({
    page: { padding: 0, fontSize: 9, fontFamily: KHMER_PDF_FONT, backgroundColor: C.sl50 },
    header: {
      backgroundColor: C.white,
      paddingTop: 10, paddingBottom: 0,
      paddingHorizontal: 24,
      borderBottomWidth: 2.5, borderBottomColor: C.brand,
    },
    headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    logoBlock: { flexDirection: "row", alignItems: "center", gap: 7 },
    logoCircle: {
      width: 24, height: 24, borderRadius: 12,
      backgroundColor: C.brand, justifyContent: "center", alignItems: "center",
    },
    logoTxt: { color: C.white, fontSize: 9, fontFamily: KHMER_PDF_FONT, fontWeight: "bold" },
    companyName: { color: C.sl900, fontSize: 11.5, fontFamily: KHMER_PDF_FONT, fontWeight: "bold" },
    companyDept: { color: C.sl500, fontSize: 6.5, marginTop: 1, fontFamily: KHMER_PDF_FONT },
    headerRight: { alignItems: "flex-end", paddingBottom: 8 },
    docBadge: {
      backgroundColor: C.brandLight, borderWidth: 0.8, borderColor: C.brand,
      paddingHorizontal: 6, paddingVertical: 2, borderRadius: 3, marginBottom: 4,
    },
    docBadgeTxt: { color: C.brand, fontSize: 6, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", letterSpacing: 1.2 },
    reportPeriod: { color: C.sl800, fontSize: 11, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", textAlign: "right" },
    reportDate: { color: C.sl400, fontSize: 6.5, marginTop: 2, textAlign: "right", fontFamily: KHMER_PDF_FONT },
    body: { paddingHorizontal: 22, paddingTop: 11, paddingBottom: 50 },
    kpiStrip: { flexDirection: "row", gap: 6, marginBottom: 11 },
    kpiCell: {
      flex: 1, backgroundColor: C.white,
      borderWidth: 0.8, borderColor: C.sl200,
      borderRadius: 5,
      paddingVertical: 8, paddingHorizontal: 9,
    },
    kpiAccentBrand:  { borderTopWidth: 3, borderTopColor: C.brand },
    kpiAccentSlate:  { borderTopWidth: 3, borderTopColor: C.sl400 },
    kpiAccentGreen:  { borderTopWidth: 3, borderTopColor: C.green },
    kpiAccentAmber:  { borderTopWidth: 3, borderTopColor: C.amber },
    kpiAccentRed:    { borderTopWidth: 3, borderTopColor: C.red },
    kpiLabel: { fontSize: 5.5, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.sl500, letterSpacing: 1.1, marginBottom: 4 },
    kpiVal:      { fontSize: 12, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.sl900 },
    kpiBrand:    { color: C.brand },
    kpiGreen:    { color: C.green },
    kpiAmber:    { color: C.amber },
    kpiRed:      { color: C.red },
    kpiSub: { fontSize: 5.5, color: C.sl400, marginTop: 3, fontFamily: KHMER_PDF_FONT },
    secRow: { flexDirection: "row", alignItems: "center", marginBottom: 5, gap: 5 },
    secPill: { width: 3, height: 9, backgroundColor: C.brand, borderRadius: 2 },
    secTxt: { fontSize: 7, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.sl700, letterSpacing: 0.7 },
    sumTable: {
      borderWidth: 0.8, borderColor: C.sl200,
      borderRadius: 4, overflow: "hidden", marginBottom: 11,
      backgroundColor: C.white,
    },
    sumHead: {
      flexDirection: "row", backgroundColor: C.brandLight,
      paddingVertical: 5, paddingHorizontal: 10,
      borderBottomWidth: 0.8, borderBottomColor: C.sl200,
    },
    sumHeadTxt: { fontSize: 6.5, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.brand },
    sumRow: { flexDirection: "row", paddingVertical: 4, paddingHorizontal: 10, borderTopWidth: 0.5, borderTopColor: C.sl100 },
    sumRowAlt: { backgroundColor: C.sl50 },
    sumCell: { fontSize: 7.5, color: C.sl700, fontFamily: KHMER_PDF_FONT },
    sumBold: { fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.sl900 },
    sumTot: {
      flexDirection: "row", paddingVertical: 5, paddingHorizontal: 10,
      backgroundColor: C.brand,
      borderTopWidth: 1, borderTopColor: C.brandMid,
    },
    sumTotTxt: { fontSize: 7.5, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.white },
    catBlock: {
      marginBottom: 8, borderRadius: 4, overflow: "hidden",
      borderWidth: 0.8, borderColor: C.sl200,
      backgroundColor: C.white,
    },
    catHead: { flexDirection: "row", alignItems: "stretch" },
    catHeadAccent: { width: 3.5, backgroundColor: C.brand },
    catHeadAccentAmber: { backgroundColor: C.amber },
    catHeadContent: {
      flex: 1, flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      backgroundColor: C.brandLight,
      paddingVertical: 6, paddingHorizontal: 10,
    },
    catHeadContentPay: { backgroundColor: "#EDE9FE" },
    catName: { fontSize: 8, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.sl800 },
    catSub: { fontSize: 6, color: C.sl500, marginTop: 1, fontFamily: KHMER_PDF_FONT },
    catAmt: { fontSize: 9, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.brand },
    catAmtPay: { color: "#7C3AED" },
    catAmtLbl: { fontSize: 5.5, color: C.sl500, marginTop: 1, textAlign: "right", fontFamily: KHMER_PDF_FONT },
    deptHead: {
      flexDirection: "row", alignItems: "center",
      backgroundColor: "#F5F3FF",
      paddingVertical: 3.5, paddingHorizontal: 13, gap: 5,
      borderTopWidth: 0.5, borderTopColor: C.sl200,
    },
    deptDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: "#7C3AED" },
    deptName: { fontSize: 7, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: "#5B21B6" },
    colHead: {
      flexDirection: "row",
      paddingVertical: 3.5, paddingHorizontal: 13,
      backgroundColor: C.sl100,
      borderTopWidth: 0.5, borderTopColor: C.sl200,
    },
    colTxt: { fontSize: 6, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.sl600 },
    dataRow:    { flexDirection: "row", paddingVertical: 4, paddingHorizontal: 13, alignItems: "flex-start" },
    dataRowAlt: { flexDirection: "row", paddingVertical: 4, paddingHorizontal: 13, backgroundColor: C.sl50, alignItems: "flex-start" },
    cell:      { fontSize: 7.5, color: C.sl600, fontFamily: KHMER_PDF_FONT },
    cellDesc:  { fontSize: 7, lineHeight: 1.35, color: C.sl700, fontFamily: KHMER_PDF_FONT, paddingRight: 6 },
    cellBold:  { fontSize: 7.5, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.sl900 },
    cellAmt:   { fontSize: 7.5, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.brand },
    cellGreen: { fontSize: 7.5, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.green },
    cellAmber: { fontSize: 7.5, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.amber },
    cellRed:   { fontSize: 7.5, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.red },
    cellSlate: { fontSize: 7.5, color: C.sl500, fontFamily: KHMER_PDF_FONT },
    grandRow: { flexDirection: "row", justifyContent: "flex-end", marginTop: 10 },
    grandBox: {
      backgroundColor: C.brandLight,
      borderWidth: 1, borderColor: C.brand,
      borderRadius: 5,
      paddingVertical: 8, paddingHorizontal: 16,
      flexDirection: "row", alignItems: "center", gap: 16,
    },
    grandLbl: { fontSize: 7, color: C.sl500, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", letterSpacing: 0.8 },
    grandAmt: { fontSize: 14, fontFamily: KHMER_PDF_FONT, fontWeight: "bold", color: C.brand },
    footer: {
      position: "absolute", bottom: 0, left: 0, right: 0,
      borderTopWidth: 0.8, borderTopColor: C.sl200,
      paddingVertical: 5, paddingHorizontal: 22,
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      backgroundColor: C.white,
    },
    footerTxt: { fontSize: 6.5, color: C.sl400, fontFamily: KHMER_PDF_FONT },
  })

  const cleanText = (val?: string | null) => {
    if (!val) return ""
    const trimmed = String(val).trim()
    return (trimmed === "—" || trimmed === "-") ? "" : trimmed
  }

  const cleanDesc = (val?: string | null) => {
    if (!val) return ""
    const trimmed = String(val).trim()
    if (trimmed === "Operational expense" || trimmed === "Salary payment" || trimmed === "—" || trimmed === "-") {
      return ""
    }
    return trimmed
  }

  const fmtMethod = (val?: string | null) => {
    if (!val) return ""
    const clean = String(val).replace(/[_-]/g, " ").trim()
    if (!clean || clean === "—" || clean === "-") return ""
    return clean.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ")
  }

  const fmtStatus = (val?: string | null) => {
    if (!val) return ""
    const clean = String(val).trim().toLowerCase()
    if (!clean || clean === "—" || clean === "-") return ""
    return clean.charAt(0).toUpperCase() + clean.slice(1)
  }

  const statusCell = (s: string) =>
    s === "approved" ? S.cellGreen : s === "rejected" ? S.cellRed : S.cellAmber
  const paidCell = (s: string) => s === "paid" ? S.cellGreen : S.cellSlate

  const doc = (
    <Document title={`Expense Report — ${monthTitle}`} author={COMPANY_NAME}>
      <Page size="A4" style={S.page}>
        <View style={S.header}>
          <View style={S.headerRow}>
            <View style={S.logoBlock}>
              <View style={S.logoCircle}><Text style={S.logoTxt}>BG</Text></View>
              <View>
                <Text style={S.companyName}>{COMPANY_NAME}</Text>
                <Text style={S.companyDept}>{REPORT_DEPARTMENT}</Text>
              </View>
            </View>
            <View style={S.headerRight}>
              <View style={S.docBadge}><Text style={S.docBadgeTxt}>EXPENSE REPORT</Text></View>
              <Text style={S.reportPeriod}>{monthTitle}</Text>
              <Text style={S.reportDate}>Generated: {generatedOn}</Text>
            </View>
          </View>
        </View>

        <View style={S.body}>
          <View style={S.kpiStrip}>
            <View style={[S.kpiCell, S.kpiAccentBrand]}>
              <Text style={S.kpiLabel}>CATEGORIES</Text>
              <Text style={[S.kpiVal, S.kpiBrand]}>{String(categoryGroups.length)}</Text>
              <Text style={S.kpiSub}>expense groups</Text>
            </View>
            <View style={[S.kpiCell, S.kpiAccentSlate]}>
              <Text style={S.kpiLabel}>TRANSACTIONS</Text>
              <Text style={S.kpiVal}>{String(records.length)}</Text>
              <Text style={S.kpiSub}>total records</Text>
            </View>
            <View style={[S.kpiCell, S.kpiAccentGreen]}>
              <Text style={S.kpiLabel}>APPROVED</Text>
              <Text style={[S.kpiVal, S.kpiGreen]}>{formatCurrency(approvedTotal)}</Text>
              <Text style={S.kpiSub}>{records.filter(r => r.approval_status === "approved").length} records</Text>
            </View>
            <View style={[S.kpiCell, S.kpiAccentAmber]}>
              <Text style={S.kpiLabel}>PENDING</Text>
              <Text style={[S.kpiVal, S.kpiAmber]}>{formatCurrency(pendingTotal)}</Text>
              <Text style={S.kpiSub}>{records.filter(r => r.approval_status === "pending").length} records</Text>
            </View>
            <View style={[S.kpiCell, S.kpiAccentRed]}>
              <Text style={S.kpiLabel}>TOTAL</Text>
              <Text style={[S.kpiVal, S.kpiRed]}>{formatCurrency(grandTotal)}</Text>
              <Text style={S.kpiSub}>gross amount</Text>
            </View>
          </View>

          <View style={S.secRow}><View style={S.secPill} /><Text style={S.secTxt}>CATEGORY SUMMARY</Text></View>
          <View style={S.sumTable}>
            <View style={S.sumHead}>
              <Text style={[S.sumHeadTxt, { width: "6%" }]}>#</Text>
              <Text style={[S.sumHeadTxt, { width: "50%" }]}>Category</Text>
              <Text style={[S.sumHeadTxt, { width: "18%", textAlign: "center" }]}>Records</Text>
              <Text style={[S.sumHeadTxt, { width: "26%", textAlign: "right" }]}>Amount</Text>
            </View>
            {categoryGroups.map((g, i) => (
              <View key={g.name} style={[S.sumRow, i % 2 === 1 ? S.sumRowAlt : {}]}>
                <Text style={[S.sumCell, { width: "6%" }]}>{String(i + 1)}</Text>
                <Text style={[S.sumCell, S.sumBold, { width: "50%" }]}>{g.name}</Text>
                <Text style={[S.sumCell, { width: "18%", textAlign: "center" }]}>{String(g.items.length)}</Text>
                <Text style={[S.sumCell, S.sumBold, { width: "26%", textAlign: "right", color: C.brand }]}>{formatCurrency(g.total)}</Text>
              </View>
            ))}
            <View style={S.sumTot}>
              <Text style={[S.sumTotTxt, { width: "6%" }]} />
              <Text style={[S.sumTotTxt, { width: "50%" }]}>TOTAL</Text>
              <Text style={[S.sumTotTxt, { width: "18%", textAlign: "center" }]}>{String(records.length)}</Text>
              <Text style={[S.sumTotTxt, { width: "26%", textAlign: "right" }]}>{formatCurrency(grandTotal)}</Text>
            </View>
          </View>

          <View style={S.secRow}><View style={S.secPill} /><Text style={S.secTxt}>TRANSACTION DETAIL</Text></View>

          {categoryGroups.map((group) => {
            const groupIsPayroll = checkIsPayrollGroup(group.name, group.items)

            if (groupIsPayroll) {
              const deptMap = new Map<string, typeof group.items>()
              group.items.forEach(item => {
                const dept = item.vendor_name?.trim() || "General Department"
                if (!deptMap.has(dept)) deptMap.set(dept, [])
                deptMap.get(dept)!.push(item)
              })
              return (
                <View key={group.name} style={S.catBlock} wrap={false}>
                  <View style={S.catHead}>
                    <View style={[S.catHeadAccent, S.catHeadAccentAmber]} />
                    <View style={[S.catHeadContent, S.catHeadContentPay]}>
                      <View>
                        <Text style={S.catName}>{group.name}</Text>
                        <Text style={S.catSub}>{group.items.length} staff · payroll cycle</Text>
                      </View>
                      <View>
                        <Text style={[S.catAmt, S.catAmtPay]}>{formatCurrency(group.total)}</Text>
                        <Text style={S.catAmtLbl}>PERIOD PAYROLL</Text>
                      </View>
                    </View>
                  </View>
                  {Array.from(deptMap.entries()).map(([dept, items]) => (
                    <View key={dept}>
                      <View style={S.deptHead}>
                        <View style={S.deptDot} />
                        <Text style={S.deptName}>{dept} · {items.length} staff</Text>
                      </View>
                      <View style={S.colHead}>
                        <Text style={[S.colTxt, { width: "9%" }]}>Date</Text>
                        <Text style={[S.colTxt, { width: "22%" }]}>Staff Name</Text>
                        <Text style={[S.colTxt, { width: "16%" }]}>Position</Text>
                        <Text style={[S.colTxt, { width: "32%" }]}>Description</Text>
                        <Text style={[S.colTxt, { width: "10%" }]}>Status</Text>
                        <Text style={[S.colTxt, { width: "11%", textAlign: "right" }]}>Amount</Text>
                      </View>
                      {items.map((item, idx) => {
                        const desc = cleanDesc(item.description)
                        const staffName = cleanText(item.title)
                        const position = cleanText(item.notes)
                        const status = fmtStatus(item.approval_status)
                        return (
                          <View key={item.id} style={idx % 2 === 0 ? S.dataRow : S.dataRowAlt} wrap={false}>
                            <Text style={[S.cell,     { width: "9%" }]}>{fmtDate(item.expense_date || null)}</Text>
                            <Text style={[S.cellBold, { width: "22%" }]}>{staffName}</Text>
                            <Text style={[S.cell,     { width: "16%" }]}>{position}</Text>
                            <Text style={[S.cellDesc, { width: "32%" }]}>{desc}</Text>
                            <Text style={[statusCell(item.approval_status || "pending"), { width: "10%" }]}>{status}</Text>
                            <Text style={[S.cellAmt,  { width: "11%", textAlign: "right" }]}>{formatCurrency(Number(item.amount))}</Text>
                          </View>
                        )
                      })}
                    </View>
                  ))}
                </View>
              )
            }

            return (
              <View key={group.name} style={S.catBlock} wrap={false}>
                <View style={S.catHead}>
                  <View style={S.catHeadAccent} />
                  <View style={S.catHeadContent}>
                    <View>
                      <Text style={S.catName}>{group.name}</Text>
                      <Text style={S.catSub}>{group.items.length} record{group.items.length !== 1 ? "s" : ""}</Text>
                    </View>
                    <View>
                      <Text style={S.catAmt}>{formatCurrency(group.total)}</Text>
                      <Text style={S.catAmtLbl}>CATEGORY TOTAL</Text>
                    </View>
                  </View>
                </View>
                <View style={S.colHead}>
                  <Text style={[S.colTxt, { width: "9%" }]}>Date</Text>
                  <Text style={[S.colTxt, { width: "15%" }]}>Title / Service</Text>
                  <Text style={[S.colTxt, { width: "34%" }]}>Description</Text>
                  <Text style={[S.colTxt, { width: "10%" }]}>Vendor</Text>
                  <Text style={[S.colTxt, { width: "9%" }]}>Method</Text>
                  <Text style={[S.colTxt, { width: "8%" }]}>Approval</Text>
                  <Text style={[S.colTxt, { width: "5%" }]}>Paid</Text>
                  <Text style={[S.colTxt, { width: "10%", textAlign: "right" }]}>Amount</Text>
                </View>
                {group.items.map((item, idx) => {
                  const r = rlu.get(item.id)
                  const desc = cleanDesc(item.description || (r?.description !== "Operational expense" && r?.description !== "Salary payment" ? r?.description : ""))
                  const title = cleanText(r?.positionOrService || item.title)
                  const vendor = cleanText(r?.vendor || item.vendor_name)
                  const method = fmtMethod(r?.paymentMethod || item.payment_method)
                  const approvalRaw = r?.approval || item.approval_status
                  const approval = fmtStatus(approvalRaw)
                  const paidRaw = r?.paid || item.paid_status
                  const paid = fmtStatus(paidRaw)
                  const amount = Number(item.amount || r?.total || 0)

                  return (
                    <View key={item.id} style={idx % 2 === 0 ? S.dataRow : S.dataRowAlt} wrap={false}>
                      <Text style={[S.cell,     { width: "9%" }]}>{fmtDate(r?.date || item.expense_date || null)}</Text>
                      <Text style={[S.cellBold, { width: "15%" }]}>{title}</Text>
                      <Text style={[S.cellDesc, { width: "34%" }]}>{desc}</Text>
                      <Text style={[S.cell,     { width: "10%" }]}>{vendor}</Text>
                      <Text style={[S.cell,     { width: "9%" }]}>{method}</Text>
                      <Text style={[statusCell(approvalRaw || "pending"), { width: "8%" }]}>{approval}</Text>
                      <Text style={[paidCell(paidRaw || "unpaid"),       { width: "5%" }]}>{paid}</Text>
                      <Text style={[S.cellAmt,  { width: "10%", textAlign: "right" }]}>{formatCurrency(amount)}</Text>
                    </View>
                  )
                })}
              </View>
            )
          })}

          <View style={S.grandRow}>
            <View style={S.grandBox}>
              <Text style={S.grandLbl}>GRAND TOTAL</Text>
              <Text style={S.grandAmt}>{formatCurrency(grandTotal)}</Text>
            </View>
          </View>

        </View>

        <View style={S.footer} fixed>
          <Text style={S.footerTxt}>{COMPANY_NAME} · {REPORT_DEPARTMENT} · {monthTitle}</Text>
          <Text style={S.footerTxt} render={({ pageNumber, totalPages }: { pageNumber: number; totalPages: number }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>

      </Page>
    </Document>
  )

  const blob = await pdf(doc).toBlob()
  const url = URL.createObjectURL(blob)
  const name = `expenses-report-${monthTag}.pdf`
  return { blob, url, name }
}
