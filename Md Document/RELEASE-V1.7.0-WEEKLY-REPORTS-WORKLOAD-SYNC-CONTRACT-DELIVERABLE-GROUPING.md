# Release Mark: v1.7.0 - Weekly Reports Workload Sync, Deliverable Grouping & PPTX Exporters

| Attribute | Details |
| :--- | :--- |
| **Document ID** | `RELEASE-V1.7.0-WEEKLY-REPORTS-AND-DELIVERABLE-GROUPING` |
| **Version** | `v1.7.0` |
| **Status** | `ACTIVE` |
| **Last Updated** | `2026-10-08` |
| **Author / Agent** | `Antigravity AI Agent` |
| **Target Scope** | `Full Stack (Frontend Next.js, Backend Laravel, Service Launchers)` |
| **Direct References**| `[DOCS-README.md](./DOCS-README.md)`, `[IMPLEMENTATION_CHANGELOG.md](../IMPLEMENTATION_CHANGELOG.md)` |

---

## 1. Executive Summary

Release `v1.7.0` establishes critical operational synchronizations across reporting metrics, contracts and deliverables management, automation scripts, and deployment infrastructure:
1. **Weekly Team & Staff Reports Workload Synchronization**: Corrects workload calculation so tasks are strictly scoped to deliverables due in the chosen week, eliminating cross-week deliverable leakage and secondary assignee duplication.
2. **Automated PowerPoint (PPTX) Generation Suite**: Introduces dedicated server/CLI runners (`bin/export-weekly-report-pptx.js`, `bin/export-weekly-team-pptx.js`, `lib/weekly-report-pptx.ts`) alongside browser-based PPTX export (`lib/export-pptx.ts`).
3. **Contract Deliverables & Inbox Workflow Refactoring**: Upgrades deliverable bundle grouping, normalizes request inbox triage (`WorkStatus.php`), enhances side panels (`ContractSidePanel.tsx`, `ContractsOverviewDashboard.tsx`), and improves milestone tracking.
4. **Operations & Service Scripts**: Adds Windows service restart automation (`Restart Frontend Service.cmd`) and studio script dialog tools.

---

## 2. Core Changes Breakdown

