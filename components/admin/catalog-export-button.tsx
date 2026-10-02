"use client"

/**
 * CatalogExportButton
 *
 * Lazy-loads @react-pdf/renderer only on the client (it uses browser globals
 * and cannot run on the server). Wraps PDFDownloadLink so the rest of the
 * app doesn't need to worry about SSR concerns.
 */

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Download, Loader2 } from "lucide-react"

// ── Types forwarded from the PDF document ──────────────────────────────────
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

interface CatalogExportButtonProps {
  services: PdfService[]
  packages: PdfPackage[]
  variant?: "default" | "outline" | "ghost" | "secondary"
  size?: "default" | "sm" | "lg" | "icon"
  className?: string
}

export function CatalogExportButton({
  services,
  packages,
  variant = "outline",
  size = "default",
  className,
}: CatalogExportButtonProps) {
  // We render the button only on the client after the PDF module is loaded
  const [pdfReady, setPdfReady] = useState(false)
  const [PdfComponents, setPdfComponents] = useState<{
    PDFDownloadLink: React.ComponentType<{
      document: React.ReactElement
      fileName: string
      children: (opts: { loading: boolean }) => React.ReactNode
    }>
    ServiceCatalogDocument: React.ComponentType<{
      services: PdfService[]
      packages: PdfPackage[]
      generatedOn?: string
    }>
  } | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      import("@react-pdf/renderer"),
      import("@/components/admin/service-catalog-pdf"),
    ]).then(([renderer, catalog]) => {
      if (!cancelled) {
        setPdfComponents({
          PDFDownloadLink: renderer.PDFDownloadLink as never,
          ServiceCatalogDocument: catalog.ServiceCatalogDocument,
        })
        setPdfReady(true)
      }
    })
    return () => { cancelled = true }
  }, [])

  const today = new Date().toLocaleDateString("en-MY", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })

  const fileName = `Brand-Growth-BG-Catalog-${new Date().getFullYear()}.pdf`

  if (!pdfReady || !PdfComponents) {
    return (
      <Button variant={variant} size={size} className={className} disabled>
        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
        Loading PDF…
      </Button>
    )
  }

  const { PDFDownloadLink, ServiceCatalogDocument } = PdfComponents

  return (
    <PDFDownloadLink
      document={
        <ServiceCatalogDocument
          services={services}
          packages={packages}
          generatedOn={today}
        />
      }
      fileName={fileName}
    >
      {({ loading }) => (
        <Button variant={variant} size={size} className={className} disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Generating PDF…
            </>
          ) : (
            <>
              <Download className="h-4 w-4 mr-2" />
              Export Catalog PDF
            </>
          )}
        </Button>
      )}
    </PDFDownloadLink>
  )
}
