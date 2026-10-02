"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  Plus, Edit2, Trash2, ChevronUp, ChevronDown,
  RefreshCw, ToggleLeft, ToggleRight, Eye, X,
  Download, Upload, FileSpreadsheet,
} from "lucide-react"
import Link from "next/link"
import ExcelJS from "exceljs"
import { BG_LOGO_BASE64 } from "@/lib/bg-logo-base64"
import { serviceRequestFieldsApi, ServiceRequestField, RequestFieldType, serviceCategoriesApi, ServiceCategory, servicesApi } from "@/lib/admin-api"
import { useAutoRefresh } from "@/hooks/use-auto-refresh"

// ─── Constants ───────────────────────────────────────────────────────────────

const FIELD_TYPE_LABELS: Record<RequestFieldType, string> = {
  text: "Text",
  textarea: "Textarea",
  number: "Number",
  select: "Dropdown",
  multiselect: "Multi-select",
}

const FIELD_TYPE_COLORS: Record<RequestFieldType, string> = {
  text: "bg-blue-100 text-blue-700",
  textarea: "bg-purple-100 text-purple-700",
  number: "bg-green-100 text-green-700",
  select: "bg-amber-100 text-amber-700",
  multiselect: "bg-rose-100 text-rose-700",
}

// ─── Empty form ───────────────────────────────────────────────────────────────

interface FieldForm {
  category: string
  service_id: string       // empty = null (common), numeric string = specific service
  field_key: string
  label: string
  field_type: RequestFieldType
  options: string          // newline-separated
  placeholder: string
  sort_order: number
  is_active: boolean
}

