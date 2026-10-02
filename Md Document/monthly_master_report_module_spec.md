# Monthly Master Report Module Specification

## 1. Purpose

Build a **Monthly Master Report** module inside the existing company management system.

This module must **not** be a standalone system and must **not** duplicate existing CRM, Finance, HR, Operations, Content, or Project logic.

Its job is to:
- read data from existing modules and database tables
- calculate monthly KPIs
- generate a draft report for a selected month
- allow manual additions for incomplete or unstructured departments
- save a monthly snapshot so past reports remain unchanged even if source data changes later
- support management review and final approval

---

## 2. Main Objective

Create **one monthly company report** that combines all major business areas in a management-friendly format.

The monthly report must include:
- Executive Summary
- Operations & Delivery
- Finance
- CRM & Sales
- People & Performance
- Content & Studio
- Risks & Issues
- Next Month Action Plan

The module must support:
- automatic KPI aggregation from existing modules
- manual notes and summaries by managers
- partial and unstructured sections
- comparison with previous month
- export-ready layout for future PDF generation

---

## 3. Core Principles

### 3.1 Reuse Existing Modules
The reporting module must pull and summarize data from the current system instead of rebuilding logic.

### 3.2 Snapshot-Based Reporting
Every generated monthly report must be saved as a snapshot.

Reason:
- if live source data changes later
- the report for that month must remain historically correct

### 3.3 Auto + Manual Hybrid
Not all departments are fully structured yet.

So every section must support both:
- **Auto mode**: KPI values from database and existing modules
- **Manual mode**: manager adds summary, notes, issues, risks, explanations, and action items

### 3.4 Modular and Expandable
The report must support:
- fixed core sections
- optional custom sections
- section states like draft, partial, not structured yet
- adding future departments without redesigning the whole system

### 3.5 Management-Focused, Not Raw Data Dump
The monthly report must show:
- KPI summary
- changes from previous month
- main issues
- actions required
- management decisions

It must not become a raw log page with every transaction or every task row.

---

## 4. Scope of the Monthly Report Module

### 4.1 In Scope
- monthly report generation by month/year
- KPI aggregation from existing modules
- manual section editing
- draft/review/final workflow
- section-level status
- custom section support
- compare with previous month
- export-ready presentation structure
- role-based access and approval flow

### 4.2 Out of Scope
- rebuilding CRM
- rebuilding HR
- rebuilding Finance module
- duplicating task or project systems
- editing source operational records from the report module
- full accounting replacement

---

## 5. Existing Modules as Data Sources

The module should read from existing system modules such as:
- Projects
- Tasks
- Deliverables
- Users / Employees
- Attendance
- Leave
- CRM Leads
- Deals / Contracts
- Invoices
- Payments
- Expenses
- Clients
- Content Jobs / Production
- Content Assets / Analytics
- Departments
- Roles / Permissions

> Replace the above module names with your real system names during implementation.

For each module, identify:
- main tables
- main date fields
- status fields
- department relation
- owner/user relation
- client relation
- financial relation if any

---

## 6. Recommended Section Structure

## 6.1 Core Fixed Sections
These should always exist in the monthly report:
- Executive Summary
- Operations & Delivery
- Finance
- People & Performance
- Risks & Issues
- Next Month Action Plan

## 6.2 Optional Expandable Sections
These can be enabled now or later:
- CRM & Sales
n- Content & Studio
- Marketing Campaign Results
- Client Success
- IT / Development
- AI / Automation
- Procurement / Equipment
- Knowledge Sharing / Training
- Special Projects
- Custom Department Report

> Note: fix typo if needed during implementation. The intended section is **Content & Studio**.

---

## 7. Section Status Logic

Each report section must support a status.

Recommended statuses:
- `draft`
- `active`
- `partial`
- `not_structured`
- `final`
- `archived`

### Meaning
- **draft**: section exists but not yet reviewed
- **active**: section is structured and reporting is working normally
- **partial**: some data exists but not complete
- **not_structured**: department/process exists in reality but system logic is not ready yet
- **final**: report section approved for the month
- **archived**: no longer used

---

## 8. Recommended Monthly Report Workflow

### Step 1: Select Reporting Period
User chooses:
- month
- year

### Step 2: Generate Draft Report
System:
- creates report record
- pulls source data from existing modules
- calculates KPIs
- builds default sections
- stores snapshot data

### Step 3: Review by Manager
Manager can:
- edit summaries
- add manual comments
- mark partial sections
- add risks
- add action items
- add custom sections

### Step 4: Department Validation
Optional department heads or managers review their own sections.

