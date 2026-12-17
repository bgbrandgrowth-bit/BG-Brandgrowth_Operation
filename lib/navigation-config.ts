/**
 * navigation-config.ts
 *
 * Single source of truth for ALL app routes and their required permissions.
 * Used by:
 *  - components/layout/sidebar.tsx  (renders the nav)
 *  - components/auth/route-guard.tsx (enforces access globally)
 *
 * Rules:
 *  - `permissions: []` or omitted → route is accessible to all authenticated users
 *  - `permissions: ['a', 'b']` → user needs ANY ONE of those slugs to enter
 */

import {
  LayoutDashboard, Users, Target, Briefcase, Calendar,
  GraduationCap, UserCheck, BarChart3, Settings,
  FileText, DollarSign, CheckSquare, Sparkles, Image, ListChecks, Layers,
  Video, Network, ClipboardList, Megaphone, Trash2, Activity,
  Coins, KanbanSquare, Eye, AlertTriangle, Clock3, LayoutPanelTop, Clapperboard, Inbox,
  Code2, FolderOpen, FlaskConical, TrendingUp, TrendingDown, Receipt, CreditCard, Tag, Wallet,
  Bell, PieChart, History,
  Sliders, LayoutTemplate, FileCheck, ShieldCheck,
  LayoutGrid, BookOpen, CalendarDays, Globe,
} from "lucide-react"

export interface NavItem {
  title: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: string
  type?: "header"
  /** Any ONE of these permission slugs grants access. Omit = always visible (still requires auth). */
  permissions?: string[]
  children?: NavItem[]
}

export const navigation: NavItem[] = [
  {
    title: "Dashboard",
    href: "/",
    icon: LayoutDashboard,
    permissions: ["dashboard.view"],
  },
  {
    title: "My Day",
    href: "/work/myday",
    icon: Calendar,
    permissions: ["work.myday"],
  },
  // ── OPERATIONS ────────────────────────────────────────────────────────
  {
    title: "Organization",
    href: "/people",
    icon: UserCheck,
    permissions: ["attendance.view", "attendance.manage", "leave.view", "leave.create", "leave.approve", "holidays.manage", "people.reports.view"],
  },
  {
    title: "CRM",
    href: "/crm",
    icon: Target,
    permissions: [
      "crm.clients.view",
      "crm.clients.manage",
      "crm.leads.view",
      "crm.leads.manage",
      "crm.contracts.view",
      "crm.contracts.manage",
      "crm.billing.view",
      "crm.billing.manage",
      "crm.commission.view",
      "crm.commission.manage",
    ],
  },
  {
    title: "Contracts Manage",
    href: "/work/contracts",
    icon: Briefcase,
    permissions: ["work.contracts.view", "work.contracts.manage", "work.projects.view", "work.projects.manage"],
  },
  {
    title: "My Work",
    href: "/work/my-work",
    icon: ClipboardList,
    permissions: ["work.tasks.view", "work.tasks.create"],
  },
  {
    title: "Training",
    href: "/training",
    icon: GraduationCap,
    permissions: [],
  },
  // ── MANAGEMENT ────────────────────────────────────────────────────────
  {
    title: "Finance",
    href: "/finance",
    icon: Wallet,
    permissions: [
      "finance.dashboard.view",
      "finance.income.view",
      "finance.expense.view",
      "finance.receivables.view",
      "finance.payables.view",
      "finance.categories.manage",
      "finance.reports.view",
    ],
  },
  {
    title: "Reports",
    href: "/reports",
    icon: BarChart3,
    permissions: ["reports.view", "reports.team.view", "reports.ops.view", "reports.director.view"],
  },
  {
    title: "Admin",
    href: "/admin",
    icon: Settings,
    permissions: ["users.view", "admin.roles.view", "admin.contracts.view", "users.department"],
  },
]

export interface AdminCategory {
  id: string
  title: string
  shortTitle: string
  icon: React.ComponentType<{ className?: string }>
  defaultHref: string
  permissions: string[]
  items: NavItem[]
}