### 2.1 Reports & Workload Analytics
- **Backend Task-to-Deliverable Scoping**:
  - [WeeklyTeamReportController.php](file:///d:/1.Production/4.BG_Operation_APP_V1/backend/app/Http/Controllers/Api/Reports/WeeklyTeamReportController.php): Tasks scoped strictly to deliverables due within the selected weekly window. Discarded duplicate assignee pivot counts.
  - [WeeklyStaffReportController.php](file:///d:/1.Production/4.BG_Operation_APP_V1/backend/app/Http/Controllers/Api/Reports/WeeklyStaffReportController.php): Synchronized individual staff reports with deliverable workload.
- **Frontend Weekly Dashboard Views**:
  - [weekly-team/page.tsx](file:///d:/1.Production/4.BG_Operation_APP_V1/app/(dashboard)/reports/weekly-team/page.tsx): Updated KPI widgets and member workload distribution.
  - [weekly-staff/page.tsx](file:///d:/1.Production/4.BG_Operation_APP_V1/app/(dashboard)/reports/weekly-staff/page.tsx): Synchronized task list and KPI statistics.
- **PowerPoint (PPTX) Automation**:
  - [bin/export-weekly-report-pptx.js](file:///d:/1.Production/4.BG_Operation_APP_V1/bin/export-weekly-report-pptx.js) & [bin/export-weekly-team-pptx.js](file:///d:/1.Production/4.BG_Operation_APP_V1/bin/export-weekly-team-pptx.js)
  - [lib/weekly-report-pptx.ts](file:///d:/1.Production/4.BG_Operation_APP_V1/lib/weekly-report-pptx.ts) & [lib/export-pptx.ts](file:///d:/1.Production/4.BG_Operation_APP_V1/lib/export-pptx.ts)

### 2.2 Work & Contracts Hub
- **Deliverable Grouping & Bundles**:
  - [ProductionController.php](file:///d:/1.Production/4.BG_Operation_APP_V1/backend/app/Http/Controllers/Api/Work/ProductionController.php): Overhauled deliverable bundle and formatting endpoints.
  - [DeliverableController.php](file:///d:/1.Production/4.BG_Operation_APP_V1/backend/app/Http/Controllers/Api/Work/DeliverableController.php) & [MilestoneController.php](file:///d:/1.Production/4.BG_Operation_APP_V1/backend/app/Http/Controllers/Api/Work/MilestoneController.php)
  - [WorkStatus.php](file:///d:/1.Production/4.BG_Operation_APP_V1/backend/app/Support/WorkStatus.php): Normalizes request inbox and work status lifecycles.
- **Interactive UI Components**:
  - [ContractSidePanel.tsx](file:///d:/1.Production/4.BG_Operation_APP_V1/components/work/ContractSidePanel.tsx)
  - [ContractsOverviewDashboard.tsx](file:///d:/1.Production/4.BG_Operation_APP_V1/components/work/ContractsOverviewDashboard.tsx)
  - [InboxDetailSidePanel.tsx](file:///d:/1.Production/4.BG_Operation_APP_V1/components/work/InboxDetailSidePanel.tsx)
  - [MilestoneTracker.tsx](file:///d:/1.Production/4.BG_Operation_APP_V1/components/work/MilestoneTracker.tsx)

### 2.3 Operations, Training & Service Management
- [Restart Frontend Service.cmd](file:///d:/1.Production/4.BG_Operation_APP_V1/Restart%20Frontend%20Service.cmd): Portable batch tool to restart frontend background Windows service.
- [Training & Knowledge Share](file:///d:/1.Production/4.BG_Operation_APP_V1/app/(dashboard)/training/knowledge-share/page.tsx): Updated training sub-routes and navigation headers.

---

## 3. Inventory of Modified & New Files

| Path | Action | Description |
| :--- | :--- | :--- |
| [`Restart Frontend Service.cmd`](file:///d:/1.Production/4.BG_Operation_APP_V1/Restart%20Frontend%20Service.cmd) | Created | Quick launcher to cycle frontend Windows service |
| [`bin/export-weekly-report-pptx.js`](file:///d:/1.Production/4.BG_Operation_APP_V1/bin/export-weekly-report-pptx.js) | Created | CLI automation for weekly report PPTX generation |
| [`bin/export-weekly-team-pptx.js`](file:///d:/1.Production/4.BG_Operation_APP_V1/bin/export-weekly-team-pptx.js) | Created | CLI automation for weekly team PPTX presentation |
| [`lib/weekly-report-pptx.ts`](file:///d:/1.Production/4.BG_Operation_APP_V1/lib/weekly-report-pptx.ts) | Created | Presentation layout engine for weekly reports |
| [`lib/ops-strategy-api.ts`](file:///d:/1.Production/4.BG_Operation_APP_V1/lib/ops-strategy-api.ts) | Created | Strategy and operations metrics API client |
| [`backend/app/Http/Controllers/Api/Reports/WeeklyTeamReportController.php`](file:///d:/1.Production/4.BG_Operation_APP_V1/backend/app/Http/Controllers/Api/Reports/WeeklyTeamReportController.php) | Updated | Workload scoping and assignee deduplication |
| [`backend/app/Http/Controllers/Api/Reports/WeeklyStaffReportController.php`](file:///d:/1.Production/4.BG_Operation_APP_V1/backend/app/Http/Controllers/Api/Reports/WeeklyStaffReportController.php) | Updated | Staff workload scoping |
| [`backend/app/Http/Controllers/Api/Work/ProductionController.php`](file:///d:/1.Production/4.BG_Operation_APP_V1/backend/app/Http/Controllers/Api/Work/ProductionController.php) | Updated | Deliverables bundles, request inbox triage & status clearing |
| [`backend/app/Support/WorkStatus.php`](file:///d:/1.Production/4.BG_Operation_APP_V1/backend/app/Support/WorkStatus.php) | Updated | Central work & inbox status mapping |
| [`package.json`](file:///d:/1.Production/4.BG_Operation_APP_V1/package.json) & [`lib/config.ts`](file:///d:/1.Production/4.BG_Operation_APP_V1/lib/config.ts) | Updated | Version bumped to `v1.7.0` |

---

## 4. Verification

- Production build compiled successfully (`next build`).
- Frontend service verified and restarted via `Restart Frontend Service.cmd`.
- Git repository synced with local mirror in `D:\4.GIT\4.BG_Operation_APP_V1`.
