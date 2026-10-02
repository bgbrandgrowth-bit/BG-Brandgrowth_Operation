/**
 * ServiceCatalogPDF
 *
 * A @react-pdf/renderer document that generates a full-page, brand-styled
 * Service Catalog for Brand Growth BG. Includes:
 *   1. Cover page
 *   2. Package overview (all packages as cards)
 *   3. Per-package detail pages (service table + savings)
 *   4. Individual services pages (grouped by category)
 *   5. Back cover (CTA)
 */

import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
} from "@react-pdf/renderer"
import React from "react"

// ─── Brand Palette ─────────────────────────────────────────────────────────
const C = {
  bgDark:      "#0F0720",   // deepest bg
  brandDark:   "#1A0B3B",   // cover bg
  brandMid:    "#7C3AED",   // primary accent
  brandLight:  "#A78BFA",   // lighter accent
  brandPale:   "#F3F0FF",   // card bg
  brandBorder: "#DDD6FE",   // card border
  purple2:     "#2D1B69",   // mid-dark purple (decorative)
  white:       "#FFFFFF",
  textDark:    "#1F1340",
  textMid:     "#4B5563",
  textLight:   "#9CA3AF",
  gold:        "#D97706",   // popular / savings
  goldBg:      "#FEF3C7",
  successGreen:"#059669",
  successBg:   "#D1FAE5",
  border:      "#E5E7EB",
  rowAlt:      "#F9FAFB",
  black:       "#000000",
  red:         "#DC2626",
} as const

// ─── Helpers ───────────────────────────────────────────────────────────────
const fmt = (n: number) =>
  "$" + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")

const truncate = (s: string, len: number) =>
  s.length > len ? s.slice(0, len) + "…" : s

// Category → left-border accent colour for service cards
const CAT_COLORS: Record<string, string> = {
  "Social Media":          "#7C3AED",
  "Content Creation":      "#059669",
  "Production":            "#D97706",
  "Design":                "#EC4899",
  "Digital Marketing":     "#2563EB",
  "Performance Marketing": "#DC2626",
}
const catColor = (cat: string): string => CAT_COLORS[cat] ?? C.brandMid

// Per-package accent colours (top stripe)
const PKG_ACCENTS = ["#7C3AED", "#2563EB", "#059669", "#D97706", "#EC4899", "#DC2626"]
const pkgAccent = (idx: number): string => PKG_ACCENTS[idx % PKG_ACCENTS.length]

// Chunk array into fixed-size groups (for 2-column rows)
function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size))
  return out
}

// Group an array by a key-function
function groupBy<T>(arr: T[], fn: (item: T) => string): Record<string, T[]> {
  return arr.reduce<Record<string, T[]>>((acc, item) => {
    const key = fn(item)
    ;(acc[key] = acc[key] ?? []).push(item)
    return acc
  }, {})
}

// ─── Types ─────────────────────────────────────────────────────────────────
interface PdfService {
  id: number
  name: string
  category: string
  description?: string
  pricing: { type: "monthly" | "project"; amount: number }
  deliverables: string[]
  active: boolean
}

interface PdfPackageService {
  id: number
  name: string
  category: string
  qty: number
  pricing: { type: "monthly" | "project"; amount: number }
}

interface PdfPackage {
  id: number
  name: string
  description?: string
  price: number
  duration: "monthly" | "project"
  discount: number
  popular: boolean
  active: boolean
  services: PdfPackageService[]
}