export const adminCategories: AdminCategory[] = [
  {
    id: "overview",
    title: "Overview",
    shortTitle: "Overview",
    icon: LayoutDashboard,
    defaultHref: "/admin",
    permissions: ["users.view", "admin.roles.view", "admin.contracts.view", "users.department"],
    items: [],
  },
  {
    id: "people",
    title: "People & Access",
    shortTitle: "People",
    icon: Users,
    defaultHref: "/admin/users",
    permissions: ["users.view", "users.department", "admin.roles.view", "users.roles", "admin.contracts.view"],
    items: [
      { title: "Users & Teams", href: "/admin/users", icon: Users, permissions: ["users.view", "users.department"] },
      { title: "Roles & Permissions", href: "/admin/roles", icon: CheckSquare, permissions: ["admin.roles.view", "users.roles"] },
      { title: "Staff Contracts", href: "/admin/contracts", icon: FileText, permissions: ["admin.contracts.view", "admin.contracts.manage"] },
    ],
  },
  {
    id: "services",
    title: "Services & Pricing",
    shortTitle: "Services",
    icon: Layers,
    defaultHref: "/admin/services",
    permissions: ["admin.services.view", "admin.services.manage"],
    items: [
      { title: "Service Catalog", href: "/admin/services", icon: FileText, permissions: ["admin.services.view"] },
      { title: "Credit Catalogue", href: "/admin/credit-catalogue", icon: Coins, permissions: ["admin.services.view", "admin.services.manage"] },
      { title: "Categories", href: "/admin/services/categories", icon: Layers, permissions: ["admin.services.view"] },
      { title: "Request Fields", href: "/admin/services/request-fields", icon: Sliders, permissions: ["admin.services.view"] },
      { title: "Deliverables", href: "/admin/services/deliverable-templates", icon: LayoutTemplate, permissions: ["admin.services.view"] },
      { title: "Quotations", href: "/admin/services/quotations", icon: FileCheck, permissions: ["admin.services.view"] },
    ],
  },
  {
    id: "workflows",
    title: "Workflows",
    shortTitle: "Workflows",
    icon: Bell,
    defaultHref: "/admin/notifications",
    permissions: ["admin.notifications.view", "admin.reminders.view", "admin.templates.view"],
    items: [
      { title: "Notification Center", href: "/admin/notifications", icon: Bell, permissions: ["admin.notifications.view", "admin.notifications.manage"] },
      { title: "Reminders & SLA", href: "/admin/reminders", icon: Megaphone, permissions: ["admin.reminders.view", "admin.reminders.manage"] },
      { title: "Templates & Schedule", href: "/admin/templates", icon: ClipboardList, permissions: ["admin.templates.view", "admin.templates.manage"] },
    ],
  },
  {
    id: "governance",
    title: "Governance",
    shortTitle: "Governance",
    icon: History,
    defaultHref: "/admin/audit",
    permissions: ["admin.audit.view", "admin.knowledge.view"],
    items: [
      { title: "Security & Audit Logs", href: "/admin/audit", icon: History, permissions: ["admin.audit.view"] },
      { title: "Knowledge Share KPI", href: "/admin/knowledge-settings", icon: GraduationCap, permissions: ["admin.knowledge.view", "admin.knowledge.manage"] },
    ],
  },
  {
    id: "recycle-bin",
    title: "Recycle Bin",
    shortTitle: "Bin",
    icon: Trash2,
    defaultHref: "/admin/recycle-bin",
    permissions: ["work.recycle-bin"],
    items: [
      { title: "Recycle Bin", href: "/admin/recycle-bin", icon: Trash2, permissions: ["work.recycle-bin"] },
    ],
  },
]

export const adminTopNavigation: NavItem[] = [
  { title: "Overview",             href: "/admin",                    icon: LayoutDashboard, permissions: ["users.view", "admin.roles.view", "admin.contracts.view", "users.department"] },
  { title: "Users & Teams",        href: "/admin/users",              icon: Users,           permissions: ["users.view", "users.department"] },
  { title: "Roles & Permissions",  href: "/admin/roles",              icon: CheckSquare,     permissions: ["admin.roles.view", "users.roles"] },
  { title: "Contracts",            href: "/admin/contracts",          icon: FileText,        permissions: ["admin.contracts.view", "admin.contracts.manage"] },
  { title: "Services",             href: "/admin/services",           icon: Layers,          permissions: ["admin.services.view", "admin.services.manage"] },
  { title: "Credit Catalogue",     href: "/admin/credit-catalogue",   icon: Coins,           permissions: ["admin.services.view", "admin.services.manage"] },
  { title: "Templates & Schedule", href: "/admin/templates",          icon: ClipboardList,   permissions: ["admin.templates.view", "admin.templates.manage"] },
  { title: "Reminders",            href: "/admin/reminders",          icon: Megaphone,       permissions: ["admin.reminders.view", "admin.reminders.manage"] },
  { title: "Notifications",        href: "/admin/notifications",      icon: Bell,            permissions: ["admin.notifications.view", "admin.notifications.manage"] },
  { title: "Knowledge Share KPI",  href: "/admin/knowledge-settings", icon: GraduationCap,    permissions: ["admin.knowledge.view", "admin.knowledge.manage"] },
  { title: "Audit Log",            href: "/admin/audit",              icon: History,         permissions: ["admin.audit.view"] },
  { title: "Recycle Bin",          href: "/admin/recycle-bin",        icon: Trash2,           permissions: ["work.recycle-bin"] },
]

