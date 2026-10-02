"use client"

import React, { useState, useEffect, useCallback, useMemo } from "react"
import {
  TrendingDown, Plus, Search, RefreshCw, Loader2, ArrowUpDown, ArrowUp, ArrowDown,
  Edit2, Trash2, ThumbsUp, ThumbsDown, Users, Settings2, CalendarCheck, Download, LayoutGrid, List,
  FileSpreadsheet, FileText, Eye, DollarSign, Lock, LockOpen, SlidersHorizontal, RotateCcw,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn, formatCurrency } from "@/lib/utils"
import { appAlert, appConfirm } from "@/lib/app-dialog"
import { financeApi, type ExpenseRecord, type ExpenseCategory } from "@/lib/finance-api"
import { usersApi } from "@/lib/admin-api"
import {
  PAYROLL_REGEX,
  checkIsPayrollGroup,
  getSortedPayrollDepartments,
  type PayrollDeptSortMode,
  type PayrollStaffSortMode,
} from "@/lib/expenses-payroll-sort"
import { exportExpensesExcel as exportExpensesExcelFile } from "@/lib/export-expenses-excel"
import { generateExpensesPdfBlob } from "@/lib/export-expenses-pdf"
import { ExpensePdfPreviewDialog } from "@/components/finance/expenses/expense-pdf-preview-dialog"
import { ExpenseRejectDialog } from "@/components/finance/expenses/expense-reject-dialog"
import { ExpenseFormDialog, type DbTemplate } from "@/components/finance/expenses/expense-form-dialog"
import { ExpenseTemplateDialog } from "@/components/finance/expenses/expense-template-dialog"
import { RunMonthlyDialog } from "@/components/finance/expenses/run-monthly-dialog"
import { PayrollGenerateDialog } from "@/components/finance/expenses/payroll-generate-dialog"

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"

const to2 = (n: number) => String(n).padStart(2, "0")

function monthDateRange(year: number, month: number) {
  const last = new Date(year, month, 0).getDate()
  return {
    start: `${year}-${to2(month)}-01`,
    end: `${year}-${to2(month)}-${to2(last)}`,
  }
}

const APPROVAL_BADGE: Record<string, string> = {
  pending:  "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400",
  rejected: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-400",
}