// ─── Styles ────────────────────────────────────────────────────────────────
const S = StyleSheet.create({
  // ── Page ────────────────────────────────────────────────────────────────
  page: {
    fontFamily: "Helvetica",
    backgroundColor: C.white,
    paddingHorizontal: 40,
    paddingTop: 40,
    paddingBottom: 56,          // leave room for footer
  },
  coverPage: {
    fontFamily: "Helvetica",
    backgroundColor: C.brandDark,
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
  },
  backPage: {
    fontFamily: "Helvetica",
    backgroundColor: C.brandDark,
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
  },

  // ── Page Footer ─────────────────────────────────────────────────────────
  pageFooter: {
    position: "absolute",
    bottom: 20,
    left: 40,
    right: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: C.brandBorder,
    paddingTop: 8,
  },
  pageFooterText: {
    fontSize: 7.5,
    color: C.textLight,
  },
  pageFooterBrand: {
    fontSize: 7.5,
    color: C.brandMid,
    fontFamily: "Helvetica-Bold",
  },

  // ── Cover Page ──────────────────────────────────────────────────────────
  coverDecoCircleLg: {
    position: "absolute",
    top: -80,
    right: -80,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: C.purple2,
    opacity: 0.6,
  },
  coverDecoCircleSm: {
    position: "absolute",
    bottom: 80,
    left: -50,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: C.purple2,
    opacity: 0.4,
  },
  coverDecoCircleMd: {
    position: "absolute",
    top: 200,
    right: 30,
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: C.brandMid,
    opacity: 0.3,
  },
  coverInner: {
    flex: 1,
    paddingHorizontal: 50,
    paddingTop: 90,
    paddingBottom: 40,
    flexDirection: "column",
  },
  coverMonogram: {
    fontSize: 96,
    color: C.white,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 4,
    lineHeight: 1,
  },
  coverAgency: {
    fontSize: 22,
    color: C.brandLight,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 10,
    marginTop: 4,
    marginBottom: 28,
  },
  coverDivider: {
    width: 60,
    height: 3,
    backgroundColor: C.brandMid,
    marginBottom: 28,
  },
  coverCatalogLabel: {
    fontSize: 13,
    color: C.textLight,
    letterSpacing: 5,
    fontFamily: "Helvetica",
    marginBottom: 10,
  },
  coverTitle: {
    fontSize: 32,
    color: C.white,
    fontFamily: "Helvetica-Bold",
    lineHeight: 1.15,
    marginBottom: 20,
  },
  coverTagline: {
    fontSize: 13,
    color: C.brandLight,
    fontFamily: "Helvetica-Oblique",
    letterSpacing: 1,
  },
  coverStatsRow: {
    flexDirection: "row",
    gap: 24,
    marginTop: "auto",
    paddingTop: 40,
  },
  coverStatBox: {
    borderLeftWidth: 2,
    borderLeftColor: C.brandMid,
    paddingLeft: 12,
  },
  coverStatNum: {
    fontSize: 22,
    color: C.white,
    fontFamily: "Helvetica-Bold",
    lineHeight: 1,
  },
  coverStatLabel: {
    fontSize: 8.5,
    color: C.textLight,
    marginTop: 2,
    letterSpacing: 1,
  },
  coverFooterStrip: {
    backgroundColor: C.purple2,
    paddingHorizontal: 50,
    paddingVertical: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  coverFooterText: {
    fontSize: 8.5,
    color: C.textLight,
    letterSpacing: 0.5,
  },
  coverFooterYear: {
    fontSize: 8.5,
    color: C.brandLight,
    fontFamily: "Helvetica-Bold",
  },

  // ── Section Header ───────────────────────────────────────────────────────
  sectionHeaderWrap: {
    marginBottom: 20,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: C.brandMid,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  sectionHeaderTitle: {
    fontSize: 20,
    fontFamily: "Helvetica-Bold",
    color: C.brandDark,
  },
  sectionHeaderSub: {
    fontSize: 9,
    color: C.textMid,
    marginTop: 3,
    fontFamily: "Helvetica-Oblique",
  },
  sectionHeaderTag: {
    fontSize: 8,
    backgroundColor: C.brandPale,
    color: C.brandMid,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    fontFamily: "Helvetica-Bold",
  },

  // ── Page Header Bar ─────────────────────────────────────────────────────
  pageHeaderBar: {
    backgroundColor: C.brandDark,
    paddingHorizontal: 40,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: -40,
    marginTop: -40,
    marginBottom: 32,
  },
  pageHeaderBarTitle: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: C.white,
    letterSpacing: 1,
  },
  pageHeaderBarBrand: {
    fontSize: 10,
    color: C.brandLight,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 2,
  },

  // ── Package Cards ───────────────────────────────────────────────────────
  packageGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
    marginBottom: 8,
  },
  packageCard: {
    width: "47.5%",
    borderWidth: 1.5,
    borderColor: C.brandBorder,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: C.white,
  },
  packageCardPopular: {
    borderColor: C.brandMid,
    borderWidth: 2,
  },
  packageCardHeader: {
    backgroundColor: C.brandPale,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  packageCardHeaderPopular: {
    backgroundColor: C.brandMid,
  },
  packageCardName: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    color: C.brandDark,
  },
  packageCardNamePopular: {
    color: C.white,
  },
  packageCardPopularBadge: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: C.white,
    backgroundColor: C.gold,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    letterSpacing: 0.5,
  },
  packageCardBody: {
    padding: 14,
    gap: 10,
  },
  packageCardPriceRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    marginBottom: 2,
  },
  packageCardPrice: {
    fontSize: 26,
    fontFamily: "Helvetica-Bold",
    color: C.brandDark,
    lineHeight: 1,
  },
  packageCardDuration: {
    fontSize: 9,
    color: C.textMid,
    marginBottom: 2,
  },
  packageCardDiscount: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: C.successGreen,
    backgroundColor: C.successBg,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 2,
  },
  packageCardDesc: {
    fontSize: 8.5,
    color: C.textMid,
    lineHeight: 1.5,
  },
  packageCardDivider: {
    height: 1,
    backgroundColor: C.border,
  },
  packageCardServicesLabel: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: C.textMid,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  packageCardServiceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 3,
  },
  packageCardServiceDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.brandMid,
  },
  packageCardServiceText: {
    fontSize: 8,
    color: C.textDark,
    flex: 1,
  },
  packageCardServiceQty: {
    fontSize: 7.5,
    color: C.brandMid,
    fontFamily: "Helvetica-Bold",
  },

  // ── Package Detail Page ─────────────────────────────────────────────────
  pkgDetailHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.brandBorder,
  },
  pkgDetailName: {
    fontSize: 22,
    fontFamily: "Helvetica-Bold",
    color: C.brandDark,
    marginBottom: 6,
  },
  pkgDetailDesc: {
    fontSize: 9.5,
    color: C.textMid,
    lineHeight: 1.55,
    maxWidth: 340,
  },
  pkgDetailPriceBox: {
    backgroundColor: C.brandPale,
    borderWidth: 1,
    borderColor: C.brandBorder,
    borderRadius: 8,
    padding: 14,
    alignItems: "flex-end",
    minWidth: 130,
  },
  pkgDetailPriceLabel: {
    fontSize: 7.5,
    color: C.textMid,
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  pkgDetailPrice: {
    fontSize: 26,
    fontFamily: "Helvetica-Bold",
    color: C.brandMid,
    lineHeight: 1,
  },
  pkgDetailDuration: {
    fontSize: 9,
    color: C.textMid,
  },
  pkgDetailSavings: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: C.successGreen,
    marginTop: 5,
  },

  // ── Service Table ───────────────────────────────────────────────────────
  tableWrap: {
    borderWidth: 1,
    borderColor: C.brandBorder,
    borderRadius: 8,
    overflow: "hidden",
    marginBottom: 6,
  },
  tableHead: {
    flexDirection: "row",
    backgroundColor: C.brandDark,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  tableHeadCell: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: C.brandLight,
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: "row",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  tableRowAlt: {
    backgroundColor: C.rowAlt,
  },
  tableFootRow: {
    flexDirection: "row",
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: C.brandPale,
  },
  tableCellText: {
    fontSize: 8.5,
    color: C.textDark,
  },
  tableCellTextRight: {
    fontSize: 8.5,
    color: C.textDark,
    textAlign: "right",
  },
  tableCellTextCenter: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: C.brandMid,
    textAlign: "center",
  },
  tableCellBold: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: C.textDark,
    textAlign: "right",
  },
  tableCategoryBadge: {
    fontSize: 7,
    color: C.brandMid,
    backgroundColor: C.brandPale,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },

  // ── Category Badge ──────────────────────────────────────────────────────
  catBadge: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    backgroundColor: C.brandPale,
    color: C.brandMid,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    letterSpacing: 0.5,
  },

  // ── Category Header ─────────────────────────────────────────────────────
  catHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 22,
    marginBottom: 12,
  },
  catHeaderLine: {
    flex: 1,
    height: 1,
    backgroundColor: C.brandBorder,
  },
  catHeaderText: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: C.brandMid,
    letterSpacing: 0.8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: C.brandPale,
    borderRadius: 6,
  },

  // ── Service Cards ───────────────────────────────────────────────────────
  serviceGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  serviceCard: {
    width: "47.5%",
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: C.white,
    flexDirection: "row",
  },
  serviceCardStrip: {
    width: 5,
    backgroundColor: C.brandMid,  // overridden inline per category
  },
  serviceCardContent: {
    flex: 1,
    padding: 12,
  },
  serviceCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 6,
  },
  serviceCardName: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: C.brandDark,
    flex: 1,
    paddingRight: 6,
  },
  serviceCardPrice: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: C.brandMid,
  },
  serviceCardPriceSub: {
    fontSize: 7,
    color: C.textLight,
    textAlign: "right",
  },
  serviceCardDesc: {
    fontSize: 8,
    color: C.textMid,
    lineHeight: 1.45,
    marginBottom: 8,
  },
  serviceCardDelWrap: {
    flexDirection: "column",
    gap: 2,
  },
  serviceCardDelRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 4,
  },
  serviceCardDelDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: C.brandLight,
    marginTop: 3.5,
    flexShrink: 0,
  },
  serviceCardDelText: {
    fontSize: 7.5,
    color: C.textMid,
    flex: 1,
    lineHeight: 1.4,
  },

  // ── Back Cover ──────────────────────────────────────────────────────────
  backCoverInner: {
    flex: 1,
    paddingHorizontal: 50,
    paddingTop: 80,
    paddingBottom: 40,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "column",
  },
  backCoverLabel: {
    fontSize: 9,
    color: C.brandLight,
    letterSpacing: 5,
    fontFamily: "Helvetica-Bold",
    marginBottom: 18,
  },
  backCoverTitle: {
    fontSize: 34,
    fontFamily: "Helvetica-Bold",
    color: C.white,
    textAlign: "center",
    lineHeight: 1.2,
    marginBottom: 12,
  },
  backCoverSubtitle: {
    fontSize: 12,
    color: C.brandLight,
    textAlign: "center",
    lineHeight: 1.5,
    marginBottom: 40,
    maxWidth: 340,
    fontFamily: "Helvetica-Oblique",
  },
  backCoverDivider: {
    width: 60,
    height: 3,
    backgroundColor: C.brandMid,
    marginBottom: 36,
  },
  backCoverContactRow: {
    flexDirection: "row",
    gap: 40,
    justifyContent: "center",
    marginBottom: 40,
  },
  backCoverContactItem: {
    alignItems: "center",
    gap: 4,
  },
  backCoverContactLabel: {
    fontSize: 7.5,
    color: C.textLight,
    letterSpacing: 1,
    fontFamily: "Helvetica-Bold",
  },
  backCoverContactValue: {
    fontSize: 9.5,
    color: C.white,
    fontFamily: "Helvetica-Bold",
  },
  backCoverBrand: {
    marginTop: "auto",
    alignItems: "center",
    gap: 4,
  },
  backCoverBrandName: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: C.brandLight,
    letterSpacing: 4,
  },
  backCoverCopyright: {
    fontSize: 7.5,
    color: C.textLight,
    letterSpacing: 0.5,
  },
})

