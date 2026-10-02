import type { ExpenseRecord } from "@/lib/finance-api"

export const PAYROLL_REGEX = /salary|payroll|wage|stipend|allowance|bonus|compensation|personnel|remuneration|staff|employee|labor/i

export function checkIsPayrollGroup(groupName: string, items: ExpenseRecord[]): boolean {
  if (PAYROLL_REGEX.test(groupName)) return true
  return items.some((item) => {
    const text = `${item.title ?? ""} ${item.description ?? ""} ${item.notes ?? ""} ${item.vendor_name ?? ""} ${item.category?.name ?? ""}`
    if (PAYROLL_REGEX.test(text)) return true
    return !!(item.vendor_name && item.notes)
  })
}

export function deptPriority(name: string): number {
  if (/management|executive|leadership|admin|president|board/i.test(name)) return 0
  return 1
}

export function roleRank(pos?: string | null): number {
  const p = (pos ?? "").toLowerCase()
  if (/\b(ceo|coo|cfo|cto|president|chairman|director)\b/i.test(p)) return 0
  if (/\b(chief|head|lead|supervisor|manager)\b/i.test(p)) return 1
  if (/\b(senior|sr)\b/i.test(p)) return 2
  if (/\b(officer|specialist|creator|executive|coordinator|engineer|designer|developer)\b/i.test(p)) return 3
  if (/\b(junior|jr|assistant)\b/i.test(p)) return 4
  if (/\b(intern|trainee|apprentice|probation)\b/i.test(p)) return 5
  return 6
}

export type PayrollDeptSortMode = "payroll" | "asc" | "desc" | "total" | "custom"
export type PayrollStaffSortMode =
  | "payroll"
  | "role_asc"
  | "role_desc"
  | "name_asc"
  | "name_desc"
  | "amount_desc"
  | "amount_asc"
  | "date_desc"
  | "date_asc"
  | "pos_asc"
  | "pos_desc"
  | "id_asc"
  | "custom"

export function getSortedPayrollDepartments(
  records: ExpenseRecord[],
  deptSort: PayrollDeptSortMode,
  staffSort: PayrollStaffSortMode,
  customDeptOrder: string[] = [],
  customStaffOrder: Record<string, number[]> = {}
): { dept: string; members: ExpenseRecord[] }[] {
  const rawMap = new Map<string, ExpenseRecord[]>()
  records.forEach((r) => {
    const dept = r.vendor_name?.trim() || "General Department"
    if (!rawMap.has(dept)) rawMap.set(dept, [])
    rawMap.get(dept)!.push(r)
  })

  const depts = Array.from(rawMap.keys())
  if (deptSort === "custom" && customDeptOrder.length > 0) {
    depts.sort((a, b) => {
      const idxA = customDeptOrder.indexOf(a)
      const idxB = customDeptOrder.indexOf(b)
      if (idxA !== -1 && idxB !== -1) return idxA - idxB
      if (idxA !== -1) return -1
      if (idxB !== -1) return 1
      return a.localeCompare(b)
    })
  } else if (deptSort === "payroll") {
    depts.sort((a, b) => {
      const pa = deptPriority(a)
      const pb = deptPriority(b)
      if (pa !== pb) return pa - pb
      return a.localeCompare(b)
    })
  } else if (deptSort === "asc") {
    depts.sort((a, b) => a.localeCompare(b))
  } else if (deptSort === "desc") {
    depts.sort((a, b) => b.localeCompare(a))
  } else if (deptSort === "total") {
    depts.sort((a, b) => {
      const totA = (rawMap.get(a) ?? []).reduce((s, r) => s + Number(r.amount || 0), 0)
      const totB = (rawMap.get(b) ?? []).reduce((s, r) => s + Number(r.amount || 0), 0)
      return totB - totA
    })
  }

  return depts.map((dept) => {
    const members = [...(rawMap.get(dept) ?? [])]
    const customIds = customStaffOrder[dept]

    if (staffSort === "custom" && customIds && customIds.length > 0) {
      members.sort((a, b) => {
        const idxA = customIds.indexOf(a.id)
        const idxB = customIds.indexOf(b.id)
        if (idxA !== -1 && idxB !== -1) return idxA - idxB
        if (idxA !== -1) return -1
        if (idxB !== -1) return 1
        return a.id - b.id
      })
    } else if (staffSort === "payroll") {
      members.sort((a, b) => {
        const ra = roleRank(a.notes)
        const rb = roleRank(b.notes)
        if (ra !== rb) return ra - rb
        const amtDiff = Number(b.amount || 0) - Number(a.amount || 0)
        if (amtDiff !== 0) return amtDiff
        return String(a.title || "").localeCompare(String(b.title || ""))
      })
    } else if (staffSort === "role_asc") {
      members.sort((a, b) => {
        const ra = roleRank(a.notes)
        const rb = roleRank(b.notes)
        if (ra !== rb) return ra - rb
        return Number(b.amount || 0) - Number(a.amount || 0)
      })
    } else if (staffSort === "role_desc") {
      members.sort((a, b) => {
        const ra = roleRank(a.notes)
        const rb = roleRank(b.notes)
        if (ra !== rb) return rb - ra
        return Number(a.amount || 0) - Number(b.amount || 0)
      })
    } else if (staffSort === "pos_asc") {
      members.sort((a, b) => String(a.notes || "").localeCompare(String(b.notes || "")))
    } else if (staffSort === "pos_desc") {
      members.sort((a, b) => String(b.notes || "").localeCompare(String(a.notes || "")))
    } else if (staffSort === "name_asc") {
      members.sort((a, b) => String(a.title || "").localeCompare(String(b.title || "")))
    } else if (staffSort === "name_desc") {
      members.sort((a, b) => String(b.title || "").localeCompare(String(a.title || "")))
    } else if (staffSort === "amount_desc") {
      members.sort((a, b) => Number(b.amount || 0) - Number(a.amount || 0))
    } else if (staffSort === "amount_asc") {
      members.sort((a, b) => Number(a.amount || 0) - Number(b.amount || 0))
    } else if (staffSort === "date_desc") {
      members.sort((a, b) => new Date(b.expense_date || 0).getTime() - new Date(a.expense_date || 0).getTime())
    } else if (staffSort === "date_asc") {
      members.sort((a, b) => new Date(a.expense_date || 0).getTime() - new Date(b.expense_date || 0).getTime())
    } else if (staffSort === "id_asc") {
      members.sort((a, b) => a.id - b.id)
    }

    return { dept, members }
  })
}