### Step 5: Director Approval
Director or authorized approver finalizes the monthly report.

### Step 6: Lock / Archive Snapshot
Final report is saved and should not change from later source-record edits.

---

## 9. Recommended Approval Workflow

Suggested report lifecycle:
- `draft`
- `under_review`
- `needs_revision`
- `approved`
- `finalized`
- `archived`

### Permissions by Role
Example:
- staff: view only assigned sections if allowed
- manager: generate draft, edit summaries, add notes
- department head: review own section
- director: approve/finalize
- admin: full access

---

## 10. Monthly Report Page Structure

## 10.1 Main Monthly Report Page

### Header Area
Show:
- month selector
- year selector
- generate report button
- compare previous month button
- export button placeholder
- report status badge
- last generated timestamp
- generated by user

### Executive KPI Row
Top cards showing a few critical KPIs only, for example:
- Revenue
- Expenses
- Gross Profit
- Active Clients
- Task Completion Rate
- On-Time Delivery Rate
- Attendance Rate
- Content Output

### Executive Summary Panel
Include:
- overall health status
- summary paragraph
- top 3 wins
- top 3 issues
- decisions needed
- next month focus

### Department Section Grid
Each section as a clickable card:
- section title
- status badge
- short summary
- 3–5 KPI highlights
- missing data badge if partial
- click to open detail page/drawer
- action menu for edit/configure

### Bottom Area
Include:
- consolidated risks & issues
- action register
- decisions required from management
- next month priorities

---

## 10.2 Section Detail Page / Drawer
Each section should have a deeper detail view.

### Common layout
- section title and status
- summary note
- KPI cards
- trend comparison with previous month
- charts placeholder
- issues list
- recommendations
- action items
- manual notes
- data completeness warning if partial

---

## 11. Section-by-Section Content Recommendation

## 11.1 Executive Summary
Purpose: show overall month in one quick view.

Recommended fields:
- overall_status
- executive_summary
- top_achievements
- top_issues
- decisions_needed
- next_month_focus

---

## 11.2 Operations & Delivery
Suggested KPIs:
- total tasks planned
- total tasks completed
- overdue tasks
- task completion rate
- active projects
- delayed projects
- on-time delivery rate
- SLA compliance rate
- workload utilization rate
- bottleneck count

Manual notes:
- delivery blockers
- staffing/capacity issues
- recurring workflow failures

---

## 11.3 Finance
Suggested KPIs:
- total invoiced
- total collected
- unpaid invoices amount
- total expenses
- payroll total
- commission total
- gross profit
- net profit
- recurring revenue
- one-time revenue
- top client by revenue
- lowest margin client

Finance detail areas:
- revenue breakdown by client
- revenue breakdown by service category
- receivables aging summary
- cost breakdown
- profitability summary
- finance risks affecting cash flow

Manual notes:
- unusual finance events
- delayed collections
- high cost drivers
- actions needed from management

---

## 11.4 CRM & Sales
Suggested KPIs:
- new leads
- qualified leads
- proposals sent
- deals won
- deals lost
- close rate
- pipeline value
- average deal size
- lead-to-close cycle time

Manual notes:
- sales bottlenecks
- weak lead sources
- conversion issues
- next-month sales focus

---

## 11.5 People & Performance
Suggested KPIs:
- total staff count
- attendance rate
- lateness count
- absence count
- leave days used
- productivity score
- high-performing staff count
- at-risk staff count
- training completion rate
- knowledge-share completion rate

Manual notes:
- discipline issues
- staffing gaps
- performance risks
- coaching needs

---

## 11.6 Content & Studio
Suggested KPIs:
- total assets produced
- total videos produced
- total designs produced
- total photo outputs
- average turnaround time
- revision rate
- on-time content publishing rate
- best-performing asset
- lowest-performing asset
- production bottleneck by stage

Manual notes:
- scripting issues
- filming capacity issues
- editing delays
- content quality concerns

---

## 11.7 Risks & Issues
Suggested structure:
- issue title
- severity
- affected section
- impact
- owner
- due date
- status
- mitigation plan

---

## 11.8 Next Month Action Plan
Suggested structure:
- action title
- description
- section
- owner
- priority
- due date
- expected KPI impact
- status

---

## 12. Data Strategy

## 12.1 Source Mapping Layer
Do not query everything directly in controllers.

Create a mapping between report sections and source modules.

Example:
- Operations & Delivery → tasks, deliverables, projects
- Finance → invoices, payments, expenses, payroll, commissions
- CRM & Sales → leads, deals, proposals, contracts
- People & Performance → users, attendance, leave, performance logs
- Content & Studio → content_jobs, production records, asset analytics