// ─── Sub-components ────────────────────────────────────────────────────────

/** Footer rendered on every content page via absolute position */
function PageFooter({ pageLabel }: { pageLabel: string }) {
  return (
    <View style={S.pageFooter} fixed>
      <Text style={S.pageFooterBrand}>BRAND GROWTH BG</Text>
      <Text style={S.pageFooterText}>{pageLabel}</Text>
      <Text style={S.pageFooterText}>© 2026 Brand Growth BG · All rights reserved</Text>
    </View>
  )
}

/** Top header bar used on inner content pages */
function PageHeaderBar({ title }: { title: string }) {
  return (
    <View style={S.pageHeaderBar}>
      <Text style={S.pageHeaderBarTitle}>{title}</Text>
      <Text style={S.pageHeaderBarBrand}>BRAND GROWTH BG</Text>
    </View>
  )
}

/** Package overview card (compact) */
function PackageOverviewCard({ pkg, accent }: { pkg: PdfPackage; accent: string }) {
  // Guard — skip rendering if the package has no price data
  if (!pkg || typeof pkg.price !== "number" || pkg.price <= 0) return null

  const isPopular = pkg.popular
  const totalServices = (pkg.services ?? []).reduce((s, sv) => s + (sv.qty ?? 1), 0)

  return (
    <View wrap={false} style={[S.packageCard, isPopular ? S.packageCardPopular : {}]}>

      {/* ── Coloured top accent stripe ── */}
      <View style={{ height: 5, backgroundColor: accent }} />

      {/* ── Header ── */}
      <View style={[S.packageCardHeader, isPopular ? S.packageCardHeaderPopular : {}]}>
        <Text style={[S.packageCardName, isPopular ? S.packageCardNamePopular : {}]}>
          {pkg.name}
        </Text>
        {isPopular
          ? <Text style={S.packageCardPopularBadge}>★ POPULAR</Text>
          : pkg.discount > 0
            ? <Text style={[S.packageCardPopularBadge, { backgroundColor: C.successGreen }]}>SAVE {pkg.discount}%</Text>
            : null
        }
      </View>

      {/* ── Body ── */}
      <View style={S.packageCardBody}>
        {/* Price row */}
        <View style={S.packageCardPriceRow}>
          <Text style={[S.packageCardPrice, { color: accent }]}>{fmt(pkg.price)}</Text>
          <View>
            <Text style={S.packageCardDuration}>/{pkg.duration ?? "monthly"}</Text>
            {isPopular && (
              <Text style={[S.packageCardDiscount, { backgroundColor: C.goldBg, color: C.gold }]}>BEST VALUE</Text>
            )}
          </View>
        </View>

        {/* Description */}
        {pkg.description && (
          <Text style={S.packageCardDesc}>{truncate(pkg.description, 140)}</Text>
        )}

        <View style={S.packageCardDivider} />

        {/* Services list */}
        <Text style={S.packageCardServicesLabel}>
          INCLUDES · {totalServices} UNIT{totalServices !== 1 ? "S" : ""}
        </Text>
        {(pkg.services ?? []).slice(0, 7).map((sv) => (
          <View key={sv.id} style={S.packageCardServiceRow}>
            <View style={[S.packageCardServiceDot, { backgroundColor: accent }]} />
            <Text style={S.packageCardServiceText}>{truncate(sv.name, 36)}</Text>
            {sv.qty > 1 && (
              <Text style={[S.packageCardServiceQty, { color: accent }]}>{sv.qty}×</Text>
            )}
          </View>
        ))}
        {(pkg.services ?? []).length > 7 && (
          <Text style={[S.packageCardServiceText, { color: C.textLight, fontSize: 7.5, marginTop: 2 }]}>
            +{pkg.services.length - 7} more services…
          </Text>
        )}
      </View>
    </View>
  )
}