const PAYMENT_METHODS = ["bank_transfer", "credit_card", "cash", "cheque", "online", "other"]
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
const COMPANY_NAME = "Brand Growth Digital Marketing"
const REPORT_DEPARTMENT = "Finance Division"

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function ExpensesPage() {
  const today = new Date()
  const [data, setData] = useState<{ data: ExpenseRecord[]; total?: number } | null>(null)
  const [categories, setCategories] = useState<ExpenseCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [approvalFilter, setApprovalFilter] = useState("")
  const [filterMonth, setFilterMonth] = useState<string>(String(today.getMonth() + 1))
  const [filterYear, setFilterYear] = useState<number>(today.getFullYear())
  const [page, setPage] = useState(1)

  // Expense sorting state
  const [sortBy, setSortBy] = useState<"date" | "amount" | "title" | "category" | "status">("date")
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc")

  const handleSort = (column: "date" | "amount" | "title" | "category" | "status") => {
    if (sortBy === column) {
      setSortOrder(prev => (prev === "asc" ? "desc" : "asc"))
    } else {
      setSortBy(column)
      setSortOrder(column === "date" || column === "amount" ? "desc" : "asc")
    }
  }

  // Salary / Payroll specific sorting & adjustable order
  const [payrollSortMode, setPayrollSortMode] = useState<"payroll" | "id_asc" | "role_asc" | "role_desc" | "name_asc" | "name_desc" | "amount_desc" | "amount_asc" | "date_desc" | "date_asc" | "pos_asc" | "pos_desc" | "custom">("payroll")
  const [payrollDeptSort, setPayrollDeptSort] = useState<"payroll" | "asc" | "desc" | "total" | "custom">("payroll")
  const [customPayrollDeptOrder, setCustomPayrollDeptOrder] = useState<string[]>([])
  const [customPayrollStaffOrder, setCustomPayrollStaffOrder] = useState<Record<string, number[]>>({})
  const [reorderMode, setReorderMode] = useState(false)

  // Load saved payroll sort preference from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`finance_salary_sort_${filterYear}_${filterMonth}`)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed.payrollSortMode) setPayrollSortMode(parsed.payrollSortMode)
        if (parsed.payrollDeptSort) setPayrollDeptSort(parsed.payrollDeptSort)
        if (parsed.customPayrollDeptOrder) setCustomPayrollDeptOrder(parsed.customPayrollDeptOrder)
        if (parsed.customPayrollStaffOrder) setCustomPayrollStaffOrder(parsed.customPayrollStaffOrder)
      }
    } catch {}
  }, [filterMonth, filterYear])

  // Save payroll sort preference
  const persistPayrollSort = useCallback((sortMode: any, deptSort: any, deptOrder: string[], staffOrder: Record<string, number[]>) => {
    try {
      localStorage.setItem(`finance_salary_sort_${filterYear}_${filterMonth}`, JSON.stringify({
        payrollSortMode: sortMode,
        payrollDeptSort: deptSort,
        customPayrollDeptOrder: deptOrder,
        customPayrollStaffOrder: staffOrder,
      }))
    } catch {}
  }, [filterMonth, filterYear])

  const handlePayrollHeaderSort = (col: "date" | "title" | "department" | "position" | "amount" | "status") => {
    if (col === "department") {
      setPayrollDeptSort(prev => {
        const next = prev === "payroll" ? "asc" : prev === "asc" ? "desc" : prev === "desc" ? "total" : "payroll"
        persistPayrollSort(payrollSortMode, next, customPayrollDeptOrder, customPayrollStaffOrder)
        return next
      })
      return
    }
    if (col === "position") {
      setPayrollSortMode(prev => {
        const next = (prev === "payroll" || prev === "role_asc") ? "pos_asc" : prev === "pos_asc" ? "pos_desc" : "payroll"
        persistPayrollSort(next, payrollDeptSort, customPayrollDeptOrder, customPayrollStaffOrder)
        return next
      })
      return
    }
    if (col === "title") {
      setPayrollSortMode(prev => {
        const next = prev === "name_asc" ? "name_desc" : "name_asc"
        persistPayrollSort(next, payrollDeptSort, customPayrollDeptOrder, customPayrollStaffOrder)
        return next
      })
      return
    }
    if (col === "amount") {
      setPayrollSortMode(prev => {
        const next = prev === "amount_desc" ? "amount_asc" : "amount_desc"
        persistPayrollSort(next, payrollDeptSort, customPayrollDeptOrder, customPayrollStaffOrder)
        return next
      })
      return
    }
    if (col === "date") {
      setPayrollSortMode(prev => {
        const next = prev === "date_desc" ? "date_asc" : "date_desc"
        persistPayrollSort(next, payrollDeptSort, customPayrollDeptOrder, customPayrollStaffOrder)
        return next
      })
      return
    }
    if (col === "status") {
      handleSort("status")
    }
  }

  const movePayrollDept = (dept: string, dir: "up" | "down", currentDepts: string[]) => {
    setPayrollDeptSort("custom")
    setCustomPayrollDeptOrder(prev => {
      const base = prev.length === currentDepts.length ? [...prev] : [...currentDepts]
      const idx = base.indexOf(dept)
      if (idx === -1) return base
      const target = dir === "up" ? idx - 1 : idx + 1
      if (target < 0 || target >= base.length) return base
      ;[base[idx], base[target]] = [base[target], base[idx]]
      persistPayrollSort(payrollSortMode, "custom", base, customPayrollStaffOrder)
      return base
    })
  }

  const movePayrollStaff = (dept: string, recordId: number, dir: "up" | "down", currentMembers: ExpenseRecord[]) => {
    setPayrollSortMode("custom")
    setCustomPayrollStaffOrder(prev => {
      const currentIds = currentMembers.map(m => m.id)
      const base = (prev[dept] && prev[dept].length === currentIds.length) ? [...prev[dept]] : [...currentIds]
      const idx = base.indexOf(recordId)
      if (idx === -1) return prev
      const target = dir === "up" ? idx - 1 : idx + 1
      if (target < 0 || target >= base.length) return prev
      ;[base[idx], base[target]] = [base[target], base[idx]]
      const nextStaffOrder = { ...prev, [dept]: base }
      persistPayrollSort("custom", payrollDeptSort, customPayrollDeptOrder, nextStaffOrder)
      return nextStaffOrder
    })
  }

  const resetPayrollSort = () => {
    setPayrollSortMode("payroll")
    setPayrollDeptSort("payroll")
    setCustomPayrollDeptOrder([])
    setCustomPayrollStaffOrder({})
    setReorderMode(false)
    try {
      localStorage.removeItem(`finance_salary_sort_${filterYear}_${filterMonth}`)
    } catch {}
  }

  // Add/edit modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editRecord, setEditRecord] = useState<Partial<ExpenseRecord> | null>(null)
  const [form, setForm] = useState<any>({ title: "", amount: "", expense_date: new Date().toISOString().slice(0, 10), approval_status: "pending", paid_status: "unpaid" })
  const [saving, setSaving] = useState(false)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})  
  const [usedTemplate, setUsedTemplate] = useState<number | null>(null)

  // DB Templates
  const [templates, setTemplates] = useState<DbTemplate[]>([])
  const [tplLoading, setTplLoading] = useState(false)

  // Template form dialog
  const [tplForm, setTplForm] = useState<any>({ label: "", title: "", description: "", amount: "", expense_category_id: "", template_group: "", payment_method: "", is_active: true })
  const [tplEditId, setTplEditId] = useState<number | null>(null)
  const [tplFormOpen, setTplFormOpen] = useState(false)
  const [tplSaving, setTplSaving] = useState(false)
  const [tplError, setTplError] = useState<string | null>(null)

  // Run Monthly modal
  const [runOpen, setRunOpen] = useState(false)
  const now = new Date()
  const [runMonth, setRunMonth] = useState(now.getMonth() + 1)
  const [runYear, setRunYear] = useState(now.getFullYear())
  const [runAmounts, setRunAmounts] = useState<Record<number, string>>({})
  const [runSelected, setRunSelected] = useState<Set<number>>(new Set())
  const [runSaving, setRunSaving] = useState(false)
  const [runError, setRunError] = useState<string | null>(null)

  // Reject reason modal
  const [rejectId, setRejectId] = useState<number | null>(null)
  const [rejectNotes, setRejectNotes] = useState("")
  const [rejecting, setRejecting] = useState(false)

  // PDF preview
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false)
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState("")
  const [pdfPreviewName, setPdfPreviewName] = useState("")
  const [pdfGenerating, setPdfGenerating] = useState(false)

  // Run Payroll modal
  const [payrollOpen, setPayrollOpen] = useState(false)
  const [staffList, setStaffList] = useState<any[]>([])
  const [staffLoading, setStaffLoading] = useState(false)
  const [payrollDate, setPayrollDate] = useState(new Date().toISOString().slice(0, 10))
  const [payrollCatId, setPayrollCatId] = useState<number | "">("")
  const [staffAmounts, setStaffAmounts] = useState<Record<number, string>>({})
  const [staffRemarks, setStaffRemarks] = useState<Record<number, string>>({})
  const [staffSelected, setStaffSelected] = useState<Set<number>>(new Set())
  const [payrollSaving, setPayrollSaving] = useState(false)
  const [payrollError, setPayrollError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<"expenses" | "templates">("expenses")
  const [runSuccess, setRunSuccess] = useState<string | null>(null)
  const [expenseView, setExpenseView] = useState<"table" | "cards">("table")

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const hasMonthFilter = filterMonth !== "all"
      const range = hasMonthFilter ? monthDateRange(filterYear, Number(filterMonth)) : null
      const [expRes, catRes] = await Promise.all([
        financeApi.getExpenses({
          search,
          approval_status: approvalFilter || undefined,
          date_from: range?.start,
          date_to: range?.end,
          page,
        }),
        financeApi.getCategories(),
      ])
      if (expRes?.success) setData(expRes.data)
      else setError(expRes?.message ?? "Failed to load")
      if (catRes?.success) setCategories(catRes.data ?? [])
    } catch { setError("Failed to load") }
    finally { setLoading(false) }
  }, [search, approvalFilter, filterMonth, filterYear, page])

  const loadTemplates = useCallback(async () => {
    setTplLoading(true)
    try {
      const res = await financeApi.getExpenseTemplates()
      if (res?.success) setTemplates(res.data ?? [])
    } catch {}
    finally { setTplLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => { loadTemplates() }, [loadTemplates])

  function openCreate() {
    setEditRecord(null)
    setForm({ title: "", amount: "", expense_date: new Date().toISOString().slice(0, 10), expense_category_id: categories[0]?.id ?? "", approval_status: "pending", paid_status: "unpaid" })
    setFormErrors({})
    setUsedTemplate(null)
    setModalOpen(true)
  }

  function applyTemplate(tpl: DbTemplate) {
    setForm((prev: any) => ({
      ...prev,
      title: tpl.title,
      description: tpl.description ?? "",
      amount: tpl.amount ? String(Number(tpl.amount)) : prev.amount,
      expense_category_id: tpl.expense_category_id ?? prev.expense_category_id,
      payment_method: tpl.payment_method ?? prev.payment_method,
    }))
    setUsedTemplate(tpl.id)
  }

  // ── Template DB CRUD ────────────────────────────────────────────────────
  function openNewTemplate() {
    setTplEditId(null)
    setTplForm({ label: "", title: "", description: "", amount: "", expense_category_id: "", template_group: "", payment_method: "", is_active: true })
    setTplError(null)
    setTplFormOpen(true)
  }

  function openEditTemplate(tpl: DbTemplate) {
    setTplEditId(tpl.id)
    setTplForm({
      label: tpl.label, title: tpl.title, description: tpl.description ?? "",
      amount: tpl.amount ? String(Number(tpl.amount)) : "",
      expense_category_id: tpl.expense_category_id ?? "",
      template_group: tpl.template_group ?? "",
      payment_method: tpl.payment_method ?? "",
      is_active: tpl.is_active,
    })
    setTplError(null)
    setTplFormOpen(true)
  }

  async function saveTemplate() {
    if (!tplForm.label?.trim() || !tplForm.title?.trim()) return
    setTplSaving(true); setTplError(null)
    try {
      const payload = {
        ...tplForm,
        amount: tplForm.amount ? Number(tplForm.amount) : null,
        expense_category_id: tplForm.expense_category_id ? Number(tplForm.expense_category_id) : null,
      }
      const res = tplEditId
        ? await financeApi.updateExpenseTemplate(tplEditId, payload)
        : await financeApi.createExpenseTemplate(payload)
      if (res?.success) { await loadTemplates(); setTplFormOpen(false) }
      else setTplError(res?.message ?? "Failed to save")
    } catch { setTplError("Failed to save") }
    finally { setTplSaving(false) }
  }

  async function deleteTemplate(id: number) {
    if (!await appConfirm("Delete this template?")) return
    await financeApi.deleteExpenseTemplate(id)
    loadTemplates()
  }

  // ── Add template directly as expense record ─────────────────────────
  const [tplAdding, setTplAdding] = useState<number | null>(null)
  const [tplAddedId, setTplAddedId] = useState<number | null>(null)

  async function addTemplateToExpense(tpl: DbTemplate) {
    if (!tpl.amount || Number(tpl.amount) <= 0) {
      openCreate()
      applyTemplate(tpl)
      return
    }
    setTplAdding(tpl.id)
    try {
      const hasMonthFilter = filterMonth !== "all"
      const expenseDate = hasMonthFilter
        ? (() => {
            const m = Number(filterMonth)
            const now = new Date()
            // Use today if we're in the selected month/year, else use 1st of month
            if (filterYear === now.getFullYear() && m === now.getMonth() + 1) {
              return now.toISOString().slice(0, 10)
            }
            return `${filterYear}-${to2(m)}-01`
          })()
        : new Date().toISOString().slice(0, 10)
      const res = await financeApi.createExpense({
        title: tpl.title,
        amount: tpl.amount,
        expense_category_id: tpl.expense_category_id ?? undefined,
        payment_method: tpl.payment_method ?? undefined,
        description: tpl.description ?? undefined,
        expense_date: expenseDate,
        approval_status: "pending",
        paid_status: "unpaid",
      })
      if (res?.success) {
        setTplAddedId(tpl.id)
        setTimeout(() => setTplAddedId(null), 2500)
        load()
      } else {
        await appAlert(res?.message ?? "Failed to create expense")
      }
    } catch { await appAlert("Failed to create expense") }
    finally { setTplAdding(null) }
  }

  // ── Run Monthly ───────────────────────────────────────────────────────
  function openRunMonthly() {
    setRunError(null)
    // Pre-fill month/year from the active filter
    if (filterMonth !== "all") setRunMonth(Number(filterMonth))
    setRunYear(filterYear)
    // Init amounts from template defaults; select all active
    const amounts: Record<number, string> = {}
    const selected = new Set<number>()
    templates.filter(t => t.is_active).forEach(t => {
      amounts[t.id] = t.amount ? String(Number(t.amount)) : ""
      if (t.amount && Number(t.amount) > 0) selected.add(t.id)
    })
    setRunAmounts(amounts)
    setRunSelected(selected)
    setRunOpen(true)
  }

  async function submitRunMonthly() {
    const selected = templates.filter(t => runSelected.has(t.id) && Number(runAmounts[t.id]) > 0)
    if (selected.length === 0) { setRunError("Select at least one template with an amount"); return }
    setRunSaving(true); setRunError(null)
    try {
      const res = await financeApi.runMonthlyTemplates({
        month: runMonth, year: runYear,
        templates: selected.map(t => ({ id: t.id, amount: Number(runAmounts[t.id]) })),
      })
      if (res?.success) {
        setRunOpen(false)
        // Switch to Expenses tab and reset approval filter so the new records are visible
        setApprovalFilter("")
        setFilterMonth(String(runMonth))
        setFilterYear(runYear)
        setActiveTab("expenses")
        setRunSuccess(res.message ?? `Created ${selected.length} expense record(s) for ${MONTHS[runMonth - 1]} ${runYear}.`)
        setTimeout(() => setRunSuccess(null), 5000)
        load()
      }
      else setRunError(res?.message ?? "Failed")
    } catch { setRunError("Failed to run monthly expenses") }
    finally { setRunSaving(false) }
  }

  function openEdit(record: ExpenseRecord) {
    setEditRecord(record)
    setForm({
      title: record.title ?? "",
      amount: record.amount ?? "",
      expense_date: record.expense_date ? record.expense_date.slice(0, 10) : new Date().toISOString().slice(0, 10),
      expense_category_id: record.expense_category_id ?? "",
      department_id: record.department_id ?? "",
      client_id: record.client_id ?? "",
      description: record.description ?? "",
      payment_method: record.payment_method ?? "",
      vendor_name: record.vendor_name ?? "",
      reference_number: record.reference_number ?? "",
      notes: record.notes ?? "",
      approval_status: record.approval_status ?? "pending",
      paid_status: record.paid_status ?? "unpaid",
    })
    setFormErrors({})
    setUsedTemplate(null)
    setModalOpen(true)
  }

  function setField(k: string, v: any) { setForm((prev: any) => ({ ...prev, [k]: v })) }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); setSaving(true)
    try {
      const res = editRecord?.id
        ? await financeApi.updateExpense(editRecord.id, form)
        : await financeApi.createExpense(form)
      if (res?.success) { setModalOpen(false); load() }
      else setFormErrors(res?.errors ?? { general: res?.message ?? "Failed to save" })
    } finally { setSaving(false) }
  }

  async function handleApprove(id: number) {
    await financeApi.approveExpense(id); load()
  }

  async function handleMarkPaid(id: number) {
    await financeApi.markExpensePaid(id); load()
  }

  async function handleMarkAllPaid() {
    const unpaidIds = records
      .filter(r => r.paid_status !== "paid" && !r.is_locked)
      .map(r => r.id)
    if (unpaidIds.length === 0) return
    if (!await appConfirm(`Mark ${unpaidIds.length} expense(s) as paid?`)) return
    const res = await financeApi.bulkMarkExpensesPaid(unpaidIds)
    if (!res?.success) await appAlert(res?.message ?? "Failed")
    else load()
  }

  async function handleLock(id: number) {
    if (!await appConfirm("Lock this expense? No further edits or deletions will be allowed.")) return
    const res = await financeApi.lockExpense(id)
    if (!res?.success) await appAlert(res?.message ?? "Failed to lock")
    else load()
  }

  async function handleUnlock(id: number) {
    if (!await appConfirm("Unlock this expense to allow edits again?")) return
    await financeApi.unlockExpense(id); load()
  }

  async function openPayroll() {
    setPayrollOpen(true)
    setPayrollError(null)
    setStaffLoading(true)
    // Auto-pick salary category
    const salaryCat = categories.find(c => c.name.toLowerCase().includes('salary'))
    setPayrollCatId(salaryCat?.id ?? (categories[0]?.id ?? ""))
    try {
      const res = await usersApi.getAll({ status: 'active', per_page: 200 })
      const users: any[] = res?.data?.data ?? res?.data ?? []
      setStaffList(users)
      // Pre-fill amounts from stored salary; select all by default
      const amounts: Record<number, string> = {}
      const selected = new Set<number>()
      users.forEach((u: any) => {
        const monthly = deriveMonthly(Number(u.salary ?? 0), u.salary_period)
        amounts[u.id] = monthly > 0 ? String(monthly) : ""
        if (monthly > 0) selected.add(u.id)
      })
      setStaffAmounts(amounts)
      setStaffSelected(selected)
      setStaffRemarks({})
    } catch { setPayrollError("Failed to load staff") }
    finally { setStaffLoading(false) }
  }

  function deriveMonthly(amount: number, period: string | null): number {
    if (!amount) return 0
    switch (period) {
      case 'annual':  return Math.round(amount / 12)
      case 'daily':   return Math.round(amount * 22)
      case 'hourly':  return Math.round(amount * 22 * 8)
      default:        return amount // monthly
    }
  }

  function toggleStaff(id: number) {
    setStaffSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  async function submitPayroll() {
    if (!payrollCatId) { setPayrollError('Please select a salary category'); return }
    const selected = staffList.filter(u => staffSelected.has(u.id) && Number(staffAmounts[u.id]) > 0)
    if (selected.length === 0) { setPayrollError('Select at least one staff member with an amount'); return }
    setPayrollSaving(true); setPayrollError(null)
    try {
      const res = await financeApi.bulkSalaryExpenses({
        expense_date: payrollDate,
        expense_category_id: Number(payrollCatId),
        staff: selected.map(u => ({
          user_id: u.id,
          name: u.name,
          amount: Number(staffAmounts[u.id]),
          department: u.department ?? u.department_name ?? undefined,
          position: u.position ?? u.position_name ?? undefined,
          remark: staffRemarks[u.id] || undefined,
        })),
      })
      if (res?.success) { setPayrollOpen(false); load() }
      else setPayrollError(res?.message ?? 'Failed to create salary expenses')
    } catch { setPayrollError('Failed to submit payroll') }
    finally { setPayrollSaving(false) }
  }

  function openReject(id: number) {
    setRejectId(id); setRejectNotes(""); 
  }

  async function submitReject() {
    if (!rejectId) return
    setRejecting(true)
    await financeApi.rejectExpense(rejectId, rejectNotes || undefined)
    setRejecting(false); setRejectId(null); load()
  }

  async function handleDelete(id: number) {
    if (!await appConfirm("Delete this expense record?")) return
    try {
      const res = await financeApi.deleteExpense(id)
      if (res?.success) {
        setData(prev => prev ? { ...prev, data: prev.data.filter(r => r.id !== id) } : prev)
        return
      }
      await appAlert(res?.message ?? "Failed to delete expense")
    } catch (err: any) {
      await appAlert(err?.message ?? "Failed to delete expense")
    }
  }

  const records: ExpenseRecord[] = data?.data ?? []
  const grandTotal = useMemo(() => records.reduce((sum, r) => sum + Number(r.amount || 0), 0), [records])
  const categoryGroups = useMemo(() => {
    const grouped = new Map<string, ExpenseRecord[]>()

    records.forEach((r) => {
      const key = r.category?.name?.trim() || "Uncategorized"
      if (!grouped.has(key)) grouped.set(key, [])
      grouped.get(key)!.push(r)
    })

    // Sort items within each category group according to current sortBy and sortOrder
    grouped.forEach((items) => {
      items.sort((a, b) => {
        let valA: any = ""
        let valB: any = ""

        if (sortBy === "date") {
          valA = new Date(a.expense_date || 0).getTime()
          valB = new Date(b.expense_date || 0).getTime()
        } else if (sortBy === "amount") {
          valA = Number(a.amount || 0)
          valB = Number(b.amount || 0)
        } else if (sortBy === "title") {
          valA = (a.title || "").toLowerCase()
          valB = (b.title || "").toLowerCase()
        } else if (sortBy === "status") {
          valA = (a.approval_status || "").toLowerCase()
          valB = (b.approval_status || "").toLowerCase()
        } else if (sortBy === "category") {
          valA = (a.category?.name || "").toLowerCase()
          valB = (b.category?.name || "").toLowerCase()
        }

        if (valA < valB) return sortOrder === "asc" ? -1 : 1
        if (valA > valB) return sortOrder === "asc" ? 1 : -1
        return 0
      })
    })

    const list = Array.from(grouped.entries()).map(([name, items]) => ({
      name,
      items,
      total: items.reduce((sum, item) => sum + Number(item.amount || 0), 0),
    }))

    list.sort((a, b) => {
      if (sortBy === "category") {
        return sortOrder === "asc" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)
      } else if (sortBy === "amount") {
        return sortOrder === "asc" ? a.total - b.total : b.total - a.total
      }
      return b.total - a.total
    })

    return list
  }, [records, sortBy, sortOrder])

  const isEdit = !!editRecord?.id

  const reportRows = useMemo(() => {
    return records.map((r) => {
      const categoryName = r.category?.name?.trim() || "Uncategorized"
      const text = `${categoryName} ${r.title ?? ""} ${r.description ?? ""} ${r.notes ?? ""} ${r.vendor_name ?? ""}`
      const isPayroll = PAYROLL_REGEX.test(text) || !!(r.vendor_name && r.notes)
      const isService = /service|subscription|license|maintenance|hosting|software/i.test(text)
      const itemType = isPayroll ? "Payroll" : isService ? "Service" : "Operational"

      const qtyMatch = (r.description ?? "").match(/(?:qty|quantity)\s*[:=]?\s*(\d+(?:\.\d+)?)/i)
      const qty = qtyMatch ? Number(qtyMatch[1]) : 1
      const total = Number(r.amount ?? 0)
      const unit = qty > 0 ? total / qty : total

      return {
        id: r.id,
        recordNo: r.record_no ?? "",
        date: r.expense_date ?? "",
        category: categoryName,
        itemType,
        positionOrService: isPayroll ? (r.vendor_name || r.title || "Staff") : (r.title || "Expense Item"),
        description: r.description || (isPayroll ? "Salary payment" : "Operational expense"),
        qty,
        unit,
        total,
        approval: r.approval_status ?? "",
        paid: r.paid_status ?? "",
        vendor: r.vendor_name ?? "",
        paymentMethod: r.payment_method ?? "",
      }
    })
  }, [records])

  const rowLookup = useMemo(() => new Map(reportRows.map(r => [r.id, r])), [reportRows])

  const exportExpensesExcel = useCallback(async () => {
    try {
      await exportExpensesExcelFile({
        filterMonth,
        filterYear,
        records,
        grandTotal,
        reportRows,
        categoryGroups,
        payrollDeptSort,
        payrollSortMode,
        customPayrollDeptOrder,
        customPayrollStaffOrder,
      })
    } catch (err) {
      console.error("Excel export error:", err)
      await appAlert("Failed to export Excel")
    }
  }, [filterMonth, filterYear, records, grandTotal, reportRows, categoryGroups, payrollDeptSort, payrollSortMode, customPayrollDeptOrder, customPayrollStaffOrder])

  const exportExpensesPdf = useCallback(async () => {
    setPdfGenerating(true)
    try {
      const { url, name } = await generateExpensesPdfBlob({
        filterMonth,
        filterYear,
        records,
        grandTotal,
        reportRows,
        categoryGroups,
      })
      setPdfPreviewName(name)
      setPdfPreviewUrl(url)
      setPdfPreviewOpen(true)
    } catch (err) {
      console.error("PDF export error:", err)
      await appAlert("Failed to generate PDF")
    } finally {
      setPdfGenerating(false)
    }
  }, [filterMonth, filterYear, reportRows, records, grandTotal, categoryGroups])

  return (
    <div className="w-full p-3 md:p-4 space-y-3">
      {/* ── Compact Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
        <div>
          <h1 className="text-sm md:text-base font-bold tracking-tight text-foreground leading-none">Expense Records</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">Track, categorize and approve operational expenses</p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button variant="outline" size="sm" onClick={load} disabled={loading} className="h-7 px-2.5 text-xs gap-1.5">
            <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />Refresh
          </Button>
          {records.some(r => r.paid_status !== "paid" && !r.is_locked) && (
            <Button variant="outline" size="sm" onClick={handleMarkAllPaid}
              className="h-7 px-2.5 text-xs gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-400 dark:hover:bg-blue-950/30">
              <DollarSign className="h-3 w-3" />Mark All Paid
            </Button>
          )}
          <Button size="sm" onClick={openCreate} className="h-7 px-2.5 text-xs gap-1.5"><Plus className="h-3 w-3" />Add Expense</Button>
        </div>
      </div>

      <div className="space-y-3">

          {/* Error */}
          {error && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 flex items-center justify-between">
              <span className="text-sm text-destructive">{error}</span>
              <Button variant="ghost" size="sm" onClick={load}>Retry</Button>
            </div>
          )}

          {/* Run monthly success banner */}
          {runSuccess && (
            <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-lg p-3 flex items-center gap-3">
              <span className="text-emerald-700 dark:text-emerald-400 text-sm font-medium">✓ {runSuccess}</span>
              <button className="ml-auto text-xs text-emerald-600 underline" onClick={() => setRunSuccess(null)}>Dismiss</button>
            </div>
          )}

          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "expenses" | "templates")}>
            <TabsList>
              <TabsTrigger value="expenses">Expenses</TabsTrigger>
              <TabsTrigger value="templates">Templates</TabsTrigger>
            </TabsList>

            <TabsContent value="expenses" className="space-y-4">
              {/* Filters */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-xs">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Search…" value={search}
                    onChange={e => { setSearch(e.target.value); setPage(1) }} />
                </div>
                <Select value={filterMonth} onValueChange={v => { setFilterMonth(v); setPage(1) }}>
                  <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Months</SelectItem>
                    {MONTHS.map((m, i) => (
                      <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  min={2020}
                  max={2100}
                  className="w-28"
                  value={filterYear}
                  onChange={e => { setFilterYear(Number(e.target.value || today.getFullYear())); setPage(1) }}
                />
                <Select value={approvalFilter || "all"} onValueChange={v => { setApprovalFilter(v === "all" ? "" : v); setPage(1) }}>
                  <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Approval Statuses</SelectItem>
                    {["pending", "approved", "rejected"].map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select
                  value={`${sortBy}-${sortOrder}`}
                  onValueChange={(val) => {
                    const [b, o] = val.split("-") as [typeof sortBy, typeof sortOrder]
                    setSortBy(b)
                    setSortOrder(o)
                  }}
                >
                  <SelectTrigger className="w-52">
                    <ArrowUpDown className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                    <SelectValue placeholder="Sort Expenses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="date-desc">Date: Newest First</SelectItem>
                    <SelectItem value="date-asc">Date: Oldest First</SelectItem>
                    <SelectItem value="amount-desc">Amount: High to Low</SelectItem>
                    <SelectItem value="amount-asc">Amount: Low to High</SelectItem>
                    <SelectItem value="title-asc">Title / Staff: A to Z</SelectItem>
                    <SelectItem value="title-desc">Title / Staff: Z to A</SelectItem>
                    <SelectItem value="category-asc">Category: A to Z</SelectItem>
                    <SelectItem value="status-asc">Approval Status: A to Z</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={exportExpensesExcel}
                  disabled={records.length === 0}
                  className="gap-1.5 border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Export Excel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => { setPdfGenerating(true); try { await exportExpensesPdf() } finally { setPdfGenerating(false) } }}
                  disabled={records.length === 0 || pdfGenerating}
                  className="gap-1.5 border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/30"
                >
                  {pdfGenerating
                    ? <Loader2 className="h-4 w-4 animate-spin" />
                    : <FileText className="h-4 w-4" />}
                  {pdfGenerating ? "Generating…" : "Export PDF"}
                </Button>
                <div className="ml-auto inline-flex items-center rounded-md border bg-muted/40 p-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={expenseView === "table" ? "default" : "ghost"}
                    className="h-8 px-2"
                    onClick={() => setExpenseView("table")}
                  >
                    <List className="h-4 w-4 mr-1" />Table
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={expenseView === "cards" ? "default" : "ghost"}
                    className="h-8 px-2"
                    onClick={() => setExpenseView("cards")}
                  >
                    <LayoutGrid className="h-4 w-4 mr-1" />Cards
                  </Button>
                </div>
              </div>

              {/* Loading */}
              {loading && (
                <div className="flex items-center justify-center h-40">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              )}

              {/* Category Grouped List */}
              {!loading && (
                <div className="space-y-4">
                  <Card>
                    <CardContent className="pt-6">
                      <div className="grid gap-4 md:grid-cols-3">
                        <div className="rounded-lg border bg-muted/20 px-4 py-3">
                          <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Categories</p>
                          <p className="text-2xl font-bold mt-1">{categoryGroups.length}</p>
                        </div>
                        <div className="rounded-lg border bg-muted/20 px-4 py-3">
                          <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Records</p>
                          <p className="text-2xl font-bold mt-1">{records.length}</p>
                        </div>
                        <div className="rounded-lg border bg-muted/20 px-4 py-3">
                          <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Expense</p>
                          <p className="text-2xl font-bold mt-1 text-red-600">{formatCurrency(grandTotal)}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {records.length === 0 ? (
                    <Card>
                      <CardContent className="p-8 text-center text-muted-foreground">
                        <TrendingDown className="h-8 w-8 mx-auto mb-2 opacity-40" />
                        <p className="font-medium">No expense records found</p>
                      </CardContent>
                    </Card>
                  ) : (
                    expenseView === "cards" ? (
                      categoryGroups.map((group) => (
                        <Card key={group.name}>
                          <CardHeader className="pb-3">
                            <div className="flex items-center justify-between gap-3">
                              <CardTitle className="text-base">{group.name}</CardTitle>
                              <div className="flex items-center gap-2">
                                <Badge variant="secondary" className="text-xs">{group.items.length} record(s)</Badge>
                                <Badge variant="outline" className="text-xs text-red-600 border-red-200">
                                  {formatCurrency(group.total)}
                                </Badge>
                              </div>
                            </div>
                          </CardHeader>
                          <CardContent>
                            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                              {group.items.map((r) => (
                                <div key={r.id} className="rounded-lg border bg-background/60 p-3 space-y-2">
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <p className="text-sm font-semibold truncate">{r.title}</p>
                                      <p className="text-[11px] text-muted-foreground truncate">{r.record_no}</p>
                                    </div>
                                    <p className="text-sm font-bold text-red-600 whitespace-nowrap">{formatCurrency(Number(r.amount))}</p>
                                  </div>

                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <Badge variant="outline" className={cn("text-[10px] capitalize", APPROVAL_BADGE[r.approval_status])}>
                                        {r.approval_status}
                                      </Badge>
                                      <Badge variant="outline" className={cn("text-[10px] capitalize", r.paid_status === "paid" ? APPROVAL_BADGE.approved : APPROVAL_BADGE.pending)}>
                                        {r.paid_status}
                                      </Badge>
                                      {r.is_locked && (
                                        <Badge variant="outline" className="text-[10px] border-amber-300 bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400">
                                          <Lock className="mr-0.5 h-2.5 w-2.5" />Locked
                                        </Badge>
                                      )}
                                    </div>
                                  </div>

                                  <div className="text-xs text-muted-foreground space-y-0.5">
                                    <p>Date: {fmtDate(r.expense_date)}</p>
                                    {r.vendor_name ? <p className="truncate">Vendor: {r.vendor_name}</p> : null}
                                    {r.payment_method ? <p className="truncate">Payment: {r.payment_method}</p> : null}
                                  </div>

                                  <div className="flex items-center justify-end gap-1 pt-1 border-t">
                                    {r.approval_status === "pending" && !r.is_locked && (
                                      <>
                                        <Button variant="ghost" size="icon" title="Approve" onClick={() => handleApprove(r.id)}>
                                          <ThumbsUp className="h-4 w-4 text-emerald-500" />
                                        </Button>
                                        <Button variant="ghost" size="icon" title="Reject" onClick={() => openReject(r.id)}>
                                          <ThumbsDown className="h-4 w-4 text-red-400" />
                                        </Button>
                                      </>
                                    )}
                                    {r.paid_status !== "paid" && !r.is_locked && (
                                      <Button variant="ghost" size="icon" title="Mark as Paid" onClick={() => handleMarkPaid(r.id)}>
                                        <DollarSign className="h-4 w-4 text-blue-500" />
                                      </Button>
                                    )}
                                    {r.approval_status === "approved" && r.paid_status === "paid" && !r.is_locked && (
                                      <Button variant="ghost" size="icon" title="Lock Expense" onClick={() => handleLock(r.id)}>
                                        <Lock className="h-4 w-4 text-amber-500" />
                                      </Button>
                                    )}
                                    {r.is_locked && (
                                      <Button variant="ghost" size="icon" title="Unlock Expense" onClick={() => handleUnlock(r.id)}>
                                        <LockOpen className="h-4 w-4 text-amber-600" />
                                      </Button>
                                    )}
                                    <Button variant="ghost" size="icon" onClick={() => openEdit(r)} disabled={r.is_locked}>
                                      <Edit2 className="h-4 w-4" />
                                    </Button>
                                    <Button variant="ghost" size="icon" onClick={() => handleDelete(r.id)} disabled={r.is_locked}>
                                      <Trash2 className="h-4 w-4 text-red-400" />
                                    </Button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      ))
                    ) : (
                      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
                        <div className="flex items-center justify-between gap-3 border-b bg-muted/10 px-5 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
                              <LayoutGrid className="h-3.5 w-3.5" />Smart Table
                            </span>
                            <span className="text-sm font-semibold text-foreground">Expense Ledger</span>
                          </div>
                          <p className="text-[11px] tabular-nums text-muted-foreground">
                            {records.length} record{records.length !== 1 ? "s" : ""} · {formatCurrency(grandTotal)}
                          </p>
                        </div>
                        <div className="divide-y">
                          {categoryGroups.map((group) => {
                            const isPayroll = checkIsPayrollGroup(group.name, group.items)
                            return (
                              <section key={group.name}>
                                {/* Group sticky header */}
                                <div className="sticky top-0 z-10 flex items-center gap-3 border-b bg-card/95 px-5 py-2.5 backdrop-blur">
                              <Badge className={cn(
                                "rounded-full border text-[10px] font-semibold uppercase tracking-wide",
                                isPayroll
                                  ? "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300"
                                  : "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300"
                              )}>
                                {isPayroll ? "Staff · Payroll" : "Expense · Service"}
                              </Badge>
                              <span className="text-sm font-semibold">{group.name}</span>
                              <span className="ml-1 text-xs text-muted-foreground">({group.items.length})</span>

                              {isPayroll && (
                                <div className="flex items-center gap-2 ml-2 flex-wrap">
                                  <div className="flex items-center gap-1.5 bg-background/80 border rounded-lg px-2 py-0.5 shadow-sm">
                                    <span className="text-[10px] font-medium text-muted-foreground">Staff Sort:</span>
                                    <Select
                                      value={payrollSortMode}
                                      onValueChange={(val: any) => {
                                        setPayrollSortMode(val)
                                        persistPayrollSort(val, payrollDeptSort, customPayrollDeptOrder, customPayrollStaffOrder)
                                      }}
                                    >
                                      <SelectTrigger className="h-6 text-[11px] border-0 bg-transparent px-1 focus:ring-0 gap-1 w-auto min-w-[155px]">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="payroll">⚡ Payroll Hierarchy (Recommended)</SelectItem>
                                        <SelectItem value="id_asc">📋 Original Submission Order</SelectItem>
                                        <SelectItem value="name_asc">Staff Name (A → Z)</SelectItem>
                                        <SelectItem value="name_desc">Staff Name (Z → A)</SelectItem>
                                        <SelectItem value="amount_desc">Amount (Highest First)</SelectItem>
                                        <SelectItem value="amount_asc">Amount (Lowest First)</SelectItem>
                                        <SelectItem value="pos_asc">Position Title (A → Z)</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>

                                  <div className="flex items-center gap-1.5 bg-background/80 border rounded-lg px-2 py-0.5 shadow-sm">
                                    <span className="text-[10px] font-medium text-muted-foreground">Dept Sort:</span>
                                    <Select
                                      value={payrollDeptSort}
                                      onValueChange={(val: any) => {
                                        setPayrollDeptSort(val)
                                        persistPayrollSort(payrollSortMode, val, customPayrollDeptOrder, customPayrollStaffOrder)
                                      }}
                                    >
                                      <SelectTrigger className="h-6 text-[11px] border-0 bg-transparent px-1 focus:ring-0 gap-1 w-auto min-w-[145px]">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="payroll">🏢 Management First</SelectItem>
                                        <SelectItem value="asc">Department (A → Z)</SelectItem>
                                        <SelectItem value="desc">Department (Z → A)</SelectItem>
                                        <SelectItem value="total">Subtotal (Highest First)</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>

                                  <Button
                                    variant={reorderMode ? "secondary" : "outline"}
                                    size="sm"
                                    className={cn("h-6 px-2 text-[11px] gap-1 rounded-md", reorderMode ? "bg-violet-100 text-violet-800 border-violet-300 dark:bg-violet-900/50 dark:text-violet-200" : "")}
                                    onClick={() => setReorderMode(!reorderMode)}
                                    title="Toggle move buttons to manually reorder departments and staff"
                                  >
                                    <SlidersHorizontal className="h-3 w-3" />
                                    {reorderMode ? "Reorder Active" : "Adjust Order"}
                                  </Button>

                                  {(payrollSortMode !== "payroll" || payrollDeptSort !== "payroll" || customPayrollDeptOrder.length > 0 || Object.keys(customPayrollStaffOrder).length > 0) && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-6 px-1.5 text-[11px] text-muted-foreground hover:text-foreground gap-1"
                                      onClick={resetPayrollSort}
                                      title="Reset to default Payroll sorting"
                                    >
                                      <RotateCcw className="h-3 w-3" />
                                      Reset
                                    </Button>
                                  )}
                                </div>
                              )}

                              <div className="ml-auto flex items-center gap-2 pl-3">
                                <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:inline">
                                  Category Total
                                </span>
                                <span className="inline-flex items-center rounded-lg border border-red-200/80 bg-red-50/90 px-2.5 py-1 text-xs font-bold tabular-nums text-red-600 shadow-sm dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400">
                                  {formatCurrency(group.total)}
                                </span>
                              </div>
                            </div>
                            {/* Smart table */}
                            <div className="overflow-x-auto">
                              {isPayroll ? (() => {
                                const sortedDepts = getSortedPayrollDepartments(group.items, payrollDeptSort, payrollSortMode, customPayrollDeptOrder, customPayrollStaffOrder)
                                const currentDeptNames = sortedDepts.map(d => d.dept)

                                return (
                                  <table className="w-full text-sm">
                                    <thead>
                                      <tr className="border-b bg-muted/15">
                                        {reorderMode && (
                                          <th className="w-12 px-2 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Order</th>
                                        )}
                                        <th 
                                          className="whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground cursor-pointer select-none hover:text-foreground"
                                          onClick={() => handlePayrollHeaderSort("date")}
                                          title="Sort by date"
                                        >
                                          <div className="flex items-center gap-1">
                                            Date
                                            {payrollSortMode === "date_asc" ? <ArrowUp className="h-3 w-3 text-primary" /> : payrollSortMode === "date_desc" ? <ArrowDown className="h-3 w-3 text-primary" /> : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                                          </div>
                                        </th>
                                        <th 
                                          className="whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground cursor-pointer select-none hover:text-foreground"
                                          onClick={() => handlePayrollHeaderSort("title")}
                                          title="Sort staff name"
                                        >
                                          <div className="flex items-center gap-1">
                                            Staff Name
                                            {payrollSortMode === "name_asc" ? <ArrowUp className="h-3 w-3 text-primary" /> : payrollSortMode === "name_desc" ? <ArrowDown className="h-3 w-3 text-primary" /> : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                                          </div>
                                        </th>
                                        <th 
                                          className="whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground cursor-pointer select-none hover:text-foreground"
                                          onClick={() => handlePayrollHeaderSort("department")}
                                          title="Toggle department sort: Management 1st → A-Z → Z-A → Total"
                                        >
                                          <div className="flex items-center gap-1">
                                            Department
                                            {payrollDeptSort === "payroll" ? (
                                              <Badge variant="secondary" className="px-1 py-0 text-[9px] font-normal">Payroll</Badge>
                                            ) : payrollDeptSort === "asc" ? (
                                              <ArrowUp className="h-3 w-3 text-primary" />
                                            ) : payrollDeptSort === "desc" ? (
                                              <ArrowDown className="h-3 w-3 text-primary" />
                                            ) : (
                                              <ArrowUpDown className="h-3 w-3 opacity-40" />
                                            )}
                                          </div>
                                        </th>
                                        <th 
                                          className="whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground cursor-pointer select-none hover:text-foreground"
                                          onClick={() => handlePayrollHeaderSort("position")}
                                          title="Toggle position sort: Role Seniority → A-Z → Z-A"
                                        >
                                          <div className="flex items-center gap-1">
                                            Position
                                            {payrollSortMode === "payroll" || payrollSortMode === "role_asc" ? (
                                              <Badge variant="secondary" className="px-1 py-0 text-[9px] font-normal">Rank</Badge>
                                            ) : payrollSortMode === "pos_asc" ? (
                                              <ArrowUp className="h-3 w-3 text-primary" />
                                            ) : payrollSortMode === "pos_desc" ? (
                                              <ArrowDown className="h-3 w-3 text-primary" />
                                            ) : (
                                              <ArrowUpDown className="h-3 w-3 opacity-40" />
                                            )}
                                          </div>
                                        </th>
                                        <th className="whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Remark</th>
                                        <th 
                                          className="whitespace-nowrap px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground cursor-pointer select-none hover:text-foreground"
                                          onClick={() => handlePayrollHeaderSort("amount")}
                                          title="Sort amount"
                                        >
                                          <div className="flex items-center justify-end gap-1">
                                            Amount
                                            {payrollSortMode === "amount_asc" ? <ArrowUp className="h-3 w-3 text-primary" /> : payrollSortMode === "amount_desc" ? <ArrowDown className="h-3 w-3 text-primary" /> : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                                          </div>
                                        </th>
                                        <th 
                                          className="whitespace-nowrap px-4 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground cursor-pointer select-none hover:text-foreground"
                                          onClick={() => handlePayrollHeaderSort("status")}
                                          title="Sort approval status"
                                        >
                                          <div className="flex items-center justify-center gap-1">
                                            Approval
                                            {sortBy === "status" ? (sortOrder === "asc" ? <ArrowUp className="h-3 w-3 text-primary" /> : <ArrowDown className="h-3 w-3 text-primary" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                                          </div>
                                        </th>
                                        <th className="whitespace-nowrap px-4 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Paid</th>
                                        <th className="whitespace-nowrap px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Actions</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {sortedDepts.map(({ dept, members }, deptIdx) => {
                                        const deptTotal = members.reduce((sum, r) => sum + Number(r.amount || 0), 0)
                                        return (
                                          <React.Fragment key={`dept-${dept}`}>
                                            <tr className="border-b border-t bg-violet-50/70 dark:bg-violet-950/30">
                                              <td colSpan={reorderMode ? 10 : 9} className="px-4 py-2 text-left">
                                                <div className="flex items-center justify-between">
                                                  <div className="flex items-center gap-2">
                                                    {reorderMode && (
                                                      <div className="flex items-center gap-0.5 mr-1">
                                                        <button
                                                          type="button"
                                                          disabled={deptIdx === 0}
                                                          onClick={() => movePayrollDept(dept, "up", currentDeptNames)}
                                                          className="rounded p-1 hover:bg-violet-200/60 dark:hover:bg-violet-900/60 disabled:opacity-30 transition-colors"
                                                          title="Move department up"
                                                        >
                                                          <ArrowUp className="h-3.5 w-3.5 text-violet-800 dark:text-violet-200" />
                                                        </button>
                                                        <button
                                                          type="button"
                                                          disabled={deptIdx === currentDeptNames.length - 1}
                                                          onClick={() => movePayrollDept(dept, "down", currentDeptNames)}
                                                          className="rounded p-1 hover:bg-violet-200/60 dark:hover:bg-violet-900/60 disabled:opacity-30 transition-colors"
                                                          title="Move department down"
                                                        >
                                                          <ArrowDown className="h-3.5 w-3.5 text-violet-800 dark:text-violet-200" />
                                                        </button>
                                                      </div>
                                                    )}
                                                    <span className="text-[11px] font-bold uppercase tracking-wider text-violet-800 dark:text-violet-300">◆ {dept}</span>
                                                    <span className="ml-2 text-[10px] font-medium text-muted-foreground">({members.length} staff)</span>
                                                  </div>
                                                  <span className="text-xs font-semibold tabular-nums text-violet-800 dark:text-violet-300">
                                                    {formatCurrency(deptTotal)}
                                                  </span>
                                                </div>
                                              </td>
                                            </tr>
                                            {members.map((r, idx) => (
                                              <tr key={r.id} className={cn("border-b last:border-0 transition-colors hover:bg-muted/10", idx % 2 === 1 ? "bg-muted/5" : "bg-background")}>
                                                {reorderMode && (
                                                  <td className="w-12 px-2 py-2 text-center">
                                                    <div className="flex items-center justify-center gap-0.5">
                                                      <button
                                                        type="button"
                                                        disabled={idx === 0}
                                                        onClick={() => movePayrollStaff(dept, r.id, "up", members)}
                                                        className="rounded p-0.5 hover:bg-muted disabled:opacity-30 transition-colors"
                                                        title="Move staff up"
                                                      >
                                                        <ArrowUp className="h-3 w-3" />
                                                      </button>
                                                      <button
                                                        type="button"
                                                        disabled={idx === members.length - 1}
                                                        onClick={() => movePayrollStaff(dept, r.id, "down", members)}
                                                        className="rounded p-0.5 hover:bg-muted disabled:opacity-30 transition-colors"
                                                        title="Move staff down"
                                                      >
                                                        <ArrowDown className="h-3 w-3" />
                                                      </button>
                                                    </div>
                                                  </td>
                                                )}
                                                <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">{fmtDate(r.expense_date)}</td>
                                                <td className="min-w-[160px] max-w-[220px] px-4 py-3 font-semibold text-foreground">{r.title}</td>
                                                <td className="min-w-[120px] max-w-[180px] px-4 py-3 text-xs font-medium text-violet-700 dark:text-violet-300">{r.vendor_name || dept}</td>
                                                <td className="min-w-[140px] max-w-[200px] px-4 py-3 text-xs text-muted-foreground">{r.notes || "—"}</td>
                                                <td className="min-w-[140px] max-w-[200px] px-4 py-3 text-xs text-muted-foreground">{r.description || "—"}</td>
                                                <td className="whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums text-red-600">{formatCurrency(Number(r.amount))}</td>
                                                <td className="px-4 py-3 text-center">
                                                  <Badge variant="outline" className={cn("text-[10px] capitalize", APPROVAL_BADGE[r.approval_status])}>{r.approval_status}</Badge>
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                  <Badge variant="outline" className={cn("text-[10px] capitalize", r.paid_status === "paid" ? APPROVAL_BADGE.approved : APPROVAL_BADGE.pending)}>{r.paid_status}</Badge>
                                                </td>
                                                <td className="px-4 py-3">
                                                  <div className="flex items-center justify-end gap-0.5">
                                                    {r.approval_status === "pending" && !r.is_locked && (
                                                      <>
                                                        <Button variant="ghost" size="icon" className="h-7 w-7" title="Approve" onClick={() => handleApprove(r.id)}>
                                                          <ThumbsUp className="h-3.5 w-3.5 text-emerald-500" />
                                                        </Button>
                                                        <Button variant="ghost" size="icon" className="h-7 w-7" title="Reject" onClick={() => openReject(r.id)}>
                                                          <ThumbsDown className="h-3.5 w-3.5 text-red-400" />
                                                        </Button>
                                                      </>
                                                    )}
                                                    {r.paid_status !== "paid" && !r.is_locked && (
                                                      <Button variant="ghost" size="icon" className="h-7 w-7" title="Mark as Paid" onClick={() => handleMarkPaid(r.id)}>
                                                        <DollarSign className="h-3.5 w-3.5 text-blue-500" />
                                                      </Button>
                                                    )}
                                                    {r.approval_status === "approved" && r.paid_status === "paid" && !r.is_locked && (
                                                      <Button variant="ghost" size="icon" className="h-7 w-7" title="Lock Expense" onClick={() => handleLock(r.id)}>
                                                        <Lock className="h-3.5 w-3.5 text-amber-500" />
                                                      </Button>
                                                    )}
                                                    {r.is_locked && (
                                                      <Button variant="ghost" size="icon" className="h-7 w-7" title="Unlock" onClick={() => handleUnlock(r.id)}>
                                                        <LockOpen className="h-3.5 w-3.5 text-amber-600" />
                                                      </Button>
                                                    )}
                                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)} disabled={r.is_locked}>
                                                      <Edit2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(r.id)} disabled={r.is_locked}>
                                                      <Trash2 className="h-3.5 w-3.5 text-red-400" />
                                                    </Button>
                                                  </div>
                                                </td>
                                              </tr>
                                            ))}
                                          </React.Fragment>
                                        )
                                      })}
                                    </tbody>
                                  </table>
                                )
                              })() : (
                              <table className="w-full text-sm">
                                <thead>
                                  <tr className="border-b bg-muted/15">
                                    <th 
                                      className="whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground cursor-pointer select-none hover:text-foreground"
                                      onClick={() => handleSort("date")}
                                    >
                                      <div className="flex items-center gap-1">
                                        Date
                                        {sortBy === "date" ? (sortOrder === "asc" ? <ArrowUp className="h-3 w-3 text-primary" /> : <ArrowDown className="h-3 w-3 text-primary" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                                      </div>
                                    </th>
                                    <th 
                                      className="whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground cursor-pointer select-none hover:text-foreground"
                                      onClick={() => handleSort("title")}
                                    >
                                      <div className="flex items-center gap-1">
                                        Service / Title
                                        {sortBy === "title" ? (sortOrder === "asc" ? <ArrowUp className="h-3 w-3 text-primary" /> : <ArrowDown className="h-3 w-3 text-primary" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                                      </div>
                                    </th>
                                    <th className="whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Description</th>
                                    <th className="hidden whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground xl:table-cell">Vendor</th>
                                    <th className="hidden whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground xl:table-cell">Method</th>
                                    <th 
                                      className="whitespace-nowrap px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground cursor-pointer select-none hover:text-foreground"
                                      onClick={() => handleSort("amount")}
                                    >
                                      <div className="flex items-center justify-end gap-1">
                                        Amount
                                        {sortBy === "amount" ? (sortOrder === "asc" ? <ArrowUp className="h-3 w-3 text-primary" /> : <ArrowDown className="h-3 w-3 text-primary" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                                      </div>
                                    </th>
                                    <th 
                                      className="whitespace-nowrap px-4 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground cursor-pointer select-none hover:text-foreground"
                                      onClick={() => handleSort("status")}
                                    >
                                      <div className="flex items-center justify-center gap-1">
                                        Approval
                                        {sortBy === "status" ? (sortOrder === "asc" ? <ArrowUp className="h-3 w-3 text-primary" /> : <ArrowDown className="h-3 w-3 text-primary" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                                      </div>
                                    </th>
                                    <th className="whitespace-nowrap px-4 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Paid</th>
                                    <th className="whitespace-nowrap px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Actions</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {group.items.map((r, idx) => {
                                    const rr = rowLookup.get(r.id)
                                    return (
                                      <tr
                                        key={r.id}
                                        className={cn(
                                          "border-b last:border-0 transition-colors hover:bg-muted/10",
                                          idx % 2 === 1 ? "bg-muted/5" : "bg-background"
                                        )}
                                      >
                                        <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                                          {fmtDate(r.expense_date)}
                                        </td>
                                        <td className="min-w-[160px] max-w-[220px] px-4 py-3">
                                          <div className="flex items-center gap-1.5">
                                            <p className="truncate font-medium">{r.title}</p>
                                            {r.is_locked && <Lock className="h-3 w-3 shrink-0 text-amber-500" />}
                                          </div>
                                          <p className="truncate text-[10px] text-muted-foreground">{r.record_no}</p>
                                        </td>
                                        <td className="min-w-[180px] max-w-[260px] px-4 py-3">
                                          <p className="line-clamp-2 text-xs text-muted-foreground">
                                            {r.description ? r.description : <span className="italic opacity-40">No description</span>}
                                          </p>
                                        </td>
                                        <td className="hidden px-4 py-3 text-xs text-muted-foreground xl:table-cell">{r.vendor_name || ""}</td>
                                        <td className="hidden px-4 py-3 text-xs capitalize text-muted-foreground xl:table-cell">
                                          {r.payment_method ? r.payment_method.replace(/_/g, " ") : ""}
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums text-red-600">
                                          {formatCurrency(Number(r.amount))}
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                          <Badge variant="outline" className={cn("text-[10px] capitalize", APPROVAL_BADGE[r.approval_status])}>
                                            {r.approval_status}
                                          </Badge>
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                          <Badge variant="outline" className={cn("text-[10px] capitalize", r.paid_status === "paid" ? APPROVAL_BADGE.approved : APPROVAL_BADGE.pending)}>
                                            {r.paid_status}
                                          </Badge>
                                        </td>
                                        <td className="px-4 py-3">
                                          <div className="flex items-center justify-end gap-0.5">
                                            {r.approval_status === "pending" && !r.is_locked && (
                                              <>
                                                <Button variant="ghost" size="icon" className="h-7 w-7" title="Approve" onClick={() => handleApprove(r.id)}>
                                                  <ThumbsUp className="h-3.5 w-3.5 text-emerald-500" />
                                                </Button>
                                                <Button variant="ghost" size="icon" className="h-7 w-7" title="Reject" onClick={() => openReject(r.id)}>
                                                  <ThumbsDown className="h-3.5 w-3.5 text-red-400" />
                                                </Button>
                                              </>
                                            )}
                                            {r.paid_status !== "paid" && !r.is_locked && (
                                              <Button variant="ghost" size="icon" className="h-7 w-7" title="Mark as Paid" onClick={() => handleMarkPaid(r.id)}>
                                                <DollarSign className="h-3.5 w-3.5 text-blue-500" />
                                              </Button>
                                            )}
                                            {r.approval_status === "approved" && r.paid_status === "paid" && !r.is_locked && (
                                              <Button variant="ghost" size="icon" className="h-7 w-7" title="Lock Expense" onClick={() => handleLock(r.id)}>
                                                <Lock className="h-3.5 w-3.5 text-amber-500" />
                                              </Button>
                                            )}
                                            {r.is_locked && (
                                              <Button variant="ghost" size="icon" className="h-7 w-7" title="Unlock" onClick={() => handleUnlock(r.id)}>
                                                <LockOpen className="h-3.5 w-3.5 text-amber-600" />
                                              </Button>
                                            )}
                                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)} disabled={r.is_locked}>
                                              <Edit2 className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(r.id)} disabled={r.is_locked}>
                                              <Trash2 className="h-3.5 w-3.5 text-red-400" />
                                            </Button>
                                          </div>
                                        </td>
                                      </tr>
                                    )
                                  })}
                                </tbody>
                              </table>
                              )}
                            </div>
                          </section>
                        )
                      })}
                      <div className="flex items-center justify-end gap-4 border-t bg-muted/5 px-5 py-3">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Grand Total</span>
                        <span className="text-lg font-bold tabular-nums text-red-600">{formatCurrency(grandTotal)}</span>
                      </div>
                    </div>
                  </div>
                )
              )}

              {/* Pagination */}
              {data && data.total !== undefined && data.total > 20 && (
                <div className="flex items-center justify-between pt-1">
                  <p className="text-xs text-muted-foreground">
                    Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, data.total)} of {data.total}
                  </p>
                  <div className="flex gap-1">
                    <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
                    <Button variant="outline" size="sm" disabled={page * 20 >= (data.total ?? 0)} onClick={() => setPage(p => p + 1)}>Next</Button>
                  </div>
                </div>
              )}
                </div>
              )}
            </TabsContent>

            <TabsContent value="templates" className="space-y-4">
              {/* How-to callout */}
              <div className="rounded-lg border bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800 p-4">
                <p className="text-sm font-semibold text-blue-800 dark:text-blue-300 mb-2 flex items-center gap-2">
                  <CalendarCheck className="h-4 w-4" />How to record templates as monthly expenses
                </p>
                <div className="grid gap-1.5 text-xs text-blue-700 dark:text-blue-400">
                  <p><span className="font-semibold">Option A — Record all at once:</span> Click <span className="font-semibold">&ldquo;Record All for [Month]&rdquo;</span> button above the table. Select the month, review amounts, then confirm. All checked templates create expense records in one click.</p>
                  <p><span className="font-semibold">Option B — Record one at a time:</span> Click the <span className="font-semibold">&ldquo;+ Add&rdquo;</span> button on any template row to create a single expense record for the currently selected month.</p>
                </div>
              </div>

              {/* Actions bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Button onClick={openRunMonthly} disabled={templates.length === 0}>
                    <CalendarCheck className="mr-2 h-4 w-4" />
                    Record All for {filterMonth !== "all" ? `${MONTHS[Number(filterMonth) - 1]} ${filterYear}` : "a Month…"}
                  </Button>
                  <Button variant="outline" onClick={openPayroll}>
                    <Users className="mr-2 h-4 w-4" />Run Payroll
                  </Button>
                </div>
                <Button variant="outline" onClick={openNewTemplate}><Plus className="mr-2 h-4 w-4" />New Template</Button>
              </div>

              {tplLoading ? (
                <div className="flex items-center justify-center h-32">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : templates.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center text-muted-foreground">
                    <Settings2 className="h-8 w-8 mx-auto mb-2 opacity-40" />
                    <p className="font-medium">No templates yet</p>
                    <p className="text-xs mt-1">Click "New Template" to create recurring expense entries.</p>
                  </CardContent>
                </Card>
              ) : (
                (() => {
                  // Group by category
                  const catGroups = new Map<string, DbTemplate[]>()
                  templates.forEach(t => {
                    const key = t.category?.name ?? "Uncategorized"
                    if (!catGroups.has(key)) catGroups.set(key, [])
                    catGroups.get(key)!.push(t)
                  })
                  return Array.from(catGroups.entries()).map(([catName, tpls]) => (
                    <Card key={catName}>
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="flex items-center gap-2 text-base">
                            <Settings2 className="h-4 w-4 text-muted-foreground" />
                            {catName}
                          </CardTitle>
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="text-xs">{tpls.length} template{tpls.length !== 1 ? "s" : ""}</Badge>
                            {tpls.some(t => t.amount) && (
                              <Badge variant="outline" className="text-xs text-red-600 border-red-200">
                                {formatCurrency(tpls.reduce((s, t) => s + Number(t.amount ?? 0), 0))} / mo
                              </Badge>
                            )}
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <div className="rounded-md border overflow-hidden">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="bg-muted/50 border-b">
                                <th className="text-left p-3 font-medium">Label</th>
                                <th className="text-left p-3 font-medium">Title</th>
                                <th className="text-right p-3 font-medium">Amount</th>
                                <th className="text-left p-3 font-medium">Group</th>
                                <th className="text-left p-3 font-medium">Payment</th>
                                <th className="text-right p-3 font-medium">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {tpls.map(tpl => (
                                <tr key={tpl.id} className={cn("border-b last:border-0 hover:bg-muted/30 transition-colors", !tpl.is_active && "opacity-40")}>
                                  <td className="p-3">
                                    <span className="font-medium">{tpl.label}</span>
                                    {!tpl.is_active && <Badge variant="secondary" className="ml-2 text-[10px]">Inactive</Badge>}
                                  </td>
                                  <td className="p-3 text-xs text-muted-foreground max-w-[180px] truncate">{tpl.title}</td>
                                  <td className="p-3 text-right font-semibold text-red-600">
                                    {tpl.amount
                                      ? formatCurrency(Number(tpl.amount))
                                      : <span className="text-muted-foreground font-normal text-xs">—</span>
                                    }
                                  </td>
                                  <td className="p-3 text-xs text-muted-foreground">{tpl.template_group ?? "—"}</td>
                                  <td className="p-3 text-xs text-muted-foreground capitalize">
                                    {tpl.payment_method ? tpl.payment_method.replace(/_/g, " ") : "—"}
                                  </td>
                                  <td className="p-3">
                                    <div className="flex items-center gap-1 justify-end">
                                      {/* Add to Expenses */}
                                      <Button
                                        variant={tplAddedId === tpl.id ? "default" : "outline"}
                                        size="sm"
                                        className={cn("text-xs h-7 px-2 gap-1", tplAddedId === tpl.id && "bg-emerald-600 hover:bg-emerald-700 border-emerald-600")}
                                        disabled={tplAdding === tpl.id || !tpl.is_active}
                                        onClick={() => addTemplateToExpense(tpl)}
                                        title="Record this template as an expense for the selected month"
                                      >
                                        {tplAdding === tpl.id
                                          ? <Loader2 className="h-3 w-3 animate-spin" />
                                          : tplAddedId === tpl.id
                                            ? <span>✓ Added</span>
                                            : <><Plus className="h-3 w-3" />Add {filterMonth !== "all" ? MONTHS[Number(filterMonth) - 1] : ""}</>
                                        }
                                      </Button>
                                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { openEditTemplate(tpl) }}>
                                        <Edit2 className="h-3.5 w-3.5" />
                                      </Button>
                                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteTemplate(tpl.id)}>
                                        <Trash2 className="h-3.5 w-3.5 text-red-400" />
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                })()
              )}
            </TabsContent>
          </Tabs>
        </div>

      {/* Add / Edit Dialog */}
      <ExpenseFormDialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        isEdit={isEdit}
        form={form}
        setField={setField}
        formErrors={formErrors}
        templates={templates}
        tplLoading={tplLoading}
        usedTemplate={usedTemplate}
        applyTemplate={applyTemplate}
        categories={categories}
        saving={saving}
        onSubmit={handleSubmit}
        onManageTemplates={() => {
          setModalOpen(false)
          setActiveTab("templates")
        }}
        paymentMethods={PAYMENT_METHODS}
      />

      {/* Reject Reason Dialog */}
      <ExpenseRejectDialog
        rejectId={rejectId}
        onClose={() => setRejectId(null)}
        rejectNotes={rejectNotes}
        onRejectNotesChange={setRejectNotes}
        rejecting={rejecting}
        onSubmit={submitReject}
      />

      {/* ── Run Payroll Dialog ───────────────────────────────────────────── */}
      <PayrollGenerateDialog
        open={payrollOpen}
        onOpenChange={setPayrollOpen}
        payrollDate={payrollDate}
        setPayrollDate={setPayrollDate}
        payrollCatId={payrollCatId}
        setPayrollCatId={setPayrollCatId}
        categories={categories}
        payrollError={payrollError}
        staffLoading={staffLoading}
        staffList={staffList}
        staffSelected={staffSelected}
        setStaffSelected={setStaffSelected}
        staffAmounts={staffAmounts}
        setStaffAmounts={setStaffAmounts}
        staffRemarks={staffRemarks}
        setStaffRemarks={setStaffRemarks}
        toggleStaff={toggleStaff}
        payrollSaving={payrollSaving}
        onSubmit={submitPayroll}
      />

      {/* ── Template Form Dialog (standalone) ──────────────────────────── */}
      <ExpenseTemplateDialog
        open={tplFormOpen}
        onOpenChange={(open) => {
          setTplFormOpen(open)
          if (!open) setTplError(null)
        }}
        tplEditId={tplEditId}
        tplForm={tplForm}
        setTplForm={setTplForm}
        categories={categories}
        tplSaving={tplSaving}
        tplError={tplError}
        onSave={saveTemplate}
      />

      {/* ── Run Monthly Dialog ───────────────────────────────────────────── */}
      <RunMonthlyDialog
        open={runOpen}
        onOpenChange={setRunOpen}
        runMonth={runMonth}
        setRunMonth={setRunMonth}
        runYear={runYear}
        setRunYear={setRunYear}
        templates={templates}
        runSelected={runSelected}
        setRunSelected={setRunSelected}
        runAmounts={runAmounts}
        setRunAmounts={setRunAmounts}
        runError={runError}
        runSaving={runSaving}
        onSubmit={submitRunMonthly}
      />

      {/* ── PDF Preview Dialog ───────────────────────────────────────── */}
      <ExpensePdfPreviewDialog
        open={pdfPreviewOpen}
        onOpenChange={setPdfPreviewOpen}
        url={pdfPreviewUrl}
        name={pdfPreviewName}
      />
    </div>
  )
}