---

## 12.2 KPI Definition Layer
Each KPI should be configurable and linked to a source.

Each KPI definition should include:
- section_key
- kpi_key
- kpi_name
- source_module
- source_table
- date_field
- aggregation_type
- query_rule_json
- display_format
- target_rule_json
- status_rule_json
- is_active

Examples:

### Example KPI: Task Completion Rate
- section: operations
- source: tasks
- date field: completed_at
- formula: completed tasks / total assigned tasks in selected month
- display: percentage

### Example KPI: Revenue Collected
- section: finance
- source: payments
- date field: paid_at
- formula: sum(payment amount) in selected month
- display: currency

### Example KPI: Attendance Rate
- section: people
- source: attendance
- date field: attendance_date
- formula: present days / expected work days
- display: percentage

---

## 12.3 Snapshot Rule
When generating the monthly report:
- resolve all KPIs
- store computed values in report snapshot tables
- store manual text fields inside the report record

Do not depend only on live source queries during display of historical reports.

---

## 13. Database Design

## 13.1 monthly_reports
```sql
id
month
year
title
overall_status
executive_summary
decisions_needed
next_month_focus
generated_at
generated_by
approved_by
approved_at
created_at
updated_at
```

### Purpose
Stores one report header record per month.

---

## 13.2 monthly_report_sections
```sql
id
monthly_report_id
section_key
title
status
display_order
is_manual
summary
highlights_json
issues_json
recommendations_json
created_at
updated_at
```

### Purpose
Stores each section in the monthly report.

---

## 13.3 monthly_report_kpis
```sql
id
monthly_report_section_id
kpi_key
kpi_name
value
previous_value
delta_value
unit
target_value
status
meta_json
created_at
updated_at
```

### Purpose
Stores snapshot KPI values for each report section.

---

## 13.4 monthly_report_actions
```sql
id
monthly_report_id
monthly_report_section_id
title
description
priority
owner_id
due_date
status
created_at
updated_at
```

### Purpose
Stores action items and management follow-ups.

---

## 13.5 report_section_templates
```sql
id
section_key
title
icon
default_display_order
is_required
is_active
created_at
updated_at
```

### Purpose
Defines available section templates.

---

## 13.6 report_kpi_definitions
```sql
id
section_key
kpi_key
kpi_name
source_module
source_table
date_field
aggregation_type
query_rule_json
display_format
target_rule_json
status_rule_json
is_active
created_at
updated_at
```

### Purpose
Defines reusable KPI metadata and source mapping.

---

## 13.7 Optional: monthly_report_section_comments
```sql
id
monthly_report_section_id
user_id
comment
created_at
updated_at
```

### Purpose
Stores section review comments.

---

## 14. Suggested Relationships

- monthly_reports hasMany monthly_report_sections
- monthly_report_sections belongsTo monthly_reports
- monthly_report_sections hasMany monthly_report_kpis
- monthly_report_kpis belongsTo monthly_report_sections
- monthly_reports hasMany monthly_report_actions
- monthly_report_actions belongsTo monthly_reports
- monthly_report_actions belongsTo monthly_report_sections
- report_section_templates define available sections
- report_kpi_definitions define how KPIs are resolved

---

## 15. Laravel Module / File Structure Suggestion

```text
app/
  Domain/
    Reports/
      Controllers/
        MonthlyReportController.php
        MonthlyReportGenerationController.php
        MonthlyReportSectionController.php
        MonthlyReportApprovalController.php
      Models/
        MonthlyReport.php
        MonthlyReportSection.php
        MonthlyReportKpi.php
        MonthlyReportAction.php
        ReportSectionTemplate.php
        ReportKpiDefinition.php
      Services/
        MonthlyReportService.php
        MonthlyReportGenerationService.php
        SectionAggregatorService.php
        KPIResolverService.php
        ReportComparisonService.php
      Repositories/
        MonthlyReportRepository.php
        Source/
          TaskMetricsRepository.php
          FinanceMetricsRepository.php
          CrmMetricsRepository.php
          PeopleMetricsRepository.php
          ContentMetricsRepository.php
      DTOs/
        MonthlyReportData.php
        MonthlySectionData.php
        KPIResultData.php
      Requests/
        GenerateMonthlyReportRequest.php
        UpdateMonthlyReportSectionRequest.php
        FinalizeMonthlyReportRequest.php
      Policies/
        MonthlyReportPolicy.php
      Enums/
        MonthlyReportStatus.php
        MonthlyReportSectionStatus.php
        MonthlyActionPriority.php
        MonthlyActionStatus.php
```