/** Full-detail service table for a single package */
function PackageDetailPage({ pkg }: { pkg: PdfPackage }) {
  const servicesTotal = pkg.services.reduce(
    (sum, s) => sum + s.pricing.amount * s.qty,
    0
  )
  const savings = servicesTotal - pkg.price
  const savingsPct = servicesTotal > 0 ? Math.round((savings / servicesTotal) * 100) : 0

  return (
    <Page size="A4" style={S.page}>
      <PageHeaderBar title="Package Details" />

      {/* Package header */}
      <View style={S.pkgDetailHeader}>
        <View style={{ flex: 1, paddingRight: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <Text style={S.pkgDetailName}>{pkg.name}</Text>
            {pkg.popular && (
              <Text style={[S.packageCardPopularBadge, { backgroundColor: C.gold }]}>MOST POPULAR</Text>
            )}
          </View>
          {pkg.description && (
            <Text style={S.pkgDetailDesc}>{pkg.description}</Text>
          )}
        </View>
        <View style={S.pkgDetailPriceBox}>
          <Text style={S.pkgDetailPriceLabel}>PACKAGE PRICE</Text>
          <Text style={S.pkgDetailPrice}>{fmt(pkg.price)}</Text>
          <Text style={S.pkgDetailDuration}>per {pkg.duration}</Text>
          {savings > 0 && (
            <Text style={S.pkgDetailSavings}>Save {savingsPct}% vs buying individually</Text>
          )}
        </View>
      </View>

      {/* Service Table */}
      <Text style={{ fontSize: 10, fontFamily: "Helvetica-Bold", color: C.textMid, marginBottom: 8, letterSpacing: 0.5 }}>
        INCLUDED SERVICES
      </Text>
      <View style={S.tableWrap}>
        {/* Head */}
        <View style={S.tableHead}>
          <Text style={[S.tableHeadCell, { flex: 3 }]}>SERVICE</Text>
          <Text style={[S.tableHeadCell, { flex: 2 }]}>CATEGORY</Text>
          <Text style={[S.tableHeadCell, { width: 36, textAlign: "center" }]}>QTY</Text>
          <Text style={[S.tableHeadCell, { width: 68, textAlign: "right" }]}>UNIT PRICE</Text>
          <Text style={[S.tableHeadCell, { width: 68, textAlign: "right" }]}>SUBTOTAL</Text>
        </View>

        {/* Rows */}
        {pkg.services.map((sv, i) => (
          <View key={sv.id} style={[S.tableRow, i % 2 !== 0 ? S.tableRowAlt : {}]}>
            <Text style={[S.tableCellText, { flex: 3 }]}>{sv.name}</Text>
            <View style={{ flex: 2 }}>
              <Text style={S.tableCategoryBadge}>{sv.category}</Text>
            </View>
            <Text style={[S.tableCellTextCenter, { width: 36 }]}>{sv.qty}</Text>
            <Text style={[S.tableCellTextRight, { width: 68 }]}>{fmt(sv.pricing.amount)}</Text>
            <Text style={[S.tableCellTextRight, { width: 68, fontFamily: "Helvetica-Bold" }]}>
              {fmt(sv.pricing.amount * sv.qty)}
            </Text>
          </View>
        ))}

        {/* Footer row */}
        <View style={S.tableFootRow}>
          <Text style={[S.tableCellText, { flex: 3 }]}> </Text>
          <Text style={[S.tableCellText, { flex: 2 }]}> </Text>
          <Text style={[S.tableCellText, { width: 36 }]}> </Text>
          <Text style={[S.tableCellBold, { width: 68, color: C.textMid }]}>TOTAL</Text>
          <Text style={[S.tableCellBold, { width: 68, color: C.brandDark }]}>{fmt(servicesTotal)}</Text>
        </View>
      </View>

      {/* Savings callout */}
      {savings > 0 && (
        <View style={{
          marginTop: 10,
          backgroundColor: C.successBg,
          borderWidth: 1,
          borderColor: C.successGreen,
          borderRadius: 6,
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 14,
          paddingVertical: 8,
          gap: 8,
        }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 8.5, fontFamily: "Helvetica-Bold", color: C.successGreen }}>
              BUNDLE SAVINGS — {savingsPct}% DISCOUNT
            </Text>
            <Text style={{ fontSize: 8, color: C.textMid, marginTop: 2 }}>
              Purchase all services individually at{" "}
              <Text style={{ fontFamily: "Helvetica-Bold", textDecoration: "line-through" }}>
                {fmt(servicesTotal)}
              </Text>{" "}
              or save{" "}
              <Text style={{ fontFamily: "Helvetica-Bold", color: C.successGreen }}>
                {fmt(savings)}
              </Text>{" "}
              with this package.
            </Text>
          </View>
          <Text style={{ fontSize: 18, fontFamily: "Helvetica-Bold", color: C.successGreen }}>
            {fmt(pkg.price)}
          </Text>
        </View>
      )}

      <PageFooter pageLabel={`${pkg.name} — Full Details`} />
    </Page>
  )
}

/** Individual service card (2-column grid item) — coloured left accent strip */
function ServiceCard({ service }: { service: PdfService }) {
  const maxDeliverables = 4
  const shown = (service.deliverables ?? []).slice(0, maxDeliverables)
  const extra = (service.deliverables ?? []).length - maxDeliverables
  const accent = catColor(service.category)

  return (
    <View wrap={false} style={S.serviceCard}>
      {/* Left colour strip */}
      <View style={[S.serviceCardStrip, { backgroundColor: accent }]} />

      {/* Card content */}
      <View style={S.serviceCardContent}>
        <View style={S.serviceCardHeader}>
          <Text style={S.serviceCardName}>{service.name}</Text>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={[S.serviceCardPrice, { color: accent }]}>{fmt(service.pricing.amount)}</Text>
            <Text style={S.serviceCardPriceSub}>/{service.pricing.type}</Text>
          </View>
        </View>

        {/* Tiny category pill */}
        <View style={{
          alignSelf: "flex-start",
          backgroundColor: accent + "22",  // 13% opacity hex
          borderRadius: 6,
          paddingHorizontal: 6,
          paddingVertical: 2,
          marginBottom: 5,
        }}>
          <Text style={{ fontSize: 6.5, color: accent, fontFamily: "Helvetica-Bold", letterSpacing: 0.4 }}>
            {service.category.toUpperCase()}
          </Text>
        </View>

        {service.description && (
          <Text style={S.serviceCardDesc}>{truncate(service.description, 110)}</Text>
        )}

        <View style={S.serviceCardDelWrap}>
          {shown.map((d, i) => (
            <View key={i} style={S.serviceCardDelRow}>
              <View style={[S.serviceCardDelDot, { backgroundColor: accent }]} />
              <Text style={S.serviceCardDelText}>{d}</Text>
            </View>
          ))}
          {extra > 0 && (
            <Text style={[S.serviceCardDelText, { color: C.textLight, fontSize: 7 }]}>
              +{extra} more deliverable{extra !== 1 ? "s" : ""}
            </Text>
          )}
        </View>
      </View>
    </View>
  )
}

// ─── Main PDF Document ─────────────────────────────────────────────────────

export interface ServiceCatalogDocumentProps {
  services: PdfService[]
  packages: PdfPackage[]
  generatedOn?: string
}

export function ServiceCatalogDocument({
  services,
  packages,
  generatedOn,
}: ServiceCatalogDocumentProps) {
  const activeServices = services.filter((s) => s.active)
  // Only include packages that are active AND have a valid price
  const activePackages = packages.filter((p) => p.active && typeof p.price === "number" && p.price > 0)
  const grouped = groupBy(activeServices, (s) => s.category)
  const categories = Object.keys(grouped).sort()
  const dateStr = generatedOn ?? new Date().toLocaleDateString("en-MY", {
    year: "numeric", month: "long", day: "numeric",
  })

  return (
    <Document
      title="Brand Growth BG — Brand Solutions Catalog 2026"
      author="Brand Growth BG"
      subject="Brand Solutions Catalog"
      creator="Brand Growth BG Management Platform"
      keywords="digital marketing, social media, content production, service catalog"
    >
      {/* ── PAGE 1: COVER ────────────────────────────────────────────── */}
      <Page size="A4" style={S.coverPage}>
        <View style={S.coverDecoCircleLg} />
        <View style={S.coverDecoCircleSm} />
        <View style={S.coverDecoCircleMd} />

        <View style={S.coverInner}>
          <Text style={S.coverMonogram}>BG</Text>
          <Text style={S.coverAgency}>BRAND GROWTH</Text>
          <View style={S.coverDivider} />
          <Text style={S.coverCatalogLabel}>BRAND SOLUTIONS CATALOG</Text>
          <Text style={S.coverTitle}>
            {"Creative Strategies\nFor Brands That\nWant To Grow"}
          </Text>
          <Text style={S.coverTagline}>"Where Brands Come to Grow"</Text>

          {/* Stats row */}
          <View style={S.coverStatsRow}>
            <View style={S.coverStatBox}>
              <Text style={S.coverStatNum}>{activePackages.length}</Text>
              <Text style={S.coverStatLabel}>PACKAGES</Text>
            </View>
            <View style={S.coverStatBox}>
              <Text style={S.coverStatNum}>{activeServices.length}</Text>
              <Text style={S.coverStatLabel}>SERVICES</Text>
            </View>
            <View style={S.coverStatBox}>
              <Text style={S.coverStatNum}>{categories.length}</Text>
              <Text style={S.coverStatLabel}>CATEGORIES</Text>
            </View>
          </View>
        </View>

        {/* Footer strip */}
        <View style={S.coverFooterStrip}>
          <Text style={S.coverFooterText}>
            {categories.join("  ·  ")}
          </Text>
          <Text style={S.coverFooterYear}>2026</Text>
        </View>
      </Page>

      {/* ── PAGE 2: PACKAGE OVERVIEW ──────────────────────────────────── */}
      {activePackages.length > 0 && (
        <Page size="A4" style={S.page}>
          <PageHeaderBar title="Our Packages" />

          <View style={S.sectionHeaderWrap}>
            <View>
              <Text style={S.sectionHeaderTitle}>Choose Your Package</Text>
              <Text style={S.sectionHeaderSub}>
                Bundled services at one fixed monthly price — save more, grow faster.
              </Text>
            </View>
            <Text style={S.sectionHeaderTag}>{activePackages.length} PACKAGES</Text>
          </View>

          {/* Decorative dots row */}
          <View style={{ flexDirection: "row", gap: 5, marginBottom: 14 }}>
            {[C.brandMid, C.brandLight, C.brandBorder, C.border, C.border, C.border].map((col, i) => (
              <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: col }} />
            ))}
          </View>

          {/* ── Package cards: manual rows of 2 so wrap={false} keeps pairs together ── */}
          {chunk(activePackages, 2).map((row, rowIdx) => (
            <View key={rowIdx} wrap={false} style={{ flexDirection: "row", gap: 14, marginBottom: 14 }}>
              {row.map((pkg, idx) => (
                <PackageOverviewCard key={pkg.id} pkg={pkg} accent={pkgAccent(rowIdx * 2 + idx)} />
              ))}
              {/* Fill empty slot if odd number of packages */}
              {row.length === 1 && <View style={{ width: "47.5%" }} />}
            </View>
          ))}

          {/* Info note */}
          <View style={{
            marginTop: 14,
            backgroundColor: C.brandPale,
            borderRadius: 8,
            paddingHorizontal: 16,
            paddingVertical: 10,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          }}>
            <View style={{ width: 4, height: 28, backgroundColor: C.brandMid, borderRadius: 2 }} />
            <Text style={{ fontSize: 8.5, color: C.textMid, flex: 1, lineHeight: 1.5 }}>
              All packages are billed monthly and can be customized to your business needs.
              Detailed service breakdowns are listed on the following pages.
            </Text>
          </View>

          {/* ── Package comparison mini-table ── */}
          <View style={{ marginTop: 20 }}>
            <Text style={{ fontSize: 9, fontFamily: "Helvetica-Bold", color: C.textMid, letterSpacing: 0.6, marginBottom: 8 }}>
              AT A GLANCE — PACKAGE COMPARISON
            </Text>
            <View style={[S.tableWrap, { marginBottom: 0 }]}>
              <View style={S.tableHead}>
                <Text style={[S.tableHeadCell, { flex: 2 }]}>PACKAGE</Text>
                <Text style={[S.tableHeadCell, { flex: 1, textAlign: "center" }]}>PRICE / MO</Text>
                <Text style={[S.tableHeadCell, { flex: 1, textAlign: "center" }]}>SERVICES</Text>
                <Text style={[S.tableHeadCell, { flex: 1, textAlign: "center" }]}>DISCOUNT</Text>
                <Text style={[S.tableHeadCell, { flex: 2 }]}>IDEAL FOR</Text>
              </View>
              {activePackages.map((pkg, idx) => {
                const ideal = idx === 0
                  ? "Startups & new brands"
                  : idx === 1
                    ? "Growing businesses"
                    : idx === 2
                      ? "Established brands"
                      : "Enterprise & scale-up"
                const accent = pkgAccent(idx)
                return (
                  <View key={pkg.id} style={[S.tableRow, idx % 2 !== 0 ? S.tableRowAlt : {}]}>
                    <View style={{ flex: 2, flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: accent }} />
                      <Text style={[S.tableCellText, { fontFamily: "Helvetica-Bold", color: C.textDark }]}>{pkg.name}</Text>
                      {pkg.popular && <Text style={[S.packageCardPopularBadge, { fontSize: 6 }]}>★</Text>}
                    </View>
                    <Text style={[S.tableCellTextCenter, { flex: 1, color: accent, fontFamily: "Helvetica-Bold" }]}>
                      {fmt(pkg.price)}
                    </Text>
                    <Text style={[S.tableCellTextCenter, { flex: 1 }]}>
                      {(pkg.services ?? []).length}
                    </Text>
                    <Text style={[S.tableCellTextCenter, { flex: 1, color: C.successGreen }]}>
                      {pkg.discount > 0 ? `${pkg.discount}% off` : "—"}
                    </Text>
                    <Text style={[S.tableCellText, { flex: 2, color: C.textMid }]}>{ideal}</Text>
                  </View>
                )
              })}
            </View>
          </View>

          <PageFooter pageLabel="Package Overview" />
        </Page>
      )}

      {/* ── PAGES 3+: PER-PACKAGE DETAIL ─────────────────────────────── */}
      {activePackages.filter(p => p && p.price > 0).map((pkg) => (
        <PackageDetailPage key={pkg.id} pkg={pkg} />
      ))}

      {/* ── PAGES: INDIVIDUAL SERVICES ───────────────────────────────── */}
      <Page size="A4" style={S.page}>
        <PageHeaderBar title="Individual Services" />

        <View style={S.sectionHeaderWrap}>
          <View>
            <Text style={S.sectionHeaderTitle}>{"Pick & Choose Services"}</Text>
            <Text style={S.sectionHeaderSub}>
              Pick individual services to build a custom solution for your business.
            </Text>
          </View>
          <Text style={S.sectionHeaderTag}>{activeServices.length} SERVICES</Text>
        </View>

        {categories.map((cat) => {
          const catServices = grouped[cat] ?? []
          const rows = chunk(catServices, 2)
          return (
            <View key={cat}>
              {rows.map((row, rowIdx) => (
                <View key={rowIdx} wrap={false}>
                  {/* Category header only on the first row so it stays glued to the first card pair */}
                  {rowIdx === 0 && (
                    <View style={S.catHeader}>
                      <View style={S.catHeaderLine} />
                      <Text style={S.catHeaderText}>{cat.toUpperCase()}</Text>
                      <View style={S.catHeaderLine} />
                    </View>
                  )}
                  <View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
                    {row.map((service) => (
                      <ServiceCard key={service.id} service={service} />
                    ))}
                    {/* Fill empty slot if odd number of services */}
                    {row.length === 1 && <View style={{ width: "47.5%" }} />}
                  </View>
                </View>
              ))}
            </View>
          )
        })}

        <PageFooter pageLabel="Individual Services" />
      </Page>

      {/* ── LAST PAGE: BACK COVER ─────────────────────────────────────── */}
      <Page size="A4" style={S.backPage}>
        <View style={S.coverDecoCircleLg} />
        <View style={S.coverDecoCircleSm} />

        <View style={S.backCoverInner}>
          <Text style={S.backCoverLabel}>GET IN TOUCH</Text>
          <Text style={S.backCoverTitle}>{"Let's Work\nTogether"}</Text>
          <Text style={S.backCoverSubtitle}>
            Ready to grow your brand? Let us craft creative strategies
            and compelling content that make your business stand out.
          </Text>
          <View style={S.backCoverDivider} />

          {/* Contact placeholders */}
          <View style={S.backCoverContactRow}>
            <View style={S.backCoverContactItem}>
              <Text style={S.backCoverContactLabel}>EMAIL</Text>
              <Text style={S.backCoverContactValue}>hello@bgagency.com</Text>
            </View>
            <View style={S.backCoverContactItem}>
              <Text style={S.backCoverContactLabel}>WHATSAPP</Text>
              <Text style={S.backCoverContactValue}>+60 12-345 6789</Text>
            </View>
            <View style={S.backCoverContactItem}>
              <Text style={S.backCoverContactLabel}>WEBSITE</Text>
              <Text style={S.backCoverContactValue}>www.bgagency.com</Text>
            </View>
          </View>

          {/* Generated note */}
          <View style={{
            borderWidth: 1,
            borderColor: C.purple2,
            borderRadius: 6,
            paddingHorizontal: 14,
            paddingVertical: 8,
            marginBottom: 24,
          }}>
            <Text style={{ fontSize: 7.5, color: C.textLight, textAlign: "center" }}>
              This catalog was generated on {dateStr}.
              Prices and services are subject to change without notice.
            </Text>
          </View>

          <View style={S.backCoverBrand}>
            <Text style={S.backCoverBrandName}>BRAND GROWTH BG</Text>
            <Text style={S.backCoverCopyright}>© 2026 Brand Growth BG · All Rights Reserved</Text>
          </View>
        </View>
      </Page>
    </Document>
  )
}