export const reportsTopNavigation: NavItem[] = [
  { title: "Reports Hub",            href: "/reports",                      icon: BarChart3,     permissions: ["reports.view"] },
  { title: "Operations Analytics",   href: "/reports/operations",           icon: Activity,      permissions: ["reports.view"] },
  { title: "Daily To-Do Report",     href: "/reports/daily-tasks",          icon: CheckSquare,   permissions: ["reports.view", "reports.export"] },
  { title: "Deliverable Detail",     href: "/reports/deliverable-detail",   icon: Layers,        permissions: ["reports.view"] },
  { title: "Attendance Report",      href: "/people/reports",               icon: UserCheck,     permissions: ["people.reports.view", "people.reports.export"] },
  { title: "Weekly Staff Report",    href: "/reports/weekly-staff",         icon: ClipboardList, permissions: ["reports.view"] },
  { title: "Weekly Team Report",     href: "/reports/weekly-team",          icon: Users,         permissions: ["reports.team.view"] },
  { title: "Monthly Staff Report",   href: "/reports/monthly-staff",        icon: UserCheck,     permissions: ["reports.view"] },
  { title: "Monthly Ops Report",     href: "/reports/monthly-ops",          icon: BarChart3,     permissions: ["reports.ops.view"] },
  { title: "Director Report",        href: "/reports/director",             icon: TrendingUp,    permissions: ["reports.director.view"] },
  { title: "Monthly Digital Client Report", href: "/reports/monthly-client", icon: Globe,         permissions: ["reports.view"] },
  { title: "Contract Utilization",   href: "/reports/contract-utilization", icon: PieChart,      permissions: ["reports.view"] },
  { title: "Missing Data Alerts",    href: "/reports/missing-data-alerts",  icon: AlertTriangle, permissions: ["reports.view"] },
]

export const financeTopNavigation: NavItem[] = [
  { title: "Finance Dashboard",      href: "/finance/dashboard",            icon: BarChart3,     permissions: ["finance.dashboard.view"] },
  { title: "Income Records",         href: "/finance/income",               icon: TrendingUp,   permissions: ["finance.income.view"] },
  { title: "Accounts Receivable",    href: "/finance/receivables",          icon: Receipt,      permissions: ["finance.receivables.view"] },
  { title: "Expense Logs",           href: "/finance/expenses",             icon: TrendingDown, permissions: ["finance.expense.view"] },
  { title: "Accounts Payable",       href: "/finance/payables",             icon: CreditCard,   permissions: ["finance.payables.view"] },
  { title: "Payroll Register",       href: "/finance/payroll",              icon: Clock3,       permissions: ["finance.expense.view"] },
  { title: "Financial Reports",      href: "/finance/reports",              icon: FileText,     permissions: ["finance.reports.view"] },
  { title: "Monthly Closing",        href: "/finance/reports/monthly",      icon: Calendar,     permissions: ["finance.reports.view"] },
  { title: "Chart of Accounts",      href: "/finance/categories",           icon: Tag,          permissions: ["finance.categories.manage"] },
]

export const crmTopNavigation: NavItem[] = [
  { title: "CRM Hub",          href: "/crm",            icon: Target,     permissions: ["crm.clients.view", "crm.leads.view", "crm.contracts.view", "crm.billing.view", "crm.commission.view"] },
  { title: "Clients",          href: "/crm/clients",    icon: Users,      permissions: ["crm.clients.view", "crm.clients.manage"] },
  { title: "Leads Pipeline",   href: "/crm/leads",      icon: Target,     permissions: ["crm.leads.view", "crm.leads.manage"] },
  { title: "Contracts",        href: "/crm/contracts",  icon: FileText,   permissions: ["crm.contracts.view", "crm.contracts.manage"] },
  { title: "Billing",          href: "/crm/billing",    icon: DollarSign, permissions: ["crm.billing.view", "crm.billing.manage"] },
  { title: "Commission",       href: "/crm/commission", icon: DollarSign, permissions: ["crm.commission.view", "crm.commission.manage"] },
]