const emptyForm = (category: string, serviceId?: number | null): FieldForm => ({
  category,
  service_id: serviceId != null ? String(serviceId) : "",
  field_key: "",
  label: "",
  field_type: "text",
  options: "",
  placeholder: "",
  sort_order: 0,
  is_active: true,
})

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function RequestFieldsPage() {
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [services, setServices] = useState<{id: number; name: string; category: string}[]>([])
  const [fields, setFields] = useState<Record<string, ServiceRequestField[]>>({})
  const [flat, setFlat] = useState<ServiceRequestField[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeCategory, setActiveCategory] = useState("")
  // Service sub-filter: "all" = show everything, "common" = show service_id=null only, number = show that service's fields
  const [activeServiceFilter, setActiveServiceFilter] = useState<"all" | "common" | number>("all")

  // dialog
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingField, setEditingField] = useState<ServiceRequestField | null>(null)
  const [form, setForm] = useState<FieldForm>(emptyForm(""))
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState("")

  // delete
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletingField, setDeletingField] = useState<ServiceRequestField | null>(null)
  const [deleting, setDeleting] = useState(false)

  // seed
  const [seeding, setSeeding] = useState(false)
  const [seedMsg, setSeedMsg] = useState("")

  // export/import
  const [exporting, setExporting] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importMsg, setImportMsg] = useState("")
  const [previewValues, setPreviewValues] = useState<Record<string, string>>({})
  const [previewMulti, setPreviewMulti]   = useState<Record<string, string[]>>({})
  // which service to show in the preview (independent of left-panel filter)
  const [previewServiceId, setPreviewServiceId] = useState<number | null>(null)

  // type (service) inline management
  const [addTypeOpen,      setAddTypeOpen]      = useState(false)
  const [newTypeName,      setNewTypeName]      = useState("")
  const [typeCreating,     setTypeCreating]     = useState(false)
  const [typeError,        setTypeError]        = useState("")
  const [typeDeleteConfirm,setTypeDeleteConfirm]= useState<{id: number; name: string} | null>(null)
  const [typeDeleting,     setTypeDeleting]     = useState(false)
  const [exportingExcel,   setExportingExcel]   = useState(false)

  const generateBgLogoBase64 = (): string => {
    return BG_LOGO_BASE64
  }

  const handleExportFormExcel = async () => {
    try {
      setExportingExcel(true)

      const workbook = new ExcelJS.Workbook()
      workbook.creator = "Brand Growth Operations Platform"
      workbook.created = new Date()

      const selectedService = previewServiceId ? services.find(s => s.id === previewServiceId) : null
      const selectedServiceName = selectedService ? selectedService.name : "All Service Types (Category Standard)"
      const categoryObj = categories.find(c => c.name === activeCategory)
      const categoryColorHex = categoryObj?.colour ? categoryObj.colour.replace("#", "") : "F97316"

      const allActiveCategoryFields = (fields[activeCategory] ?? [])
        .filter(f => f.is_active)
        .sort((a, b) => a.sort_order - b.sort_order)

      const customCategoryFields = previewServiceId != null
        ? allActiveCategoryFields.filter(f => f.service_id == null || f.service_id === previewServiceId)
        : allActiveCategoryFields

      const systemStandardFields: ServiceRequestField[] = [
        {
          id: -101,
          category: activeCategory,
          service_id: null,
          field_key: "service_category",
          label: "Service Category",
          field_type: "select",
          options: categories.map(c => c.name),
          placeholder: "Select service category...",
          sort_order: 1,
          is_active: true,
        },
        {
          id: -102,
          category: activeCategory,
          service_id: null,
          field_key: "title",
          label: "Request Title",
          field_type: "text",
          options: null,
          placeholder: "e.g. 3 Instagram Reels for June",
          sort_order: 2,
          is_active: true,
        },
        {
          id: -103,
          category: activeCategory,
          service_id: null,
          field_key: "priority",
          label: "Priority",
          field_type: "select",
          options: ["Low", "Medium", "High", "Urgent"],
          placeholder: "Select priority...",
          sort_order: 3,
          is_active: true,
        },
        {
          id: -104,
          category: activeCategory,
          service_id: null,
          field_key: "due_date",
          label: "Due Date / Request Date",
          field_type: "text",
          options: null,
          placeholder: "Select due date (YYYY-MM-DD)",
          sort_order: 4,
          is_active: true,
        },
        {
          id: -105,
          category: activeCategory,
          service_id: previewServiceId,
          field_key: "service_type",
          label: "Service Type",
          field_type: "select",
          options: catServices.map(s => s.name),
          placeholder: "Select service type...",
          sort_order: 5,
          is_active: true,
        },
        {
          id: -106,
          category: activeCategory,
          service_id: null,
          field_key: "billing_route",
          label: "Billing Route",
          field_type: "select",
          options: ["Use Active Contract Monthly Route", "Single Service Grouped Monthly Route"],
          placeholder: "Select billing route...",
          sort_order: 6,
          is_active: true,
        },
      ]

      const systemNotesField: ServiceRequestField = {
        id: -107,
        category: activeCategory,
        service_id: null,
        field_key: "script_notes",
        label: "Notepad / Script (optional)",
        field_type: "textarea",
        options: null,
        placeholder: "Add script or notes linked to deliverable request...",
        sort_order: 999,
        is_active: true,
      }

      const activeFieldsForExport = [
        ...systemStandardFields,
        ...customCategoryFields,
        systemNotesField,
      ]

      // ── Sheet 1: Form Specification ─────────────────────────────────────────
      const ws = workbook.addWorksheet("Request Form Specification", {
        views: [{ showGridLines: true }]
      })

      ws.columns = [
        { key: "num", width: 8 },
        { key: "label", width: 30 },
        { key: "type", width: 16 },
        { key: "req", width: 14 },
        { key: "options", width: 55 },
        { key: "userInput", width: 45 },
      ]

      const logoBase64 = generateBgLogoBase64()
      if (logoBase64 && logoBase64.includes("data:image/png;base64,")) {
        try {
          const imageId = workbook.addImage({
            base64: logoBase64,
            extension: "png",
          })
          ws.addImage(imageId, {
            tl: { col: 0, row: 0 },
            ext: { width: 70, height: 70 },
          })
        } catch (err) {
          console.warn("Could not embed logo in ExcelJS:", err)
        }
      }

      ws.getRow(1).height = 25
      ws.getRow(2).height = 25
      ws.getRow(3).height = 20
      ws.getRow(4).height = 22
      ws.getRow(5).height = 22
      ws.getRow(6).height = 12

      ws.mergeCells("C1:F1")
      const titleCell = ws.getCell("C1")
      titleCell.value = "BRAND GROWTH DIGITAL MARKETING"
      titleCell.font = { name: "Calibri", size: 16, bold: true, color: { argb: "FF0F172A" } }
      titleCell.alignment = { vertical: "middle", horizontal: "left" }

      ws.mergeCells("C2:F2")
      const subTitleCell = ws.getCell("C2")
      subTitleCell.value = "OFFICIAL WORK REQUEST FORM SPECIFICATION"
      subTitleCell.font = { name: "Calibri", size: 12, bold: true, color: { argb: `FF${categoryColorHex}` } }
      subTitleCell.alignment = { vertical: "middle", horizontal: "left" }

      ws.getCell("A4").value = "Service Category:"
      ws.getCell("A4").font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF64748B" } }
      ws.getCell("B4").value = activeCategory
      ws.getCell("B4").font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0F172A" } }

      ws.getCell("C4").value = "Service Type:"
      ws.getCell("C4").font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF64748B" } }
      ws.getCell("D4").value = selectedServiceName
      ws.getCell("D4").font = { name: "Calibri", size: 11, bold: true, color: { argb: `FF${categoryColorHex}` } }

      ws.getCell("A5").value = "Total Form Fields:"
      ws.getCell("A5").font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF64748B" } }
      ws.getCell("B5").value = `${activeFieldsForExport.length} Fields Configured`
      ws.getCell("B5").font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } }

      ws.getCell("C5").value = "Generated On:"
      ws.getCell("C5").font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF64748B" } }
      ws.getCell("D5").value = new Date().toLocaleString()
      ws.getCell("D5").font = { name: "Calibri", size: 10, color: { argb: "FF334155" } }

      ws.getCell("F5").value = "ACTIVE SPECIFICATION"
      ws.getCell("F5").font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF166534" } }
      ws.getCell("F5").alignment = { vertical: "middle", horizontal: "right" }

      ws.getRow(7).height = 28
      const headerRowCells = ["A7", "B7", "C7", "D7", "E7", "F7"]
      const headerTitles = [
        "#",
        "Field Label",
        "Field Type",
        "Required",
        "Selectable Options / Choices",
        "User Information / Input Response",
      ]

      const headerFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1E293B" },
      }

      headerRowCells.forEach((cellRef, idx) => {
        const cell = ws.getCell(cellRef)
        cell.value = headerTitles[idx]
        cell.fill = idx === 5 ? { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } } : headerFill
        cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFF" } }
        cell.alignment = { vertical: "middle", horizontal: idx === 0 || idx === 2 || idx === 3 ? "center" : "left" }
        cell.border = {
          top: { style: "medium", color: { argb: "FF0F172A" } },
          bottom: { style: "medium", color: { argb: "FF0F172A" } },
          left: { style: "thin", color: { argb: "FF475569" } },
          right: { style: "thin", color: { argb: "FF475569" } },
        }
      })

      let currentRow = 8
      activeFieldsForExport.forEach((f, idx) => {
        const optsText = (f.options ?? []).join(", ")
        const textLen = optsText.length
        const isLongText = textLen > 50
        const rowH = isLongText ? Math.max(28, Math.min(120, Math.ceil(textLen / 45) * 20)) : 28
        ws.getRow(currentRow).height = rowH

        const isEven = idx % 2 === 0
        const rowFill: ExcelJS.Fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: isEven ? "FFFFFFFF" : "FFF8FAFC" },
        }

        const thinBorder: Partial<ExcelJS.Borders> = {
          top: { style: "thin", color: { argb: "FFE2E8F0" } },
          bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
          left: { style: "thin", color: { argb: "FFE2E8F0" } },
          right: { style: "thin", color: { argb: "FFE2E8F0" } },
        }

        const cA = ws.getCell(`A${currentRow}`)
        cA.value = idx + 1
        cA.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF64748B" } }
        cA.alignment = { vertical: "top", horizontal: "center" }
        cA.fill = rowFill
        cA.border = thinBorder

        const cB = ws.getCell(`B${currentRow}`)
        cB.value = f.label
        cB.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: "FF0F172A" } }
        cB.alignment = { vertical: "top", horizontal: "left" }
        cB.fill = rowFill
        cB.border = thinBorder

        const cC = ws.getCell(`C${currentRow}`)
        cC.value = FIELD_TYPE_LABELS[f.field_type] ?? f.field_type
        cC.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF4338CA" } }
        cC.alignment = { vertical: "top", horizontal: "center" }
        cC.fill = rowFill
        cC.border = thinBorder

        const cD = ws.getCell(`D${currentRow}`)
        const isOptional = f.label.toLowerCase().includes("optional")
        cD.value = isOptional ? "Optional" : "Yes *"
        cD.font = { name: "Calibri", size: 10, bold: true, color: { argb: isOptional ? "FF64748B" : "FFDC2626" } }
        cD.alignment = { vertical: "top", horizontal: "center" }
        cD.fill = rowFill
        cD.border = thinBorder

        const cE = ws.getCell(`E${currentRow}`)
        cE.value = optsText || (f.placeholder ? `[ Guidance: ${f.placeholder} ]` : "—")
        cE.font = { name: "Calibri", size: 10, color: { argb: optsText ? "FF1E293B" : (f.placeholder ? "FF64748B" : "FF94A3B8") }, italic: !optsText && !!f.placeholder }
        cE.alignment = { vertical: "top", horizontal: "left", wrapText: true }
        cE.fill = rowFill
        cE.border = thinBorder

        // Col F: User Information / Input Response (Fillable Area)
        const cF = ws.getCell(`F${currentRow}`)
        cF.value = ""
        cF.font = { name: "Calibri", size: 10, color: { argb: "FF0F172A" } }
        cF.alignment = { vertical: "top", horizontal: "left", wrapText: true }
        cF.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F9FF" } } // Soft Sky Blue
        cF.border = {
          top: { style: "thin", color: { argb: "FF93C5FD" } },
          bottom: { style: "thin", color: { argb: "FF93C5FD" } },
          left: { style: "thin", color: { argb: "FF93C5FD" } },
          right: { style: "thin", color: { argb: "FF93C5FD" } },
        }

        currentRow++
      })

      ws.getRow(currentRow + 1).height = 20
      ws.mergeCells(`A${currentRow + 1}:F${currentRow + 1}`)
      const footerCell = ws.getCell(`A${currentRow + 1}`)
      footerCell.value = `© ${new Date().getFullYear()} Brand Growth BG · Work Request System Specification · Confidential`
      footerCell.font = { name: "Calibri", size: 9, italic: true, color: { argb: "FF94A3B8" } }
      footerCell.alignment = { vertical: "middle", horizontal: "center" }

      // ── Sheet 2: Fillable Request Form Template ──────────────────────────────
      const wsForm = workbook.addWorksheet("Client Fillable Form", {
        views: [{ showGridLines: true }]
      })

      wsForm.columns = [
        { key: "field", width: 34 },
        { key: "input", width: 55 },
        { key: "notes", width: 30 },
      ]

      if (logoBase64 && logoBase64.includes("data:image/png;base64,")) {
        try {
          const imageId2 = workbook.addImage({
            base64: logoBase64,
            extension: "png",
          })
          wsForm.addImage(imageId2, {
            tl: { col: 0, row: 0 },
            ext: { width: 220, height: 55 },
          })
        } catch (err) {}
      }

      wsForm.getRow(1).height = 24
      wsForm.getRow(2).height = 24

      wsForm.mergeCells("B1:C1")
      const formTitle = wsForm.getCell("B1")
      formTitle.value = "BRAND GROWTH — WORK REQUEST FORM"
      formTitle.font = { name: "Calibri", size: 16, bold: true, color: { argb: "FF0F172A" } }

      wsForm.mergeCells("B2:C2")
      const formSub = wsForm.getCell("B2")
      formSub.value = `Category: ${activeCategory} | Service Type: ${selectedServiceName}`
      formSub.font = { name: "Calibri", size: 11, bold: true, color: { argb: `FF${categoryColorHex}` } }

      wsForm.getRow(4).height = 26
      wsForm.mergeCells("A4:C4")
      const inst = wsForm.getCell("A4")
      inst.value = "Instructions: Please fill in the requested information below and return this form to your Brand Growth account manager."
      inst.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF334155" } }
      inst.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } }

      let formRow = 6

      activeFieldsForExport.forEach(f => {
        wsForm.getRow(formRow).height = f.field_type === "textarea" ? 54 : 32

        const isOptional = f.label.toLowerCase().includes("optional")
        const fL = wsForm.getCell(`A${formRow}`)
        fL.value = isOptional ? f.label : `${f.label} *`
        fL.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: "FF1E293B" } }
        fL.alignment = { vertical: "top", horizontal: "left" }

        const fI = wsForm.getCell(`B${formRow}`)
        fI.value = f.placeholder ? `[ ${f.placeholder} ]` : ""
        fI.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF94A3B8" } }
        fI.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F9FF" } }
        fI.alignment = { vertical: "top", horizontal: "left", wrapText: true }
        fI.border = {
          top: { style: "thin", color: { argb: "FF93C5FD" } },
          bottom: { style: "thin", color: { argb: "FF93C5FD" } },
          left: { style: "thin", color: { argb: "FF93C5FD" } },
          right: { style: "thin", color: { argb: "FF93C5FD" } },
        }

        const fN = wsForm.getCell(`C${formRow}`)
        let hint = `Type: ${FIELD_TYPE_LABELS[f.field_type] ?? f.field_type}`
        if (f.options && f.options.length > 0) {
          hint += `\nOptions: ${f.options.join(", ")}`
        }
        fN.value = hint
        fN.font = { name: "Calibri", size: 9, color: { argb: "FF64748B" } }
        fN.alignment = { vertical: "top", horizontal: "left", wrapText: true }

        formRow++
      })

      const buffer = await workbook.xlsx.writeBuffer()
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      })
      const cleanCat = activeCategory.replace(/[^a-zA-Z0-9_-]/g, "_")
      const cleanSvc = (selectedServiceName || "All").replace(/[^a-zA-Z0-9_-]/g, "_")
      const fileName = `Work_Request_Form_${cleanCat}_${cleanSvc}.xlsx`

      const url = window.URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = fileName
      document.body.appendChild(anchor)
      anchor.click()
      document.body.removeChild(anchor)
      window.URL.revokeObjectURL(url)

    } catch (err) {
      console.error("Export Excel error:", err)
      alert("Failed to export Excel form specification: " + ((err as Error).message || "Unknown error"))
    } finally {
      setExportingExcel(false)
    }
  }

  const escapeCsv = (value: unknown) => {
    const str = value == null ? "" : String(value)
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`
    return str
  }

  const downloadCsv = (csvText: string, fileName: string) => {
    const blob = new Blob([csvText], { type: "text/csv;charset=utf-8" })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  }

  // reset preview when category changes
  useEffect(() => {
    setPreviewValues({})
    setPreviewMulti({})
    setActiveServiceFilter("all")
    setPreviewServiceId(null)
  }, [activeCategory])

  // ─── Load ────────────────────────────────────────────────────────────────

  const loadFields = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [catsRes, fieldsRes, svcRes] = await Promise.allSettled([
        serviceCategoriesApi.getList(),
        serviceRequestFieldsApi.getAll(),
        servicesApi.getAll({ status: 'active' }),
      ])

      if (fieldsRes.status !== "fulfilled") {
        throw new Error("Failed to load request fields")
      }

      const groupedFields = fieldsRes.value.data ?? {}
      const flatFields = fieldsRes.value.flat ?? []
      setFields(groupedFields)
      setFlat(flatFields)

      const apiCategories: ServiceCategory[] = catsRes.status === "fulfilled"
        ? (catsRes.value.data ?? [])
        : []

      const fallbackCategories: ServiceCategory[] = Object.keys(groupedFields).map((name, idx) => ({
        id: -(idx + 1),
        name,
        slug: name.toLowerCase().replace(/\s+/g, "-"),
        description: null,
        colour: "#64748b",
        icon: "folder",
        is_active: true,
        sort_order: idx,
        delivery_days: null,
      }))

      const resolvedCategories = apiCategories.length > 0 ? apiCategories : fallbackCategories
      setCategories(resolvedCategories)

      setActiveCategory(prev => {
        if (prev && resolvedCategories.some(c => c.name === prev)) return prev
        return resolvedCategories[0]?.name ?? ""
      })

      setServices(svcRes.status === "fulfilled" ? ((svcRes.value as any)?.data ?? []) : [])
    } catch (e: unknown) {
      setError((e as { message?: string })?.message ?? "Failed to load data — check that the backend server is running.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadFields() }, [loadFields])
  useAutoRefresh(loadFields, 60_000)

  const categoryFields = fields[activeCategory] ?? []
  // Services that belong to the active category
  const catServices = services.filter(s => s.category === activeCategory)
  // Filtered fields based on the service sub-filter
  const filteredCategoryFields = activeServiceFilter === "all"
    ? categoryFields
    : activeServiceFilter === "common"
      ? categoryFields.filter(f => f.service_id == null)
      : categoryFields.filter(f => f.service_id == null || f.service_id === activeServiceFilter)

  // ─── Reorder ─────────────────────────────────────────────────────────────

  const move = async (field: ServiceRequestField, dir: "up" | "down") => {
    const list = [...categoryFields].sort((a, b) => a.sort_order - b.sort_order)
    const idx = list.findIndex(f => f.id === field.id)
    const swapIdx = dir === "up" ? idx - 1 : idx + 1
    if (swapIdx < 0 || swapIdx >= list.length) return
    const swapField = list[swapIdx]
    const items = [
      { id: field.id, sort_order: swapField.sort_order },
      { id: swapField.id, sort_order: field.sort_order },
    ]
    await serviceRequestFieldsApi.reorder(items)
    loadFields()
  }

  // ─── Toggle active ────────────────────────────────────────────────────────

  const toggleActive = async (field: ServiceRequestField) => {
    await serviceRequestFieldsApi.update(field.id, { is_active: !field.is_active })
    loadFields()
  }

  // ─── Open dialogs ─────────────────────────────────────────────────────────

  const openAdd = () => {
    setEditingField(null)
    const preselectedService = typeof activeServiceFilter === "number" ? activeServiceFilter : null
    setForm(emptyForm(activeCategory, preselectedService))
    setFormError("")
    setDialogOpen(true)
  }

  const openEdit = (f: ServiceRequestField) => {
    setEditingField(f)
    setForm({
      category: f.category,
      service_id: f.service_id != null ? String(f.service_id) : "",
      field_key: f.field_key,
      label: f.label,
      field_type: f.field_type,
      options: (f.options ?? []).join("\n"),
      placeholder: f.placeholder ?? "",
      sort_order: f.sort_order,
      is_active: f.is_active,
    })
    setFormError("")
    setDialogOpen(true)
  }

  const openDelete = (f: ServiceRequestField) => {
    setDeletingField(f)
    setDeleteOpen(true)
  }

  // ─── Save ─────────────────────────────────────────────────────────────────

  const handleSave = async () => {
    setFormError("")
    if (!form.field_key.trim()) { setFormError("Field key is required"); return }
    if (!form.label.trim()) { setFormError("Label is required"); return }
    if (!/^[a-z0-9_]+$/.test(form.field_key.trim())) {
      setFormError("Field key must be lowercase letters, numbers, and underscores only")
      return
    }
    setSaving(true)
    try {
      const optionsArr = form.options.trim()
        ? form.options.split("\n").map(o => o.trim()).filter(Boolean)
        : null
      const payload = {
        category: form.category,
        service_id: form.service_id.trim() ? Number(form.service_id) : null,
        field_key: form.field_key.trim(),
        label: form.label.trim(),
        field_type: form.field_type,
        options: optionsArr,
        placeholder: form.placeholder.trim() || null,
        sort_order: form.sort_order,
        is_active: form.is_active,
      }
      if (editingField) {
        await serviceRequestFieldsApi.update(editingField.id, payload)
      } else {
        await serviceRequestFieldsApi.create(payload)
      }
      setDialogOpen(false)
      loadFields()
    } catch (e: unknown) {
      const msg = (e as { message?: string })?.message ?? "Failed to save field"
      setFormError(msg)
    } finally {
      setSaving(false)
    }
  }

  // ─── Delete ───────────────────────────────────────────────────────────────

  const handleDelete = async () => {
    if (!deletingField) return
    setDeleting(true)
    try {
      await serviceRequestFieldsApi.delete(deletingField.id)
      setDeleteOpen(false)
      setDeletingField(null)
      loadFields()
    } finally {
      setDeleting(false)
    }
  }

  // ─── Create / Delete Type (service) ─────────────────────────────────────

  const handleCreateType = async () => {
    if (!newTypeName.trim()) return
    setTypeCreating(true)
    setTypeError("")
    try {
      await servicesApi.create({
        name: newTypeName.trim(),
        category: activeCategory,
        pricing_type: 'project',
        pricing_amount: 0,
      })
      setAddTypeOpen(false)
      setNewTypeName("")
      setTypeError("")
      loadFields()
    } catch (e: unknown) {
      // Extract the readable part of the error (strip "[POST /admin/services] " prefix)
      const raw = (e as { message?: string })?.message ?? "Failed to create service type"
      const msg = raw.replace(/^\[\w+\s[^\]]+\]\s*/, "")
      setTypeError(msg)
    } finally {
      setTypeCreating(false)
    }
  }

  const handleDeleteType = async () => {
    if (!typeDeleteConfirm) return
    setTypeDeleting(true)
    try {
      await servicesApi.delete(typeDeleteConfirm.id)
      setTypeDeleteConfirm(null)
      if (activeServiceFilter === typeDeleteConfirm.id) setActiveServiceFilter("all")
      if (previewServiceId === typeDeleteConfirm.id) setPreviewServiceId(null)
      loadFields()
    } finally {
      setTypeDeleting(false)
    }
  }

  // ─── Seed defaults ────────────────────────────────────────────────────────

  const handleSeedDefaults = async () => {
    setSeeding(true)
    setSeedMsg("")
    try {
      const res = await serviceRequestFieldsApi.seedDefaults()
      setSeedMsg(`Inserted ${res.inserted ?? 0} default field(s). Skipped ${res.skipped ?? 0}.`)
      loadFields()
    } catch {
      setSeedMsg("Seed failed")
    } finally {
      setSeeding(false)
    }
  }

  // ─── Export CSV ────────────────────────────────────────────────────────

  const handleExport = async () => {
    setExporting(true)
    try {
      const serviceNameById = new Map(services.map(s => [s.id, s.name]))
      const rows = [...flat].sort((a, b) => {
        if (a.category !== b.category) return a.category.localeCompare(b.category)
        if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order
        return a.id - b.id
      })

      const header = [
        "ID",
        "Category",
        "Scope",
        "Service ID",
        "Service Name",
        "Field Key",
        "Label",
        "Field Type",
        "Placeholder",
        "Options",
        "Sort Order",
        "Is Active",
      ]

      const lines = [header.map(escapeCsv).join(",")]

      rows.forEach((f) => {
        const isStandard = f.service_id == null
        const options = (f.options ?? []).join(" | ")
        const row = [
          f.id,
          f.category,
          isStandard ? "Category Standard" : "Service Specific",
          f.service_id ?? "",
          f.service_id != null ? (f.service_name ?? serviceNameById.get(f.service_id) ?? "") : "",
          f.field_key,
          f.label,
          f.field_type,
          f.placeholder ?? "",
          options,
          f.sort_order,
          f.is_active ? "Yes" : "No",
        ]
        lines.push(row.map(escapeCsv).join(","))
      })

      const csvText = lines.join("\n")
      downloadCsv(csvText, `request-fields-export-${new Date().toISOString().split("T")[0]}.csv`)
    } catch (e) {
      console.error("Export failed:", e)
      alert("Failed to export fields: " + ((e as Error).message || "Unknown error"))
    } finally {
      setExporting(false)
    }
  }

  // ─── Import CSV ────────────────────────────────────────────────────────

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    
    setImporting(true)
    setImportMsg("")
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null
      if (!token) {
        setImportMsg("Authentication token not found. Please log in again.")
        return
      }

      const formData = new FormData()
      formData.append("file", file)

      const response = await fetch("/api/admin/service-request-fields/import", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      })

      const data = await response.json()

      if (!response.ok) {
        if (response.status === 401) {
          setImportMsg("Not authorized. Please log in again.")
        } else {
          setImportMsg(data.message || "Import failed")
        }
        return
      }

      setImportMsg(`✓ Successfully imported ${data.imported ?? 0} field(s)`)
      loadFields()
      setTimeout(() => setImportMsg(""), 3000)
    } catch (e) {
      const msg = (e as Error).message || "Import failed"
      setImportMsg(msg)
      console.error("Import error:", e)
    } finally {
      setImporting(false)
      // reset file input
      if (event.target) event.target.value = ""
    }
  }

  // ─── UI ───────────────────────────────────────────────────────────────────

  const sorted = [...filteredCategoryFields].sort((a, b) => a.sort_order - b.sort_order)

  // ─── Full-page states ─────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-80 bg-muted rounded animate-pulse" />
        <div className="flex gap-2">
          {[1,2,3,4,5,6].map(i => <div key={i} className="h-8 w-28 bg-muted rounded-full animate-pulse" />)}
        </div>
        <div className="h-64 bg-muted rounded-xl animate-pulse" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
        <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
          <RefreshCw className="w-6 h-6 text-destructive" />
        </div>
        <div>
          <p className="font-medium text-destructive">Failed to load request fields</p>
          <p className="text-sm text-muted-foreground mt-1 max-w-md">{error}</p>
        </div>
        <Button variant="outline" onClick={loadFields}>
          <RefreshCw className="w-4 h-4 mr-2" /> Retry
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-border/40">
        <div>
          <h2 className="text-sm md:text-base font-bold text-foreground leading-tight">Service Request Fields</h2>
          <p className="text-[11px] text-muted-foreground">
            Configure dynamic delivery detail fields shown on the client New Work Request form
          </p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {seedMsg && (
            <span className="text-[10px] text-muted-foreground">{seedMsg}</span>
          )}
          {importMsg && (
            <span className={`text-[10px] ${importMsg.startsWith("✓") ? "text-emerald-600" : "text-rose-600"}`}>
              {importMsg}
            </span>
          )}
          <input
            type="file"
            accept=".csv"
            onChange={handleFileUpload}
            className="hidden"
            id="import-file"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => document.getElementById("import-file")?.click()}
            disabled={importing}
            className="h-7 px-2.5 text-xs gap-1"
          >
            <Upload className={`w-3 h-3 ${importing ? "animate-spin" : ""}`} />
            Import CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportFormExcel}
            disabled={exportingExcel}
            className="h-7 px-2.5 text-xs border-emerald-600/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 gap-1 font-medium"
          >
            {exportingExcel ? <RefreshCw className="w-3 h-3 animate-spin text-emerald-600" /> : <FileSpreadsheet className="w-3 h-3 text-emerald-600" />}
            Form Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={exporting}
            className="h-7 px-2.5 text-xs gap-1"
          >
            <Download className={`w-3 h-3 ${exporting ? "animate-spin" : ""}`} />
            CSV
          </Button>
          <Button variant="outline" size="sm" onClick={handleSeedDefaults} disabled={seeding} className="h-7 px-2.5 text-xs gap-1">
            <RefreshCw className={`w-3 h-3 ${seeding ? "animate-spin" : ""}`} />
            Defaults
          </Button>
          <Button size="sm" onClick={openAdd} className="h-7 px-2.5 text-xs gap-1">
            <Plus className="w-3 h-3" />
            Add Field
          </Button>
        </div>
      </div>

      {/* ── Split: manager left | preview right ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5 items-start">

      {/* LEFT – Field manager */}
      <div className="space-y-3">

          {/* Category Tabs */}
          <div className="flex flex-wrap gap-2">
            {categories.map(cat => {
              const count = (fields[cat.name] ?? []).length
              const active = activeCategory === cat.name
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.name)}
                  className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-all border
                    ${active
                      ? "border-transparent text-white"
                      : "bg-background text-muted-foreground border-border hover:border-foreground/40 hover:text-foreground"
                    }`}
                  style={active ? { background: cat.colour, borderColor: cat.colour } : {}}
                >
                  {cat.name}
                  <span className={`ml-1.5 text-xs rounded-full px-1.5 py-0.5
                    ${active ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"}`}>
                    {count}
                  </span>
                </button>
              )
            })}
            {categories.length === 0 && !loading && (
              <p className="text-sm text-muted-foreground">
                No categories yet.{" "}
                <Link href="/admin/services/categories" className="underline">Create one</Link>
              </p>
            )}
          </div>

          {/* Service Sub-filter Tabs + Type management */}
          <div className="flex flex-wrap gap-1.5 items-center">
            <button
              onClick={() => setActiveServiceFilter("all")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-all ${
                activeServiceFilter === "all"
                  ? "bg-foreground text-background border-foreground"
                  : "bg-background text-muted-foreground border-border hover:border-foreground/40"
              }`}
            >
              All
            </button>
            {catServices.length > 0 && (
              <button
                onClick={() => setActiveServiceFilter("common")}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-all ${
                  activeServiceFilter === "common"
                    ? "bg-slate-600 text-white border-slate-600"
                    : "bg-background text-muted-foreground border-border hover:border-foreground/40"
                }`}
              >
                Category Standard (all service types)
              </button>
            )}
            {catServices.map(svc => (
              <div key={svc.id} className="relative group flex items-center">
                <button
                  onClick={() => setActiveServiceFilter(svc.id)}
                  className={`pl-2.5 pr-7 py-1 rounded-md text-xs font-medium border transition-all ${
                    activeServiceFilter === svc.id
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-background text-muted-foreground border-border hover:border-foreground/40"
                  }`}
                >
                  {svc.name}
                </button>
                <button
                  title={`Delete type "${svc.name}"`}
                  onClick={e => { e.stopPropagation(); setTypeDeleteConfirm({ id: svc.id, name: svc.name }) }}
                  className="absolute right-1 opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
            {/* Add Type button */}
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs gap-1 border-dashed"
              onClick={() => { setNewTypeName(""); setAddTypeOpen(true) }}
            >
              <Plus className="w-3 h-3" /> Add Service Type
            </Button>
          </div>

          {/* Inline Add Type form */}
          {addTypeOpen && (
            <div className="flex flex-col gap-2 p-2.5 rounded-lg border border-indigo-200 bg-indigo-50/50">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-indigo-700 shrink-0">New type name:</span>
                <input
                  autoFocus
                  value={newTypeName}
                  onChange={e => { setNewTypeName(e.target.value); setTypeError("") }}
                  onKeyDown={e => { if (e.key === 'Enter') handleCreateType(); if (e.key === 'Escape') { setAddTypeOpen(false); setTypeError("") } }}
                  placeholder={`e.g. Logo Design`}
                  className="flex-1 border border-indigo-200 rounded-md px-2.5 py-1 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
                <Button size="sm" className="h-7 text-xs" onClick={handleCreateType} disabled={typeCreating || !newTypeName.trim()}>
                  {typeCreating ? "Creating…" : "Create"}
                </Button>
                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { setAddTypeOpen(false); setTypeError("") }}>Cancel</Button>
              </div>
              {typeError && (
                <p className="text-xs text-red-600 font-medium px-1">{typeError}</p>
              )}
            </div>
          )}

          {/* Fields Table */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                {activeCategory}
                {activeServiceFilter !== "all" && (
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    — {activeServiceFilter === "common" ? "Category standard fields" : catServices.find(s => s.id === activeServiceFilter)?.name}
                  </span>
                )}
              </CardTitle>
              <CardDescription>
                {sorted.length} field{sorted.length !== 1 ? "s" : ""} {activeServiceFilter === "all" ? "configured" : "shown"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-sm text-muted-foreground py-8 text-center">Loading…</div>
              ) : sorted.length === 0 ? (
                <div className="py-12 text-center">
                  <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
                    <Plus className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <p className="text-sm font-medium text-foreground mb-1">No fields yet for {activeCategory}</p>
                  <p className="text-xs text-muted-foreground mb-4">
                    Add custom fields or restore the built-in defaults for all categories.
                  </p>
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    <Button variant="outline" size="sm" onClick={handleSeedDefaults} disabled={seeding}>
                      <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${seeding ? "animate-spin" : ""}`} />
                      Restore All Defaults
                    </Button>
                    <Button size="sm" onClick={openAdd}>
                      <Plus className="w-3.5 h-3.5 mr-1.5" /> Add First Field
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="divide-y">
                  {sorted.map((f, idx) => (
                    <div key={f.id}
                      className={`flex items-center gap-2 py-1.5 px-2 rounded hover:bg-muted/30 transition-colors ${f.is_active ? "" : "opacity-50"}`}>

                      {/* Sort order controls */}
                      <div className="flex flex-col shrink-0">
                        <button
                          onClick={() => move(f, "up")}
                          disabled={idx === 0}
                          className="p-0.5 rounded hover:bg-muted disabled:opacity-20 disabled:cursor-not-allowed leading-none"
                        >
                          <ChevronUp className="w-3 h-3 text-muted-foreground" />
                        </button>
                        <button
                          onClick={() => move(f, "down")}
                          disabled={idx === sorted.length - 1}
                          className="p-0.5 rounded hover:bg-muted disabled:opacity-20 disabled:cursor-not-allowed leading-none"
                        >
                          <ChevronDown className="w-3 h-3 text-muted-foreground" />
                        </button>
                      </div>

                      {/* Sort badge */}
                      <span className="text-[11px] w-4 text-muted-foreground text-center shrink-0 font-mono">
                        {f.sort_order}
                      </span>

                      {/* Field info */}
                      <div className="flex-1 min-w-0 leading-tight">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-xs text-foreground">{f.label}</span>
                          <code className="text-[10px] bg-muted rounded px-1 py-0.2 text-muted-foreground font-mono">
                            {f.field_key}
                          </code>
                          <Badge
                            variant="secondary"
                            className={`text-[10px] h-4.5 px-1 font-normal ${FIELD_TYPE_COLORS[f.field_type]}`}
                          >
                            {FIELD_TYPE_LABELS[f.field_type]}
                          </Badge>
                          {f.service_id != null ? (
                            <Badge variant="outline" className="text-[10px] h-4.5 px-1 border-indigo-300 text-indigo-700 bg-indigo-50 dark:bg-indigo-950/20">
                              {f.service_name ?? `Service #${f.service_id}`}
                            </Badge>
                          ) : (
                            catServices.length > 0 && (
                              <Badge variant="outline" className="text-[10px] h-4.5 px-1 border-border text-muted-foreground bg-muted/40">
                                All services
                              </Badge>
                            )
                          )}
                        </div>
                        {f.options && f.options.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {f.options.map(o => (
                              <span key={o} className="text-[9.5px] bg-muted/60 rounded px-1 py-0.2 text-muted-foreground">
                                {o}
                              </span>
                            ))}
                          </div>
                        )}
                        {f.placeholder && (
                          <p className="text-[10.5px] text-muted-foreground mt-0.5 truncate">
                            {f.placeholder}
                          </p>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          title={f.is_active ? "Deactivate" : "Activate"}
                          onClick={() => toggleActive(f)}
                          className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                        >
                          {f.is_active
                            ? <ToggleRight className="w-4 h-4 text-emerald-500" />
                            : <ToggleLeft className="w-4 h-4" />}
                        </button>
                        <button
                          title="Edit"
                          onClick={() => openEdit(f)}
                          className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          title="Delete"
                          onClick={() => openDelete(f)}
                          className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

      </div>{/* end LEFT */}

      {/* RIGHT – Sticky Form Preview */}
      <div className="sticky top-24">
      {(() => {
        const cat = categories.find(c => c.name === activeCategory)
        // Filter preview fields: if category has services, only show common + selected service's fields
        const previewFields = catServices.length > 0
          ? sorted.filter(f => f.is_active && (f.service_id == null || f.service_id === previewServiceId))
          : sorted.filter(f => f.is_active)
        const activeFields = previewFields
        return (
          <Card className="overflow-hidden">
            {/* Header */}
            <div
              className="px-6 py-4 border-b flex items-center justify-between"
              style={{ background: cat ? `${cat.colour}18` : undefined }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{ background: cat?.colour ?? "#6366f1" }}
                >
                  <Eye className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Work Request Form Preview</p>
                  <p className="text-xs text-muted-foreground">Interact with the fields below exactly as a client would</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {cat && (
                  <span
                    className="text-xs font-semibold px-3 py-1.5 rounded-full text-white tracking-wide"
                    style={{ background: cat.colour }}
                  >
                    {cat.name}
                  </span>
                )}
                <Button
                  size="sm"
                  onClick={handleExportFormExcel}
                  disabled={exportingExcel}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-sm text-xs h-8"
                >
                  {exportingExcel ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
                  Export Form Excel
                </Button>
                <button
                  onClick={() => { setPreviewValues({}); setPreviewMulti({}); setPreviewServiceId(null) }}
                  className="text-xs text-muted-foreground hover:text-foreground underline"
                >
                  Reset
                </button>
              </div>
            </div>

            <CardContent className="p-6">
              {activeFields.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm text-muted-foreground">
                    {sorted.length === 0
                      ? "Add fields above to see the form preview here."
                      : "All fields are inactive — toggle some on above to preview the form."}
                  </p>
                </div>
              ) : (
                <>
                  {/* Single-column field list in right panel */}
                  <div className="space-y-4">

                    {/* Service Type selector — shown as first field when category has services */}
                    {catServices.length > 0 && (
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label className="block text-sm font-medium">
                            Service Type <span className="text-red-500">*</span>
                          </label>
                          <button
                            type="button"
                            onClick={handleExportFormExcel}
                            disabled={exportingExcel}
                            className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                            Export Form Excel
                          </button>
                        </div>
                        <select
                          value={previewServiceId ?? ""}
                          onChange={e => { setPreviewServiceId(e.target.value ? Number(e.target.value) : null); setPreviewValues({}); setPreviewMulti({}) }}
                          className={`w-full border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring ${
                            previewServiceId == null ? "border-amber-400 text-muted-foreground" : ""
                          }`}
                        >
                          <option value="">— Select service type —</option>
                          {catServices.map(s => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                        {previewServiceId == null && (
                          <p className="text-xs text-amber-600 mt-1">⚠ Select a service type to load its fields</p>
                        )}
                      </div>
                    )}

                    {activeFields.map(f => (
                      <div key={f.id}>
                        <label className="block text-sm font-medium mb-1.5">{f.label}</label>

                        {f.field_type === "text" && (
                          <input
                            type="text"
                            value={previewValues[f.field_key] ?? ""}
                            onChange={e => setPreviewValues(p => ({ ...p, [f.field_key]: e.target.value }))}
                            placeholder={f.placeholder ?? `Enter ${f.label.toLowerCase()}…`}
                            className="w-full border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                          />
                        )}

                        {f.field_type === "textarea" && (
                          <textarea
                            rows={3}
                            value={previewValues[f.field_key] ?? ""}
                            onChange={e => setPreviewValues(p => ({ ...p, [f.field_key]: e.target.value }))}
                            placeholder={f.placeholder ?? `Enter ${f.label.toLowerCase()}…`}
                            className="w-full border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                          />
                        )}

                        {f.field_type === "number" && (
                          <input
                            type="number"
                            value={previewValues[f.field_key] ?? ""}
                            onChange={e => setPreviewValues(p => ({ ...p, [f.field_key]: e.target.value }))}
                            placeholder={f.placeholder ?? "0"}
                            className="w-full border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                          />
                        )}

                        {f.field_type === "select" && (
                          <select
                            value={previewValues[f.field_key] ?? ""}
                            onChange={e => setPreviewValues(p => ({ ...p, [f.field_key]: e.target.value }))}
                            className="w-full border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                          >
                            <option value="">{f.placeholder ?? `Select ${f.label.toLowerCase()}…`}</option>
                            {(f.options ?? []).map(o => (
                              <option key={o} value={o}>{o}</option>
                            ))}
                          </select>
                        )}

                        {f.field_type === "multiselect" && (
                          <div className="border rounded-md p-2 bg-background flex flex-wrap gap-1.5 min-h-[44px]">
                            {(f.options ?? []).length === 0 ? (
                              <span className="text-xs text-muted-foreground self-center px-1">No options defined</span>
                            ) : (
                              (f.options ?? []).map(o => {
                                const sel = (previewMulti[f.field_key] ?? []).includes(o)
                                return (
                                  <button
                                    key={o}
                                    type="button"
                                    onClick={() => setPreviewMulti(p => {
                                      const cur = p[f.field_key] ?? []
                                      return {
                                        ...p,
                                        [f.field_key]: sel
                                          ? cur.filter(x => x !== o)
                                          : [...cur, o],
                                      }
                                    })}
                                    className={`text-xs rounded-full px-2.5 py-1 border transition-all ${
                                      sel
                                        ? "text-white border-transparent"
                                        : "bg-background text-muted-foreground border-border hover:border-foreground/40"
                                    }`}
                                    style={sel ? { background: cat?.colour ?? "#6366f1", borderColor: cat?.colour } : {}}
                                  >
                                    {o}
                                  </button>
                                )
                              })
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Submit */}
                  <div className="mt-6 pt-4 border-t flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      {Object.keys(previewValues).filter(k => previewValues[k]).length +
                       Object.keys(previewMulti).filter(k => (previewMulti[k]?.length ?? 0) > 0).length +
                       (catServices.length > 0 && previewServiceId != null ? 1 : 0)} of {activeFields.length + (catServices.length > 0 ? 1 : 0)} fields filled
                    </p>
                    <button
                      type="button"
                      onClick={() => { setPreviewValues({}); setPreviewMulti({}); setPreviewServiceId(null) }}
                      className="px-5 py-2 rounded-md text-sm font-semibold text-white transition-opacity hover:opacity-90 active:opacity-75"
                      style={{ background: cat?.colour ?? "#6366f1" }}
                    >
                      Submit Request
                    </button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )
      })()}
      </div>{/* end RIGHT */}

      </div>{/* end split grid */}

      {/* ─── Add / Edit Dialog ──────────────────────────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingField ? "Edit Field" : "Add Field"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            {/* Category (read-only when adding; from current tab) */}
            <div>
              <label className="block text-sm font-medium mb-1">Category</label>
              <select
                value={form.category}
                onChange={e => setForm(p => ({ ...p, category: e.target.value, service_id: "" }))}
                disabled={!!editingField}
                className="w-full border rounded-md px-3 py-2 text-sm bg-background disabled:opacity-60"
              >
                {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>

            {/* Service scope — required when category has services */}
            <div>
              <label className="block text-sm font-medium mb-1">
                Service Scope <span className="text-muted-foreground font-normal">(optional)</span>
              </label>
              {(() => {
                const catSvcs = services.filter(s => s.category === form.category)
                if (catSvcs.length === 0) {
                  return <p className="text-xs text-muted-foreground py-1.5">No service types yet. This field will be saved as category standard and apply to all future service types.</p>
                }
                return (
                  <>
                    <select
                      value={form.service_id}
                      onChange={e => setForm(p => ({ ...p, service_id: e.target.value }))}
                      className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                    >
                      <option value="">Category Standard (all service types)</option>
                      {catSvcs.map(s => <option key={s.id} value={String(s.id)}>{s.name}</option>)}
                    </select>
                    <p className="text-xs text-muted-foreground mt-1">
                      Leave as Category Standard to apply this field to every service type in the category.
                    </p>
                  </>
                )
              })()}
            </div>

            {/* Field key */}
            <div>
              <label className="block text-sm font-medium mb-1">
                Field Key <span className="text-muted-foreground font-normal">(snake_case, unique per category)</span>
              </label>
              <input
                value={form.field_key}
                onChange={e => setForm(p => ({ ...p, field_key: e.target.value }))}
                disabled={!!editingField}
                placeholder="e.g. target_audience"
                className="w-full border rounded-md px-3 py-2 text-sm bg-background disabled:opacity-60 font-mono"
              />
            </div>

            {/* Label */}
            <div>
              <label className="block text-sm font-medium mb-1">Label</label>
              <input
                value={form.label}
                onChange={e => setForm(p => ({ ...p, label: e.target.value }))}
                placeholder="e.g. Target Audience"
                className="w-full border rounded-md px-3 py-2 text-sm bg-background"
              />
            </div>

            {/* Field type */}
            <div>
              <label className="block text-sm font-medium mb-1">Field Type</label>
              <select
                value={form.field_type}
                onChange={e => setForm(p => ({ ...p, field_type: e.target.value as RequestFieldType }))}
                className="w-full border rounded-md px-3 py-2 text-sm bg-background"
              >
                {(Object.keys(FIELD_TYPE_LABELS) as RequestFieldType[]).map(t => (
                  <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>
                ))}
              </select>
            </div>

            {/* Options — only for select / multiselect */}
            {(form.field_type === "select" || form.field_type === "multiselect") && (
              <div>
                <label className="block text-sm font-medium mb-1">
                  Options <span className="text-muted-foreground font-normal">(one per line)</span>
                </label>
                <textarea
                  value={form.options}
                  onChange={e => setForm(p => ({ ...p, options: e.target.value }))}
                  rows={4}
                  placeholder={"Option A\nOption B\nOption C"}
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background font-mono resize-none"
                />
              </div>
            )}

            {/* Placeholder */}
            <div>
              <label className="block text-sm font-medium mb-1">Placeholder <span className="text-muted-foreground font-normal">(optional)</span></label>
              <input
                value={form.placeholder}
                onChange={e => setForm(p => ({ ...p, placeholder: e.target.value }))}
                placeholder="e.g. Enter target audience"
                className="w-full border rounded-md px-3 py-2 text-sm bg-background"
              />
            </div>

            {/* Sort order + Active */}
            <div className="flex gap-4">
              <div className="flex-1">
                <label className="block text-sm font-medium mb-1">Sort Order</label>
                <input
                  type="number"
                  value={form.sort_order}
                  onChange={e => setForm(p => ({ ...p, sort_order: Number(e.target.value) }))}
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                />
              </div>
              <div className="flex items-end pb-2 gap-2">
                <input
                  id="is_active"
                  type="checkbox"
                  checked={form.is_active}
                  onChange={e => setForm(p => ({ ...p, is_active: e.target.checked }))}
                  className="h-4 w-4"
                />
                <label htmlFor="is_active" className="text-sm font-medium">Active</label>
              </div>
            </div>

            {formError && (
              <p className="text-sm text-destructive">{formError}</p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "Saving…" : editingField ? "Save Changes" : "Add Field"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── Delete Field Confirm ───────────────────────────────────────────── */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Field</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground mt-2">
            Are you sure you want to delete{" "}
            <strong>{deletingField?.label}</strong> (<code className="text-xs">{deletingField?.field_key}</code>)?
            This cannot be undone.
          </p>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── Delete Type Confirm ────────────────────────────────────────────── */}
      <Dialog open={typeDeleteConfirm != null} onOpenChange={open => { if (!open) setTypeDeleteConfirm(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Type</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground mt-2">
            Delete type <strong>{typeDeleteConfirm?.name}</strong>? Its service-specific fields will also be removed (set to null / unlinked).
          </p>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setTypeDeleteConfirm(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteType} disabled={typeDeleting}>
              {typeDeleting ? "Deleting…" : "Delete Type"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