---

## 16. Route Suggestion

Use existing protected route structure.

Example:
```php
Route::prefix('app/reports/monthly')->middleware(['web', 'auth', 'verified'])->group(function () {
    Route::get('/', [MonthlyReportController::class, 'index'])->name('reports.monthly.index');
    Route::get('/create', [MonthlyReportController::class, 'create'])->name('reports.monthly.create');
    Route::post('/generate', [MonthlyReportGenerationController::class, 'store'])->name('reports.monthly.generate');
    Route::get('/{report}', [MonthlyReportController::class, 'show'])->name('reports.monthly.show');
    Route::get('/{report}/edit', [MonthlyReportController::class, 'edit'])->name('reports.monthly.edit');
    Route::put('/{report}', [MonthlyReportController::class, 'update'])->name('reports.monthly.update');
    Route::get('/{report}/compare', [MonthlyReportController::class, 'compare'])->name('reports.monthly.compare');
    Route::get('/{report}/sections/{section}', [MonthlyReportSectionController::class, 'show'])->name('reports.monthly.sections.show');
    Route::put('/{report}/sections/{section}', [MonthlyReportSectionController::class, 'update'])->name('reports.monthly.sections.update');
    Route::post('/{report}/finalize', [MonthlyReportApprovalController::class, 'finalize'])->name('reports.monthly.finalize');
});
```

---

## 17. Service Layer Recommendation

## 17.1 MonthlyReportService
Responsibilities:
- create/update report
- load sections
- load action items
- format report detail data

## 17.2 MonthlyReportGenerationService
Responsibilities:
- generate monthly draft report
- create section snapshot records
- call section aggregators
- store KPI values

## 17.3 SectionAggregatorService
Responsibilities:
- decide which source repositories or resolvers to use per section
- combine auto data with default section structure

## 17.4 KPIResolverService
Responsibilities:
- read KPI definitions
- execute aggregation rules
- calculate values, previous values, delta, and KPI status

## 17.5 ReportComparisonService
Responsibilities:
- compare current report with previous month
- calculate growth / decline indicators
- feed trend cards and comparison tables

---

## 18. Repository Layer Recommendation

Create source repositories instead of large raw controller queries.

Examples:
- TaskMetricsRepository
- DeliveryMetricsRepository
- FinanceMetricsRepository
- CrmMetricsRepository
- PeopleMetricsRepository
- ContentMetricsRepository

Each repository should expose focused methods like:
- getTaskCompletionMetrics(month, year)
- getRevenueMetrics(month, year)
- getAttendanceMetrics(month, year)
- getContentOutputMetrics(month, year)

---

## 19. Permission and Policy Recommendation

Suggested permissions:
- reports.monthly.view
- reports.monthly.generate
- reports.monthly.edit
- reports.monthly.review
- reports.monthly.approve
- reports.monthly.finalize
- reports.monthly.export

Role ideas:
- admin
- director
- manager
- department_head
- finance_manager
- hr_manager
- operations_manager

Policy checks should include:
- who can generate report
- who can edit draft
- who can finalize
- who can edit only own department section

---

## 20. Validation Rules Recommendation

Examples:
- only one finalized report per month/year
- prevent finalize if required sections are missing
- allow partial sections in draft
- allow not structured sections with manual explanation
- month and year required for generation
- section summary and status validation on edit

---

## 21. UI/UX Recommendation

## 21.1 Monthly Report Index Page
Show list of reports with:
- month/year
- overall status
- generated by
- generated at
- approved by
- key totals
- quick actions: view, edit, compare, finalize

## 21.2 Monthly Report Detail Page
Layout idea:
- page header
- top KPI summary cards
- executive summary
- department section grid
- risks/issues list
- action plan list
- compare trend row

## 21.3 Section Cards
Each card should show:
- icon
- title
- status badge
- one-line summary
- 3 KPI highlights
- missing data warning if partial
- click to detail

## 21.4 Missing Data UX
If a section is partial or not structured, show:
- badge: Partial / Not Structured
- note explaining missing coverage
- CTA to add manual notes or configure KPI source later

## 21.5 Manual Edit UX
Managers should be able to edit:
- summary text
- issues
- highlights
- recommendations
- action items
- section status

---

## 22. Manual vs Auto Content Recommendation

## 22.1 Auto Data Examples
These should usually come from the system automatically:
- total tasks completed
- overdue count
- attendance rate
- leads created
- revenue collected
- invoices unpaid
- total assets produced
- revision count