export const contractsTopNavigation: NavItem[] = [
  { title: "Contracts Overview",     href: "/work/contracts",              icon: Briefcase,     permissions: ["work.contracts.view", "work.contracts.manage", "work.projects.view"] },
  { title: "Deliverables",           href: "/work/contracts/deliverables", icon: Layers,        permissions: ["work.contracts.view", "work.deliver.view", "work.deliver.manage"] },
  { title: "Task Board",             href: "/work/contracts/task-board",   icon: KanbanSquare,  permissions: ["work.contracts.view", "work.tasks.view", "work.tasks.manage"] },
  { title: "Client Inbox",           href: "/work/contracts/inbox",        icon: Inbox,         permissions: ["work.contracts.view", "work.inbox.view", "work.inbox.manage"] },
  { title: "Activity & Logs",        href: "/work/contracts/activity",     icon: Clock3,        permissions: ["work.contracts.view", "work.contracts.manage"] },
]

export const peopleTopNavigation: NavItem[] = [
  { title: "Organization Hub",  href: "/people",                     icon: LayoutGrid,    permissions: ["attendance.view", "leave.view", "people.reports.view"] },
  { title: "Daily Attendance",  href: "/people/attendance",          icon: Clock3,        permissions: ["attendance.view"] },
  { title: "Leave Requests",    href: "/people/leave",               icon: CalendarDays,  permissions: ["leave.view"] },
  { title: "Holiday Calendar",  href: "/people/holidays",            icon: Calendar,      permissions: [] },
  { title: "Monthly Register",  href: "/people/reports",             icon: ClipboardList, permissions: ["attendance.view", "people.reports.view"] },
  { title: "Employee Report",   href: "/people/reports/employee",    icon: UserCheck,     permissions: ["attendance.view", "people.reports.view"] },
  { title: "Department Report", href: "/people/reports/department",  icon: BarChart3,     permissions: ["attendance.view", "people.reports.view"] },
]

export const trainingTopNavigation: NavItem[] = [
  { title: "Training Hub",        href: "/training",            icon: LayoutGrid,    permissions: ["training.view"] },
  { title: "Programs & Courses",  href: "/training/programs",   icon: GraduationCap, permissions: ["training.view", "training.manage"] },
  { title: "Consulting Sessions", href: "/training/consulting", icon: Users,         permissions: ["training.consulting.view", "training.consulting.manage", "training.view"] },
  { title: "Knowledge Share",     href: "/training/knowledge",  icon: FileText,      permissions: ["training.view", "training.knowledge.share"] },
]

/** Direct/auxiliary routes not exposed in main sidebar dropdowns but fully protected by RBAC */
export const auxiliaryWorkRoutes: NavItem[] = [
  { title: "Task Board",      href: "/work/contracts/task-board",      icon: ListChecks, permissions: ["work.tasks.view", "work.tasks.manage"] },
  { title: "Task Management", href: "/work/contracts/task-management", icon: ListChecks, permissions: ["work.tasks.view", "work.tasks.manage"] },
  { title: "Deliverables Legacy", href: "/work/deliverables",          icon: Layers,     permissions: ["work.contracts.view", "work.deliver.view"] },
]

/** Flatten the nav tree into a map of  { href → permissions[] } */
export function buildRoutePermissionMap(
  items: NavItem[],
  map: Map<string, string[]> = new Map()
): Map<string, string[]> {
  for (const item of items) {
    if (item.type !== "header" && item.href && !item.href.startsWith("#")) {
      map.set(item.href, item.permissions ?? [])
    }
    if (item.children) {
      buildRoutePermissionMap(item.children, map)
    }
  }
  return map
}

export const ROUTE_PERMISSION_MAP = buildRoutePermissionMap([
  ...navigation,
  ...crmTopNavigation,
  ...contractsTopNavigation,
  ...adminTopNavigation,
  ...reportsTopNavigation,
  ...financeTopNavigation,
  ...peopleTopNavigation,
  ...trainingTopNavigation,
  ...auxiliaryWorkRoutes,
])

