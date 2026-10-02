# BG Operation App — Complete System Guide

> **Version:** 1.0 | **Stack:** Next.js 14 (App Router) + Laravel 11 (PHP) Backend
> This guide covers every module, every feature, how to use them, and the full workflow from login to daily operations.

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Authentication — Login, Signup, Forgot Password](#2-authentication)
3. [Dashboard (Home)](#3-dashboard-home)
4. [Work Module](#4-work-module)
   - 4.1 [My Day](#41-my-day)
   - 4.2 [My Tasks](#42-my-tasks)
   - 4.3 [Work Board](#43-work-board)
   - 4.4 [Deliverables](#44-deliverables)
   - 4.5 [Approvals](#45-approvals)
   - 4.6 [Reviews](#46-reviews)
   - 4.7 [Work Contracts](#47-work-contracts)
   - 4.8 [Recycle Bin](#48-recycle-bin)
5. [CRM Module](#5-crm-module)
   - 5.1 [CRM Overview](#51-crm-overview)
   - 5.2 [Clients](#52-clients)
   - 5.3 [Leads (Sales Pipeline)](#53-leads-sales-pipeline)
   - 5.4 [CRM Contracts](#54-crm-contracts)
   - 5.5 [Billing & Invoices](#55-billing--invoices)
   - 5.6 [Commission](#56-commission)
6. [People Module (HR)](#6-people-module-hr)
   - 6.1 [Attendance](#61-attendance)
   - 6.2 [Leave Management](#62-leave-management)
   - 6.3 [Holidays](#63-holidays)
   - 6.4 [People Reports](#64-people-reports)
7. [Studio Module (Content)](#7-studio-module-content)
   - 7.1 [Content Calendar](#71-content-calendar)
   - 7.2 [Assets](#72-assets)
   - 7.3 [Performance](#73-performance)
   - 7.4 [Publishing](#74-publishing)
8. [Training Module](#8-training-module)
   - 8.1 [Programs](#81-programs)
   - 8.2 [Knowledge Base](#82-knowledge-base)
   - 8.3 [Resources](#83-resources)
   - 8.4 [Consulting](#84-consulting)
9. [Reports Module](#9-reports-module)
10. [Insights Module](#10-insights-module)
11. [Admin Module](#11-admin-module)
    - 11.1 [Admin Dashboard](#111-admin-dashboard)
    - 11.2 [Users Management](#112-users-management)
    - 11.3 [Roles & Permissions](#113-roles--permissions)
    - 11.4 [Organisation Chart](#114-organisation-chart)
    - 11.5 [Services & Packages](#115-services--packages)
    - 11.6 [Templates & Scheduled Events](#116-templates--scheduled-events)
    - 11.7 [Notifications (Telegram)](#117-notifications-telegram)
    - 11.8 [Reminders](#118-reminders)
    - 11.9 [Knowledge Settings](#119-knowledge-settings)
    - 11.10 [Admin Contracts](#1110-admin-contracts)
    - 11.11 [Credit Catalogue](#1111-credit-catalogue)
    - 11.12 [Audit Log](#1112-audit-log)
12. [Client Portal](#12-client-portal)
    - 12.1 [Portal Dashboard](#121-portal-dashboard)
    - 12.2 [Projects](#122-projects)
    - 12.3 [Billing](#123-billing)
    - 12.4 [Reports](#124-reports)
    - 12.5 [Purchase](#125-purchase)
    - 12.6 [Settings](#126-settings)
13. [Profile & Account Settings](#13-profile--account-settings)
14. [Role Reference & Access Control](#14-role-reference--access-control)
15. [Common Workflows — Step by Step](#15-common-workflows--step-by-step)

---

## 1. System Overview

**BG Operation App** is a full-stack business operations platform for digital marketing agencies and creative studios. It covers:

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| Backend | Laravel 11 (PHP), REST API |
| Auth | Laravel Sanctum (JWT-like tokens) |
| Notifications | Telegram Bot integration |
| Client Access | Separate tokenised Client Portal |

### Architecture at a Glance

```
Browser
  └── Next.js App
        ├── (auth)/          → Public: login, signup, forgot-password
        ├── (dashboard)/     → Protected: all staff/admin modules
        │     ├── /          → Home Dashboard
        │     ├── work/      → Task & delivery management
        │     ├── crm/       → Client relationship & sales
        │     ├── people/    → HR, attendance, leave
        │     ├── studio/    → Content calendar & performance
        │     ├── training/  → Knowledge & training programs
        │     ├── reports/   → Daily/task reports
        │     ├── insights/  → Director-level analytics
        │     ├── admin/     → System administration
        │     └── profile/   → Personal profile
        └── client-portal/  → Client-facing portal (separate token auth)
```

### User Roles

| Role | Access Level |
|---|---|
| `super_admin` | Full unrestricted access |
| `admin` | All modules, user management |
| `manager` | Team oversight, approvals, reports |
| `production_manager` | Work, deliverables, task management |
| `production_staff` | My Day, tasks, deliverables |
| `crm_manager` | Full CRM + commission view |
| `crm_staff` | Leads, clients, contracts |
| `dept_manager` | Department-level management |
| `employee` | My Day, attendance, leave, training |
| `client` | Client Portal only |

---

## 2. Authentication

### 2.1 Login

**URL:** `/login`

**How to Login:**
1. Open the app URL in your browser.
2. Enter your **Email Address** and **Password**.
3. Optionally tick **Remember me** to stay logged in.
4. Click **Sign In**.
5. On success you are redirected to the Dashboard (`/`).

**Social Login:** Google OAuth button is available (if configured by Admin).

**Demo Credentials** (shown on login page if enabled):
- Admin: `admin@company.com`
- Staff: `staff@company.com`

> **Forgot Password?** Click the link on the login page → enter your email → receive reset link by email.

### 2.2 Sign Up

**URL:** `/signup`

New staff accounts are typically created by an Admin (see [Users Management](#112-users-management)), but self-registration may also be available depending on system configuration.

**Steps:**
1. Go to `/signup`.
2. Enter your full name, email, and password.
3. Click **Create Account**.
4. An admin must activate the account before you can log in.

### 2.3 Forgot Password

**URL:** `/forgot-password`

1. Enter your registered email.
2. Click **Send Reset Link**.
3. Open the email and click the reset link.
4. Enter and confirm your new password.

---

## 3. Dashboard (Home)

**URL:** `/`  
**Who sees this:** All logged-in staff

The Home Dashboard is the first screen after login. It provides a real-time snapshot of the entire business at a glance.

### What You See

| Widget | Description |
|---|---|
| **Revenue Chart** | Monthly revenue vs. expenses (bar chart) |
| **Leads Funnel** | Pie chart of leads by stage (New, Qualified, Proposal, Won, Lost) |
| **Weekly Tasks** | Bar chart: completed vs. pending tasks per day |
| **KPI Cards** | Total revenue, active clients, open projects, pending tasks |
| **Recent Activity** | Live feed — new contracts, completed milestones, new leads, published content, approvals |
| **Upcoming Tasks** | Next 4 tasks with client, due date, priority, and status |
| **Team Performance** | Table: tasks completed, efficiency %, and revenue per team member |

### How to Use

- **Click any KPI card** → jumps to the relevant module.
- **Click a task** in Upcoming Tasks → opens the task in Work > My Day.
- **Click an activity** in the feed → navigates to the specific record.
- The dashboard auto-refreshes; use the **Refresh** button to force an update.

---

## 4. Work Module

**URL base:** `/work`  
**Who uses this:** Production staff, production managers, all employees with tasks

The Work module is the central place for managing everything related to task execution and delivery.

---

### 4.1 My Day

**URL:** `/work/myday`  
**Purpose:** Your personal daily planner — see exactly what you need to do today.

#### What My Day Shows

| Section | Description |
|---|---|
| **Stats Bar** | Today: completed tasks, total tasks, high-priority count, estimated time. Weekly: tasks done, hours logged, meetings |
| **Today's Tasks** | All tasks assigned to you due today, sorted by priority |
| **Events / Meetings** | Scheduled events for today (meetings, reviews, training, etc.) |
| **Project Deadlines** | Upcoming project deadlines with task counts |
| **Attendance** | Your check-in / check-out status for today |

#### How to Add a Task

1. Click the **+ Add Task** button (top right of My Day).
2. A modal opens — fill in:
   - **Title** (required)
   - **Description** (optional)
   - **Priority**: Low / Medium / High
   - **Due Date & Time**
   - **Estimated Time** (in minutes)
   - **Project / Client** (optional, links task to a project)
3. Click **Save Task**.
4. The task immediately appears in your Today's Tasks list.

#### How to Add an Event / Meeting

1. Click **+ Add Event** (next to Add Task).
2. Fill in:
   - **Title**
   - **Event Type**: Meeting / Review / Planning / Training / Other
   - **Date & Start/End Time**
   - **Location** (optional)
3. Click **Save Event**.

#### How to Complete a Task

- Click the **circle/checkbox** next to any task → marks it as completed.
- Or open the task and change its status to **Completed**.
- Completed tasks move to the bottom of the list.

#### Check-In / Check-Out (Attendance from My Day)

- At the top of My Day you will see your attendance status.
- Click **Check In** when you start work → records your arrival time.
- Click **Check Out** when you finish → records departure + sends Telegram notification to the group with your daily task report.

#### Apply a Task Template

- Click **Apply Template** to load a pre-built task set from Admin-configured templates.
- Select the template from the dropdown → all template tasks are added to your day.

#### RSVP for Events

- If an event requires your RSVP, a notification banner appears.
- Click **Accept** or **Decline** — your response is saved and visible to the organiser.

---

### 4.2 My Tasks

**URL:** `/work/my-tasks`  
**Purpose:** Full list of all tasks assigned to you across all projects — not limited to today.

#### Views Available

| View | How to Switch |
|---|---|
| **List View** | Click the list icon (top right) |
| **Kanban View** | Click the Kanban icon (top right) |

#### Grouping Options

Use the **Group By** dropdown to organise tasks by:
- **None** — flat list
- **Contract** — grouped by which client contract the task belongs to
- **Priority** — grouped: Urgent → High → Medium → Low
- **Week** — grouped: Overdue, This Week, Next Week, Later

#### Task Status Actions

Each task has a quick-action button to progress it:

| Current Status | Button Label | Next Status |
|---|---|---|
| To Do (Pending) | **Start** | In Progress |
| In Progress | **Send for Review** | In Review |
| In Review | **Mark Done** | Done |

Click the button → status updates instantly in the database.

#### Filters & Search

- **Search bar**: type any keyword to filter tasks by title, contract, or deliverable.
- **Status filter**: show All / To Do / In Progress / In Review / Done / Cancelled.
- **Refresh button**: pulls the latest data from the server.

---

### 4.3 Work Board

**URL:** `/work/board`  
**Purpose:** Kanban-style board for managers or team leaders to see all active tasks across the team.

#### How It Works

- Tasks are displayed as cards in columns: **To Do | In Progress | In Review | Done**.
- Each card shows: task title, contract, deliverable, status, priority (left border colour), due date, assignees.
- **Overdue tasks** show a red warning triangle.

#### Move a Task

- Use the **dropdown on each card** to change the status directly.
- Or drag-and-drop (if enabled) into the desired column.

#### Filter the Board

- **Search** by task title.
- **Filter by Status**: All / specific column.
- **Filter by Priority**: All / Urgent / High / Medium / Low.

---

### 4.4 Deliverables

**URL:** `/work/deliverables`  
**Purpose:** Manage the deliverables (outputs) within each production contract — e.g., "Design 3 Instagram posts for March".

#### Layout

The page has a three-panel layout:

| Panel | Content |
|---|---|
| **Left — Contract Panel** | List of all active/pending contracts. Click one to select. |
| **Middle — Deliverables Panel** | All deliverables inside the selected contract. |
| **Right — Quota Overview** | Credit/quota usage for the selected contract. |

#### How to Use

1. **Select a contract** from the left panel.
2. The middle panel shows all deliverables for that contract.
3. Each deliverable card shows: type (Design, Video, Post, Ads, Copy…), status, assigned tasks, progress.
4. Click a deliverable to **expand its tasks** and see/edit individual task items.
5. Click **+ Add Deliverable** to create a new deliverable inside the selected contract.
6. Click **+ Add Task** inside a deliverable to add production tasks.

#### Deliverable Statuses

| Status | Meaning |
|---|---|
| Draft | Not yet started |
| Pending | Waiting to begin |
| In Progress | Active work |
| Review | Submitted for client/internal review |
| Approved | Client/manager approved |
| Completed | Fully done and delivered |

---

### 4.5 Approvals

**URL:** `/work/approvals`  
**Purpose:** Submit work items for approval and manage the approval lifecycle.

#### Who Uses Approvals

- **Submitters** (production staff): submit designs, copy, campaigns for review.
- **Approvers** (managers, clients): approve or request revisions.

#### How to Submit an Approval

1. Go to `/work/approvals`.
2. Click **+ New Approval Request**.
3. Fill in:
   - **Type**: Design / Copy / Campaign / Report / Other
   - **Title** and **Description**
   - **Project / Client**
   - **Priority** & **Due Date**
   - **Files**: attach files if needed
   - **Approver**: select from the user list
4. Click **Submit**.

#### Approval Statuses

| Status | Description |
|---|---|
| **Pending** | Waiting for approver |
| **Revision** | Approver requested changes |
| **Approved** | Work approved ✓ |
| **Rejected** | Work rejected |

#### How to Approve / Request Revision

1. Open the approval request.
2. Review the details and attached files.
3. Click **Approve** → status becomes Approved.
4. Or click **Request Revision** → enter feedback → click Send.
5. The submitter sees the feedback and can resubmit.

#### Stats Bar

Top of the page shows counts: Total, Pending, Revision, Approved, Rejected, Overdue.

---

### 4.6 Reviews

**URL:** `/work/reviews`  
**Purpose:** A dedicated queue for production managers/leads to review tasks that staff have marked as "In Review".

#### How It Works

- Shows all production tasks that are in `review` status.
- Each card displays the task, contract, deliverable, assignees, due date.

#### Actions

| Action | How |
|---|---|
| **Approve** | Click **Mark Done** → task moves to Done status |
| **Request Revision** | Click **Request Revision** → enter a note → click Send  |

The note is sent back to the assignee visible in their task.

---

### 4.7 Work Contracts

**URL:** `/work/contracts`  
**Purpose:** The Production view of contracts — see which client contracts have active work, their deliverables, task boards, and quota.

This page is closely related to [Deliverables](#44-deliverables) — it shows the same production bundles but with a focus on the contract level.

**Functions:**
- View all active production contracts.
- See progress per contract (% complete).
- Drill into a contract to view/edit its deliverables and tasks.
- View the **Credit/Quota Overview** to see how many credits remain for each deliverable type.

---

### 4.8 Recycle Bin

**URL:** `/work/recycle-bin`  
**Purpose:** View and restore deleted tasks/deliverables.

- Lists all soft-deleted items.
- Click **Restore** to bring an item back.
- Click **Delete Permanently** to remove forever.

---

## 5. CRM Module

**URL base:** `/crm`  
**Who uses this:** CRM staff, CRM managers, admin

The CRM (Customer Relationship Management) module handles your entire sales pipeline and client lifecycle.

---

### 5.1 CRM Overview

**URL:** `/crm`  
The CRM landing page shows summary stats:
- Total clients, total leads, total contracts, total invoices.
- Recent activity feed.

---

### 5.2 Clients

**URL:** `/crm/clients`  
**Purpose:** Manage your client accounts — companies you currently do business with.

#### Client Record Contains

| Field | Description |
|---|---|
| Company Name | Business name |
| Contact Name | Primary contact person |
| Email & Phone | Contact details |
| Source | How they found you (Website, Referral, LinkedIn, etc.) |
| Service / Package | Which service or package they are on |
| Industry / Country | Business context |
| Notes | Free-text notes |
| Contracts | List of linked contracts |
| Invoices | List of linked invoices |
| Portal Access | Whether client has a Client Portal account |
| Telegram | Whether client's Telegram is connected |

#### How to Add a Client

1. Click **+ Add Client**.
2. Fill in required fields: **Company Name** (at minimum).
3. Assign a **Service** or **Package** from the dropdown (fetched from Admin > Services).
4. Set **Type**: Client or Lead.
5. Click **Save**.

#### How to Edit a Client

1. Find the client in the list (use Search).
2. Click the **edit (pencil)** icon on the client card.
3. Update fields → click **Save**.

#### How to Give Client Portal Access

1. Open the client record.
2. Click **Create Portal Account** (if not yet created).
3. A portal link and token are generated.
4. Click **Copy Link** → share the link with the client.
5. The client uses this link to access `/client-portal`.

#### How to Send Portal Link

- Click the **Send Link** (paper plane) icon → sends the portal link to the client's email automatically.

---

### 5.3 Leads (Sales Pipeline)

**URL:** `/crm/leads`  
**Purpose:** Track prospective clients through your sales pipeline.

#### Pipeline Stages

| Stage | Description |
|---|---|
| **New** | Fresh lead, not yet contacted |
| **Qualified** | Confirmed interest, fits your criteria |
| **Proposal Sent** | You have sent a proposal |
| **Negotiation** | Active back-and-forth on scope/price |
| **Won** | Deal closed — lead becomes a client |
| **Lost** | Lead did not convert |

#### Lead Board View

The page shows a Kanban view with one column per stage. Each lead card shows: company, contact, estimated value, source, priority, expected close date.

#### How to Add a Lead

1. Click **+ Add Lead**.
2. Fill in:
   - **Company Name** and **Contact Name**
   - **Email** and **Phone**
   - **Stage**: start with "New"
   - **Estimated Value** and **Currency**
   - **Source**: Website / Referral / LinkedIn / Cold Email / Event / Social Media / Direct / Other
   - **Service or Package** they are interested in
   - **Priority**: Low / Medium / High
   - **Expected Close Date**
   - **Tags** (comma-separated)
   - **Notes**
3. Click **Save Lead**.

#### How to Move a Lead Through the Pipeline

1. Open the lead (click the card).
2. Change the **Stage** field to the next stage.
3. Or click **Edit** on the card and change stage.
4. Click **Save**.

#### Converting a Lead to a Client

1. When a lead reaches **Won** stage, click **Convert to Client**.
2. The lead becomes a full client record under CRM > Clients.
3. You can then create a contract for them.

---

### 5.4 CRM Contracts

**URL:** `/crm/contracts`  
**Purpose:** All service agreements/contracts linked to your clients.

#### Contract Types

| Type | Description |
|---|---|
| **Project** | One-off project with start/end |
| **Monthly** | Recurring monthly retainer |
| **Retainer** | Ongoing retained service |
| **One-Time** | Single delivery, no recurring |

#### Contract Statuses

| Status | Description |
|---|---|
| Draft | Being prepared |
| Pending | Awaiting signature |
| Active | Currently active |
| Completed | All deliverables done |
| Cancelled | Cancelled by either party |
| Expired | Past end date without completion |

#### How to Create a Contract

1. Click **+ New Contract**.
2. Fill in:
   - **Title** (e.g., "Social Media Management — TechCorp Q1")
   - **Client**: select from existing clients
   - **Service or Package**
   - **Contract Value** and **Currency**
   - **Contract Type**
   - **Start Date** and **End Date**
   - **Signed**: tick if contract is already signed
   - **Current Milestone**
   - **Progress %**
   - **Notes**
3. Click **Save Contract**.

#### Generate Invoice from Contract

1. Find the contract in the list.
2. Click the **Receipt** icon / **Generate Invoice** button.
3. An invoice is automatically created and linked to the contract.
4. The invoice number is shown in a success notification.

#### Download / Send Contract

- Click **Download** to export as PDF.
- Click **Send** to email the contract directly to the client.

---

### 5.5 Billing & Invoices

**URL:** `/crm/billing`  
**Purpose:** Manage all invoices for your clients.

#### Functions

| Function | How |
|---|---|
| View all invoices | List with status badges (Paid, Pending, Overdue, Sent, Cancelled) |
| Filter by status | Click status filter button |
| Search invoice | Type in search box |
| Mark as Paid | Open invoice → click Mark Paid |
| Send invoice to client | Click Send button → emails the client |
| Download invoice PDF | Click Download button |

---

### 5.6 Commission

**URL:** `/crm/commission`  
**Purpose:** Track and display sales commission earned by CRM staff.

#### What it Shows

| Widget | Content |
|---|---|
| **Total Commission** | Sum of all commission for the period |
| **Total Deals** | Number of contracts closed |
| **Total Revenue** | Revenue generated |
| **Revenue vs Commission Chart** | Monthly bar chart comparison |
| **Team Stats Table** | Each staff member's deals, revenue, commission |

#### How to Filter by Period

- Use the **Month picker** (top right) to select any month.
- All figures update for the chosen period.

---

## 6. People Module (HR)

**URL base:** `/people`  
**Who uses this:** All staff (for their own data), managers/admin (for team oversight)

---

### 6.1 Attendance

**URL:** `/people/attendance`  
**Purpose:** Track daily check-in / check-out for all staff.

#### What Admins/Managers See

- A table of all employees showing: Name, Check-In time, Check-Out time, Status, Hours worked.
- **Status values**: Present (green), Late (orange), Leave (blue), Absent (red), Pending (grey).
- Today's date by default. Use the date picker to view past dates.

#### What Employees See

- Their own attendance record.
- **Check In** button → click when you start work.
- **Check Out** button → click when you finish for the day.
- After check-out, a summary of your completed vs. pending tasks is sent to the Telegram group.

#### Attendance Statuses

| Status | Meaning |
|---|---|
| Present | Checked in and out normally |
| Late | Checked in after the configured late threshold |
| Leave | On approved leave |
| Absent | No check-in and no leave approved |
| Pending | Checked in but not yet checked out |

#### Leave Requests from Attendance Page

- Scroll to the **Leave Requests** section.
- Pending requests from team members appear here.
- Admin/Manager can **Approve** or **Reject** with a click.

---

### 6.2 Leave Management

**URL:** `/people/leave`  
**Purpose:** Apply for leave, track your leave balance, manage team leave.

#### Tabs

| Tab | Who sees it | Content |
|---|---|---|
| **My Leaves** | Everyone | Your own leave requests (past & future) |
| **Team Leaves** | Everyone | Upcoming approved leave for team members |
| **Approvals** | Managers/Admin | Pending requests waiting for approval |

#### How to Apply for Leave

1. Click **+ Request Leave** button.
2. In the modal, fill in:
   - **Leave Type**: Annual / Sick / Emergency / Maternity / Paternity / Unpaid / Other
   - **Start Date** and **End Date**
   - **Number of Days** (auto-calculated, editable)
   - **Reason** (optional but recommended)
3. Click **Submit**.
4. Status starts as **Pending**.
5. Once a manager approves it, status changes to **Approved** and it appears in team calendar.

#### How to Approve/Reject Leave (Managers Only)

1. Go to the **Approvals** tab.
2. You see all pending requests from team members.
3. Click **Approve** (green tick) or **Reject** (red X) on each request.
4. The employee receives a notification.

#### Leave Request Statuses

| Status | Meaning |
|---|---|
| Pending | Submitted, awaiting manager decision |
| Approved | Approved by manager |
| Rejected | Turned down |

---

### 6.3 Holidays

**URL:** `/people/holidays`  
**Purpose:** Company-wide public holidays and special non-working days.

- Admins can **add, edit, delete** holidays.
- Holidays appear in the attendance and leave calendars so they are not counted as absent days.
- Each holiday has: Name, Date, Type (Public / Company / Optional).

---

### 6.4 People Reports

**URL:** `/people/reports`  
**Purpose:** HR analytics — attendance rates, leave summaries, overtime.

- Filter by date range, department, or employee.
- Download reports as CSV/PDF.

---

## 7. Studio Module (Content)

**URL base:** `/studio`  
**Who uses this:** Content creators, social media managers, designers

The Studio module manages all content creation and publishing workflows.

---

### 7.1 Content Calendar

**URL:** `/studio/calendar`  
**Purpose:** Visual monthly calendar showing all content scheduled for publishing.

#### What the Calendar Shows

- Each day cell shows content items scheduled for that day.
- Each item displays: platform icon (Instagram, Facebook, Twitter, LinkedIn, YouTube, TikTok), content type (Image, Video, Post), client name, and status.

#### Content Item Statuses

| Status | Badge Colour | Meaning |
|---|---|---|
| Draft | Grey | Being created |
| In Review | Amber | Submitted for internal review |
| Approved | Green | Ready to publish |
| Scheduled | Blue | Scheduled to go live |

#### Stats Summary (Top of Page)

- Counts of Draft / In Review / Approved / Scheduled items for the current month.

#### Navigation

- Use **← →** arrows to move between months.
- Click a day to see all content items for that date.

#### How to Add a Content Item

1. Click **+ Add Content** or click a day cell.
2. Fill in: Title, Platform, Content Type, Client, Date, Status.
3. Click **Save**.

---

### 7.2 Assets

**URL:** `/studio/assets`  
**Purpose:** Library of all creative assets (images, videos, files) organised by client and project.

- Upload new assets with drag-and-drop.
- Filter by client, type, or date.
- Download or share assets.
- Link assets to specific deliverables or content items.

---

### 7.3 Performance

**URL:** `/studio/performance`  
**Purpose:** Social media analytics — engagement, reach, follower growth across all platforms.

#### Metrics Shown

| Platform | Metrics |
|---|---|
| Instagram | Followers, engagement rate, posts count, growth % |
| Facebook | Followers, engagement rate, posts, growth |
| Twitter / X | Followers, engagement, posts, growth |
| LinkedIn | Followers, engagement, posts, growth |

#### Charts

- **Weekly Performance** — per-day engagement by platform (line/bar chart).
- **Top Posts** — best performing content with views, likes, comments, shares.
- **Growth Trend** — follower count over time.

---

### 7.4 Publishing

**URL:** `/studio/publishing`  
**Purpose:** Queue management for content ready to be published or that has been published.

- Shows a list of approved content awaiting manual or automated publishing.
- Mark items as Published once live.
- Log the published URL/link.

---

## 8. Training Module

**URL base:** `/training`  
**Who uses this:** All staff, trainers, knowledge managers

---

### 8.1 Programs

**URL:** `/training`  (home/landing)  
**Purpose:** Overview of all training programs — courses, workshops, bootcamps, and 1-on-1 sessions.

#### Program Types

| Type | Description |
|---|---|
| Course | Multi-module, multi-week learning path |
| Workshop | Short intensive session (1–2 days) |
| Bootcamp | Intensive multi-week program |
| 1-on-1 | Individual consulting/coaching hour |

#### Program Card Shows

- Title, type, duration, enrolled students, status, price, modules, completion %.

#### Program Statuses

| Status | Meaning |
|---|---|
| Active | Currently running |
| Upcoming | Scheduled but not started |
| Completed | Program finished |

---

### 8.2 Knowledge Base

**URL:** `/training/knowledge`  
**Purpose:** Shared library of knowledge resources — guides, SOPs, templates, case studies.

#### Resource Types

| Type | Icon |
|---|---|
| PDF document | Red icon |
| Video | Purple icon |
| Excel spreadsheet | Green icon |
| Word document | Blue icon |
| PowerPoint | Orange icon |
| Image | Pink icon |
| External link | Indigo globe icon |

#### Categories Available

General, Strategy, SEO, Social Media, Email Marketing, PPC, Content, Analytics, Design, Development, Sales, HR, Finance, Operations, Leadership.

#### How to Upload a Resource

1. Click **+ Add Resource**.
2. Fill in:
   - **Title** and **Description**
   - **Category**
   - **File** (upload) or **URL** (external link)
   - **Tags** (comma-separated for searchability)
   - **Visibility**: Internal / Shared
3. Click **Save**.

#### How to Find a Resource

- Use the **Search bar** to search by title or tag.
- Use the **Category filter** to narrow down.
- Click **View** to open/download the resource.

#### Knowledge KPIs (Managers)

Managers see a KPI panel showing: total resources, total downloads, most-viewed category, top contributors.

---

### 8.3 Resources (Training Materials)

**URL:** `/training/resources`  
**Purpose:** Learning materials specifically tied to training programs (slides, handouts, exercises).

---

### 8.4 Consulting

**URL:** `/training/consulting`  
**Purpose:** Schedule and track 1-on-1 consulting/coaching sessions.

- Schedule new sessions with clients or staff.
- Track session notes, action items, follow-ups.

---

## 9. Reports Module

**URL base:** `/reports`  
**Default redirect:** `/reports/daily-tasks`

### Daily Tasks Report

**URL:** `/reports/daily-tasks`  
**Purpose:** End-of-day summary report showing all tasks completed and pending for any given day.

#### Functions

| Function | How |
|---|---|
| Select date | Use the date picker |
| Filter by employee | Select from dropdown |
| Filter by department | Select from dropdown |
| View task details | Click a task row to expand |
| Export report | Click Download (CSV or PDF) |

#### Report Data Includes

- Employee name, department, tasks completed, tasks pending, hours worked, completion rate %.
- Drill-down: individual task list per employee (completed vs. pending, with times).

---

## 10. Insights Module

**URL:** `/insights`  
**Who uses this:** Directors, senior managers

The Insights page is the executive/director dashboard with comprehensive KPI analytics.

### Charts & Widgets

| Widget | Chart Type | Description |
|---|---|---|
| Monthly Revenue vs Target | Bar + Line | Actual revenue, target, and expenses per month |
| Client Acquisition | Bar | New clients added per month |
| Service Breakdown | Pie | Revenue split by service category |
| Team Utilisation | Bar | Billable vs non-billable hours per team member |
| Performance Radar | Radar | 6 metrics: Client Satisfaction, Quality, Delivery, Communication, Innovation, ROI |
| Top Clients | Table | Revenue, projects, and growth % per client |

### KPI Cards (Top of Page)

| KPI | Description |
|---|---|
| Total Revenue (YTD) | Year-to-date revenue vs. same period last year |
| Active Clients | Current active client count with growth % |
| Team Utilisation | Average billable hours ratio |
| Average Project Value | Revenue ÷ number of projects |

### How to Use Insights

- Use the **Date Range selector** to filter all charts to a specific period.
- Click **Download** to export the full analytics report as PDF.
- Hover over any chart bar/line to see exact figures in tooltips.

---

## 11. Admin Module

**URL base:** `/admin`  
**Who uses this:** Admin, super_admin only

The Admin module is for configuring and maintaining the system.

---

### 11.1 Admin Dashboard

**URL:** `/admin`  
**Purpose:** HR & operations overview for company leadership.

#### Sections

| Section | Description |
|---|---|
| **KPI Cards** | Total staff, active/inactive count, new this month, contract expiring |
| **Department Distribution** | Pie chart of staff per department |
| **Contract Types** | Bar chart: Full-time, Part-time, Intern, Probation |
| **Team Work Stats** | Total tasks assigned, completed, overdue for today |
| **Upcoming Birthdays** | Team members with birthdays this month |
| **Staff Directory** | Searchable list of all staff with quick links |
| **Org Chart link** | Click to view full org chart |

---

### 11.2 Users Management

**URL:** `/admin/users`  
**Purpose:** Create, manage, and deactivate user accounts.

#### Tabs

| Tab | Content |
|---|---|
| **Users** | Full staff directory |
| **Departments** | Department list |
| **Positions** | Job position list |
| **Clients** | CRM client accounts (portal users) |

#### How to Create a New User

1. Go to `/admin/users`.
2. Click **+ Add User**.
3. In the User Form Modal, fill in:
   - **Full Name** and **Email** (required)
   - **Employee ID** (optional, auto-generated if blank)
   - **Phone**
   - **Role(s)**: tick one or more from the roles list
   - **Department** and **Position**
   - **Work Type**: Full-time / Part-time / Remote / Hybrid
   - **Contract Type**: Staff Full-time / Part-time / Intern Weekly / Intern Probation / Staff Probation
   - **Hire Date**
   - **Password** (auto-generated or set manually)
4. Click **Create User**.
5. The user receives an email with their login details.

#### How to Deactivate a User

1. Find the user in the Users tab.
2. Toggle the **Active/Inactive** switch.
3. Confirm — the user can no longer log in.

#### How to Bulk Manage Users

1. Tick the checkboxes on multiple users.
2. Click **Bulk Actions** button.
3. Choose: Activate / Deactivate / Export / Delete.

#### How to Add a Department

1. Click the **Departments** tab.
2. Click **+ Add Department**.
3. Enter department name (and optional colour/icon).
4. Click Save.

#### How to Add a Position

1. Click the **Positions** tab → **+ Add Position**.
2. Enter position title and department.
3. Click Save.

---

### 11.3 Roles & Permissions

**URL:** `/admin/roles`  
**Purpose:** Define what each role can and cannot do in the system.

#### System Roles (Pre-configured)

| Role | Colour |
|---|---|
| admin | Red |
| super_admin | Red |
| manager | Orange |
| employee | Blue |
| client | Purple |
| crm_staff | Sky |
| crm_manager | Sky (darker) |
| production_staff | Green |
| production_manager | Green (darker) |
| dept_manager | Sky |

#### How to Create a Custom Role

1. Click **+ New Role**.
2. Enter a **Name** and **Slug** (lowercase, underscores, e.g., `social_media_lead`).
3. Add a **Description** and pick a colour.
4. Click **Save Role**.

#### How to Assign Permissions to a Role

1. Click on a role to open its detail view.
2. You see all available permissions grouped by module (e.g., CRM, Work, People…).
3. Tick the permissions you want this role to have.
4. Click **Save Permissions**.

#### How to Clone a Role

- Click the **Copy** icon next to any role → creates a duplicate with all the same permissions.
- Rename and adjust as needed.

---

### 11.4 Organisation Chart

**URL:** `/admin/org`  
**Purpose:** Visual tree diagram of your company structure.

- Auto-generated from department and position data.
- Shows: department heads, reporting lines, staff avatars, names, positions.
- Use **Search** to find a specific person.
- Collapsible nodes — click a department to expand/collapse its team.
- Colour-coded by department.

---

### 11.5 Services & Packages

**URL:** `/admin/services`  
**Purpose:** Define what services you offer and bundle them into packages for clients.

#### Services

| Field | Description |
|---|---|
| Name | Service name (e.g., "Social Media Management") |
| Category | Type of service (Design, SEO, Content, etc.) |
| Description | What's included |
| Pricing Type | Monthly (recurring) or Project (one-off) |
| Price | Amount |
| Deliverables | List of deliverable types included |
| Active | Toggle on/off |

**How to add a service:** Click **+ Add Service** → fill form → Save.

#### Service Packages

Packages bundle multiple services at a discounted rate.

| Field | Description |
|---|---|
| Package Name | e.g., "Growth Bundle" |
| Description | What the package includes |
| Price | Total package price |
| Duration | Monthly or Project |
| Discount % | Applied to combined service prices |
| Popular | Mark as featured/popular |
| Services | Select which services are included (with qty) |
| Quota Config | Deliverable quota per type (e.g., 10 Instagram posts/month) |

**How to add a package:** Click **+ Add Package** → select services → set quota → Save.

#### Export Service Catalogue

Click **Export Catalogue** to download a formatted PDF of all services and packages — useful for sending to prospects.

---

### 11.6 Templates & Scheduled Events

**URL:** `/admin/templates`  
**Purpose:** Create reusable task templates and recurring scheduled events.

#### Task Templates (Tab 1)

A Task Template is a set of pre-defined tasks that can be applied to a user's My Day at once.

**Example:** "New Client Onboarding" template with tasks: Send welcome email, Set up client folder, Brief team, Create initial content plan.

**How to Create a Template:**
1. Click **+ New Template**.
2. Enter template **Name** and **Description**.
3. Assign to a **Department** (optional — makes it available to that dept).
4. Add tasks: for each task enter **Title**, **Priority**, **Estimated Time**, **Description**.
5. Click **+ Add Task** to add more tasks to the template.
6. Click **Save Template**.

**How to Apply a Template to a User:**
- User goes to My Day → clicks **Apply Template** → selects this template → all tasks are added to their day.

#### Scheduled Events (Tab 2)

Recurring events (e.g., weekly team standup, monthly review meeting) pushed to all users or specific groups.

**How to Create a Scheduled Event:**
1. Click **+ New Event**.
2. Fill in:
   - **Title**, **Description**, **Type** (Meeting/Review/Planning/Training/Other)
   - **Date & Time**
   - **Recurrence**: One-time / Weekly / Monthly
   - **Target Users or Departments**
   - **RSVP Required**: toggle on/off
3. Click **Save Event**.
4. The event appears in all targeted users' My Day on the event date.
5. If RSVP required, users see a notification prompt to Accept or Decline.

**RSVP Summary:**
- Click the event in admin → see who accepted, declined, or hasn't responded yet.

---

### 11.7 Notifications (Telegram)

**URL:** `/admin/notifications`  
**Purpose:** Configure the Telegram bot for automated notifications.

#### Settings

| Setting | Description |
|---|---|
| Telegram Bot Token | The token from @BotFather for your bot |
| Telegram Group ID | The chat ID of your staff Telegram group |
| Check-In Notification | Toggle on/off — sends a message when staff check in |
| Check-Out Notification | Toggle on/off — sends daily task summary when staff check out |
| Birthday Notification | Toggle on/off — sends birthday wishes on staff birthdays |

#### Message Templates

You can customise the message text using **variables**:

| Variable | Replaced With |
|---|---|
| `{name}` | Staff member's full name |
| `{time}` | Check-in or check-out time |
| `{hours}` | Total hours worked |
| `{total_tasks}` | Total tasks for the day |
| `{completed_tasks}` | Number of completed tasks |
| `{pending_tasks}` | Number of pending tasks |
| `{completion_rate}` | % of tasks completed |
| `{completed_task_list}` | Bullet list of completed task titles |
| `{pending_task_list}` | Bullet list of pending task titles |

**Default Check-Out Template:**
```
👋 {name} just clocked out! 🏁

⏰ Time: {time}
⌛ Hours worked: {hours}

📊 Daily Task Report:
━━━━━━━━━━━━━━━━
📝 Total: {total_tasks}
✅ Completed: {completed_tasks}
⏳ Pending: {pending_tasks}
🎯 Completion Rate: {completion_rate}%

✅ Completed Tasks:
{completed_task_list}

⏳ Pending Tasks:
{pending_task_list}

Great work today! 💪
```

**How to Test:** Click **Test Connection** → sends a test message to the configured group.

**How to Test a Specific Template:** Click the **Test** button next to each template type.

---

### 11.8 Reminders

**URL:** `/admin/reminders`  
**Purpose:** Schedule automated reminders for contracts, renewals, or custom events.

- Create time-based reminders for upcoming contract expirations.
- Set how many days before expiry to send the alert.
- Reminders are sent via Telegram and/or in-app notification.

---

### 11.9 Knowledge Settings

**URL:** `/admin/knowledge-settings`  
**Purpose:** Configure categories, tags, and visibility rules for the Knowledge Base.

---

### 11.10 Admin Contracts

**URL:** `/admin/contracts`  
**Purpose:** Admin-level contract management — similar to CRM contracts but accessible by admins without full CRM access.

---

### 11.11 Credit Catalogue

**URL:** `/admin/credit-catalogue`  
**Purpose:** Define credit/quota items used in Deliverables.

Each entry defines:
- **Service Category** (e.g., Instagram Posts)
- **Credit Cost** per unit
- **Display name** in quota overview

Credits are then allocated to contracts. When a deliverable is created, it deducts from the contract's credit pool.

---

### 11.12 Audit Log

**URL:** `/admin/audit`  
**Status:** Under Development  
**Purpose (when live):** Will display a chronological log of all significant actions in the system — user logins, data changes, deletions, exports, permission changes.

---

## 12. Client Portal

**URL base:** `/client-portal`  
**Who uses this:** External clients (not staff)

The Client Portal is a separate, restricted area for clients to monitor their projects, review invoices, and track deliverables — without accessing internal staff data.

### How Clients Access the Portal

1. Admin creates a portal account in [CRM > Clients](#52-clients).
2. Admin sends the magic link (token-based URL) to the client.
3. Client clicks the link → automatically authenticated → lands on Portal Dashboard.
4. No username/password needed unless a permanent portal account is configured.

---

### 12.1 Portal Dashboard

**URL:** `/client-portal/dashboard`  
**Purpose:** Client's overview of their account with you.

#### What the Client Sees

| Section | Content |
|---|---|
| **Greeting** | "Good morning/afternoon/evening, [Company Name]" |
| **Active Contracts** | Each contract with progress bar, days remaining, and type |
| **Recent Invoices** | Last 3–5 invoices with status badges (Paid, Pending, Overdue) |
| **Project Summaries** | Active deliverables and their status |
| **Quick Links** | Buttons to Projects, Billing, Reports |

#### Contract Period Display

- **Monthly contracts**: shows the current month's period, days remaining in the cycle, and progress bar.
- **Project contracts**: shows overall % complete and days until deadline.
- **Unlimited/Retainer**: shows "Active" without a time limit.

---

### 12.2 Projects

**URL:** `/client-portal/projects`  
**Purpose:** Clients can see all their deliverables and their current production status.

- View all deliverables by contract.
- See status: Draft → In Progress → Review → Approved → Completed.
- View assigned tasks (read-only).
- Download completed deliverables.

---

### 12.3 Billing

**URL:** `/client-portal/billing`  
**Purpose:** Client invoice management.

- View all invoices: number, date, amount, status.
- Download invoice PDFs.
- See payment history.
- Overdue invoices are highlighted in red.

---

### 12.4 Reports

**URL:** `/client-portal/reports`  
**Purpose:** Client-facing performance and delivery stats for their account.

- Deliverable completion rate.
- Monthly summary of work done.
- Export as PDF.

---

### 12.5 Purchase

**URL:** `/client-portal/purchase`  
**Purpose:** Allows clients to request additional services or credit top-ups.

- Browse available service add-ons.
- Submit a purchase request.
- Staff are notified to process the request.

---

### 12.6 Settings

**URL:** `/client-portal/settings`  
**Purpose:** Client can update their contact information and portal preferences.

---

## 13. Profile & Account Settings

**URL:** `/profile`  
**Who uses this:** Every logged-in user

### What You Can Do in Profile

| Section | Actions |
|---|---|
| **Personal Info** | Update name, phone, bio |
| **Avatar** | Upload a profile photo |
| **Password** | Change your password |
| **Notification Preferences** | Toggle in-app notifications on/off |
| **Telegram** | Link your personal Telegram account (for direct DMs) |

### How to Update Your Profile

1. Click your avatar (top right of any page) → select **Profile**.
2. Edit any field.
3. Click **Save Changes**.

### How to Change Your Password

1. In Profile, scroll to **Change Password** section.
2. Enter **Current Password**, **New Password**, **Confirm New Password**.
3. Click **Update Password**.

---

## 14. Role Reference & Access Control

| Module | admin | manager | production_manager | production_staff | crm_manager | crm_staff | employee | client |
|---|---|---|---|---|---|---|---|---|
| Dashboard (Home) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ |
| Work > My Day | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ |
| Work > My Tasks | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ |
| Work > Board | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ |
| Work > Deliverables | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ |
| Work > Approvals | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ |
| Work > Reviews | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ |
| CRM > All | ✓ | ✓ | ✗ | ✗ | ✓ | ✓ | ✗ | ✗ |
| CRM > Commission | ✓ | ✓ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ |
| People > All | ✓ | ✓ | ✓ | view own | view own | view own | view own | ✗ |
| People > Approvals | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Studio | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ | view only | ✗ |
| Training > All | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ |
| Reports | ✓ | ✓ | ✓ | view own | ✗ | ✗ | view own | ✗ |
| Insights | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Admin > All | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Client Portal | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ |

---

## 15. Common Workflows — Step by Step

### Workflow A: Staff Daily Routine

```
Start of Day
    │
    ▼
1. Login at /login
    │
    ▼
2. Go to Work > My Day (/work/myday)
    │
    ▼
3. Click "Check In" to record attendance
    │
    ▼
4. Review today's tasks (ordered by priority)
    │
    ▼
5. Start working on the first task:
   - Click the task → status changes to "In Progress"
    │
    ▼
6. When a task is done:
   - Click "Complete" or change status to Done
    │
    ▼
7. If task needs review:
   - Click "Send for Review" → Goes to manager's Review queue
    │
    ▼
8. Add any new tasks for today:
   - Click "+ Add Task" → fill form → Save
    │
    ▼
9. End of day: Click "Check Out"
   - System records hours worked
   - Telegram message sent to group with your daily report
```

---

### Workflow B: Onboarding a New Client (CRM Flow)

```
1. Add Lead
   CRM > Leads > "+ Add Lead"
   Enter company info, assign service interest, set stage = "New"
    │
    ▼
2. Progress the Lead
   Update stage as you engage: New → Qualified → Proposal Sent → Negotiation
    │
    ▼
3. Convert to Client (when deal is won)
   Set stage = "Won" → Click "Convert to Client"
   A client record is created in CRM > Clients
    │
    ▼
4. Create a Contract
   CRM > Contracts > "+ New Contract"
   Select the new client, choose service/package, set dates, value
    │
    ▼
5. Activate the Contract
   Once client signs: set status = "Active", tick "Signed"
    │
    ▼
6. Create Production Bundle
   Work > Deliverables → the active contract appears in the left panel
   Add deliverables per contract (e.g., 10 Instagram posts, 2 videos)
    │
    ▼
7. Assign Tasks
   Inside each deliverable: Add Tasks → Assign to team members
   Tasks appear in assignees' "My Tasks" and "My Day"
    │
    ▼
8. Give Client Portal Access (optional)
   CRM > Clients → find client → "Create Portal Account"
   Copy or Send the portal link to the client
```

---

### Workflow C: Processing a Deliverable from Start to Approval

```
1. Production staff opens "My Day" or "My Tasks"
   Sees task: "Design Instagram Post — TechCorp"
    │
    ▼
2. Clicks "Start" on the task → status: In Progress
    │
    ▼
3. Completes the work, uploads to Approval system
   Work > Approvals > "+ New Approval Request"
   Attaches the file, selects the Approver
    │
    ▼
4. Approval goes to Manager/Approver
   Manager sees it in Work > Approvals (Pending tab)
    │
    ▼
5a. Manager approves:
    Click "Approve" → status: Approved
    Task moves to "Done" automatically
    │
    OR
    │
5b. Manager requests revision:
    Click "Request Revision" → types feedback → Click Send
    Status: Revision
    Staff sees feedback, makes changes, resubmits
    │
    ▼
6. Once Approved, mark Deliverable as Completed
   Work > Deliverables → find deliverable → mark Complete
```

---

### Workflow D: Approving Leave (Manager)

```
1. Employee submits leave request
   People > Leave > "+ Request Leave"
    │
    ▼
2. Manager gets a notification
    │
    ▼
3. Manager goes to People > Leave > "Approvals" tab
   Sees the pending request with dates and reason
    │
    ▼
4. Click "Approve" ✓ or "Reject" ✗
    │
    ▼
5. Employee is notified
   Their leave appears under "My Leaves" as Approved
   The date is blocked in the attendance system (no Absent marking)
```

---

### Workflow E: Setting Up a New Team Member (Admin)

```
1. Create the User Account
   Admin > Users > "+ Add User"
   Fill in name, email, role, department, position
    │
    ▼
2. Set the Role
   Assign appropriate role(s): employee / production_staff / crm_staff etc.
    │
    ▼
3. User receives email with login credentials
    │
    ▼
4. User logs in and sets up their Profile
   Profile page → upload avatar, update phone, preferences
    │
    ▼
5. Assign First Tasks
   Work > Deliverables → assign tasks to the new user
   OR
   Admin > Templates → apply a "New Hire Onboarding" task template to their My Day
```

---

### Workflow F: Publishing Content (Studio Flow)

```
1. Create content in Studio > Calendar
   Click "+ Add Content" → enter details, set status = "Draft"
    │
    ▼
2. Team works on the content
   Studio > Assets → upload the created files
    │
    ▼
3. Submit for internal review
   Change content item status → "In Review"
    │
    ▼
4. Manager reviews in Work > Approvals
   Approves or requests revision
    │
    ▼
5. Once Approved, schedule for publishing
   Status → "Scheduled" with publish date/time
    │
    ▼
6. On publish day, mark as published
   Studio > Publishing → "Mark as Published" → log the live URL
```

---

### Workflow G: Generating and Sending an Invoice

```
1. Contract must be Active in CRM > Contracts
    │
    ▼
2. Click the "Generate Invoice" (receipt icon) on the contract
   Invoice is auto-created with contract details
    │
    ▼
3. Go to CRM > Billing
   Find the new invoice (status: Pending)
    │
    ▼
4. Click "Send" → email is sent to the client with PDF attachment
   Status changes to "Sent"
    │
    ▼
5. Client pays → click "Mark as Paid"
   Status changes to "Paid"
   Client can see payment status in their Client Portal > Billing
```

---

*End of System Guide — BG Operation App v1.0*