## 22.2 Manual Data Examples
These should remain editable by humans:
- executive summary
- explanation for KPI decline
- unusual events
- root causes
- management decisions needed
- department commentary
- special achievements
- custom department notes

---

## 23. Finance-Specific Recommendation

Finance should be a **core required section**.

However, on the master page, show only a management summary.

### Top finance KPIs on the main page
- Revenue
- Expenses
- Gross Profit
- Net Profit
- Unpaid Invoices
- Collections Rate

### Finance detail page
Should allow deeper breakdown for:
- client revenue
- package revenue
- one-time service revenue
- expenses by category
- aging receivables
- commission payout summary
- payroll cost summary
- profitability analysis

This keeps the main monthly report clean while still supporting finance depth.

---

## 24. Recommended Phased Implementation

## Phase 1: Foundation
Build:
- tables for monthly reports
- models
- basic routes
- index/detail pages
- section templates
- KPI definitions

## Phase 2: Aggregation Layer
Build:
- KPI resolver service
- section aggregators
- source repositories
- month generation flow

## Phase 3: Manual Editing
Build:
- editable summaries
- editable action items
- editable issues and highlights
- partial / not structured status support

## Phase 4: Approval Flow
Build:
- review states
- finalize logic
- permissions and policy checks

## Phase 5: Comparison + Export Preparation
Build:
- compare with previous month
- export-friendly layout
- printable version / PDF placeholder

---

## 25. Prompt for Developer / VS Code Copilot

```text
Build a Monthly Master Report module inside the existing company management system. Do not build it as a standalone system. The module must reuse existing database tables and modules such as tasks, projects, deliverables, attendance, leave, CRM, invoices, payments, expenses, content production, users, clients, and departments.

Goal:
Create one monthly company report that summarizes Operations & Delivery, Finance, CRM & Sales, People & Performance, Content & Studio, Risks & Issues, and Next Month Action Plan.

Main rules:
- Do not duplicate source module logic.
- Build a reporting layer on top of the existing system.
- Support both automatic KPI aggregation and manual manager notes.
- Save report snapshots so historical reports do not change when live data changes later.
- Add section statuses: draft, active, partial, not_structured, final.
- Add role-based permissions for generate, edit, review, approve, finalize.
- Add compare with previous month.
- Make the UI export-ready for future PDF generation.

Implementation requirements:
- Create tables: monthly_reports, monthly_report_sections, monthly_report_kpis, monthly_report_actions, report_section_templates, report_kpi_definitions.
- Use services such as MonthlyReportGenerationService, KPIResolverService, SectionAggregatorService, and ReportComparisonService.
- Use repositories to query each source module cleanly.
- Add routes under /app/reports/monthly.
- Create index page, generate draft flow, detail page, section detail page, edit draft, finalize report, and compare page.
- Support custom sections and partial/unstructured sections.
- Keep finance as a core required section.

Output needed:
- migrations
- models
- services
- repositories
- controllers
- routes
- policies/permissions
- example KPI mappings
- frontend page structure
- integration notes showing how this connects to existing modules instead of replacing them
```

---

## 26. Project-Specific Customization Checklist

Before implementation, replace placeholders with your actual system values.

Prepare this list:

### 26.1 Real Module Names
- projects
- tasks
- deliverables
- attendance_records
- leave_requests
- leads
- deals
- invoices
- payments
- expenses
- content_jobs
- content_assets
- clients
- users
- departments

### 26.2 Real Table Names
Document actual SQL tables.

### 26.3 Real Date Fields
Examples:
- tasks.completed_at
- invoices.issue_date
- payments.paid_at
- attendance_records.attendance_date
- leads.created_at

### 26.4 Real Status Fields
Examples:
- tasks.status
- invoices.status
- deals.status
- attendance_records.status

### 26.5 Real Relationships
Examples:
- task belongs to project
- project belongs to client
- invoice belongs to client
- payment belongs to invoice
- attendance belongs to employee

### 26.6 KPI Decisions
For each KPI, decide:
- source table
- source date field
- aggregation formula
- display unit
- status threshold

---

## 27. Final Recommendation

Because the company is still evolving, the monthly report must be designed as a **modular snapshot-based management layer**.

That means:
- reuse the existing database and modules
- aggregate instead of duplicate
- allow manual summaries where structure is incomplete
- keep finance as a core section
- support partial and not-structured departments honestly
- save approved monthly reports as official records

This is the safest and most scalable way to build the report module.

