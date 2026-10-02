# BG Operation App V1 - Technical Documentation

> **Agency Management Platform & Digital Vault**  
> Complete technical reference, architecture breakdown, setup guide, and module documentation.

---

## 1. System Overview

**BG Operation App V1** is an all-in-one Agency Management Operating System designed for digital agencies, creative studios, and software consultancies. It unifies operations across:
- **Client & Sales Pipeline (CRM)**: Leads, Deals, Clients, Contracts.
- **Delivery & Execution (Work)**: Projects, Tasks, Sprints, Agile/Kanban Boards, Time Tracking.
- **Creative & Production (Studio)**: Asset Management, Brand Guidelines, Design Approvals.
- **Financial Operations (Finance)**: Invoices, Expenses, Payments, Credit Catalogue.
- **Human Resources (People)**: Employees, Attendance, Leave Requests, Performance.
- **System Administration (Admin)**: User Directory, RBAC Roles & Permissions, System Logs, Notification Broadcasts, Audit Trail.
- **Client Portal**: External portal for client visibility into project progress, invoices, and deliverables.

### Service Ports & Access Points

| Service | Port | Default URL | Description |
|---|---|---|---|
| **Frontend (Next.js 14)** | `5000` | `http://localhost:5000` | Web application UI & Client Portal |
| **Backend API (Laravel 12)** | `7000` | `http://localhost:7000/api` | RESTful API & Sanctum Auth |
| **WebSockets (Laravel Reverb)** | `8080` | `ws://localhost:8080` | Real-time events, chat, live notifications |
| **MySQL Database** | `3306` | `127.0.0.1:3306` (`bg_agency_db`) | Primary relational database |

---

## 2. Architecture & Request Flow

```
                           ┌───────────────────────────┐
                           │      Web Browser / UI     │
                           │   Next.js 14 (Port 5000)  │
                           └─────────────┬─────────────┘
                                         │
                   ┌─────────────────────┴─────────────────────┐
                   │ HTTP / JSON API                           │ WebSocket (Pusher/Echo)
                   ▼                                           ▼
       ┌───────────────────────┐                  ┌─────────────────────────┐
       │   Laravel 12 Backend  │                  │  Laravel Reverb Server  │
       │      (Port 7000)      │                  │       (Port 8080)       │
       └───────────┬───────────┘                  └────────────┬────────────┘
                   │                                           │
                   ├───────────────────┬───────────────────────┘
                   ▼                   ▼
          ┌────────────────┐  ┌──────────────────┐
          │ MySQL Database │  │ Storage / Vault  │
          │ (bg_agency_db) │  │ (Local / S3)     │
          └────────────────┘  └──────────────────┘
```

### Request Flow
1. **Frontend Authentication**: User logs in at `/login`. Request is sent to `POST http://localhost:7000/api/auth/login`.
2. **Token Storage**: Laravel Sanctum returns a Bearer Token stored in `localStorage` / cookie via Zustand auth store.
3. **Protected Navigation**: [ProtectedRoute](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/components/auth/protected-route.tsx) checks user session and role/permission before rendering pages.
4. **API Requests**: Axios client attaches `Authorization: Bearer <token>` and `Accept: application/json` headers on all `/api/*` calls.
5. **Real-Time Updates**: Echo client subscribes to private Reverb channels for notifications, task status shifts, and chat events.

---

## 3. Technology Stack

### Frontend
- **Framework**: [Next.js 14.2.0](https://nextjs.org/) (App Router, React Server & Client Components)
- **Library**: React 18.3.1, TypeScript 5.4+
- **Styling**: Tailwind CSS 3.4.1, CSS Modules, Radix UI primitives (`@radix-ui/*`)
- **State Management**: Zustand 4.5+ (Auth store, UI drawer, notification store)
- **Data Visualization**: Recharts 2.12+ (Charts, revenue trends, burndown metrics)
- **Icons**: Lucide React (`lucide-react`)
- **Forms & Validation**: React Hook Form (`react-hook-form`), Zod
- **Exports & Documents**:
  - Excel: `exceljs`, `xlsx`
  - PowerPoint: `pptxgenjs`
  - PDF: `@react-pdf/renderer`
- **Real-Time Client**: `laravel-echo`, `pusher-js`

### Backend
- **Framework**: [Laravel 12.x](https://laravel.com/)
- **PHP Version**: PHP 8.2+
- **Authentication**: Laravel Sanctum 4.3 (Token-based SPA & API auth)
- **WebSockets / Broadcasting**: Laravel Reverb 1.8
- **Database Engine**: MySQL 8.0+ / MariaDB 10.5+
- **ORM**: Eloquent ORM with dedicated Resource Collections & Form Requests

---

## 4. Project Directory Structure

```
4.BG_Operation_APP_V1/
├── app/                              # Next.js App Router root
│   ├── (auth)/                       # Authentication route group
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   └── forgot-password/page.tsx
│   ├── (dashboard)/                  # Main authenticated application
│   │   ├── layout.tsx                # Master dashboard shell (Sidebar + Header)
│   │   ├── page.tsx                  # Main operations dashboard
│   │   ├── admin/                    # System Administration module
│   │   │   ├── layout.tsx            # Dedicated Admin sub-layout with Top Navigation
│   │   │   ├── page.tsx              # Admin overview dashboard
│   │   │   ├── users/page.tsx        # User accounts & directory
│   │   │   ├── roles/page.tsx        # Roles & granular permissions matrix
│   │   │   ├── contracts/page.tsx    # Master contracts management
│   │   │   ├── notifications/page.tsx# System notification broadcasts
│   │   │   ├── credit-catalogue/page.tsx # Billable credit tiers & catalogue
│   │   │   ├── audit-trail/page.tsx  # System audit trail logs
│   │   │   ├── security/page.tsx     # Security settings & 2FA policies
│   │   │   ├── system-health/page.tsx# Health monitoring & diagnostics
│   │   │   ├── database/page.tsx     # DB backups & maintenance
│   │   │   ├── integrations/page.tsx # External API integrations
│   │   │   └── settings/page.tsx     # Global application settings
│   │   ├── crm/                      # Clients, Leads, Deals, Pipeline
│   │   ├── work/                     # Projects, Tasks, Sprints, Time Tracking
│   │   ├── finance/                  # Invoices, Expenses, Payments
│   │   ├── studio/                   # Creative assets, Brands, Briefs
│   │   ├── people/                   # HR, Employees, Leave, Payroll
│   │   ├── reports/                  # BI Reports, Analytics, Exports
│   │   └── client-portal/            # Client-facing portal views
├── components/                       # Reusable UI & Business components
│   ├── admin/                        # Admin-specific components
│   │   ├── admin-top-nav.tsx         # Responsive sticky top navigation bar
│   │   └── ...
│   ├── auth/                         # ProtectedRoute, AuthGuard
│   ├── navigation/                   # Sidebar, AppHeader, UserNav
│   ├── ui/                           # Radix / Tailwind Atomic UI (Button, Card, Input, etc.)
├── lib/                              # Core utilities & configs
│   ├── api.ts                        # Axios instance with interceptors
│   ├── navigation-config.ts          # Centralized route definitions & RBAC permissions
│   ├── echo.ts                       # Laravel Echo & Reverb initialization
│   └── utils.ts                      # Helpers (cn, formatting, date helpers)
├── backend/                          # Laravel 12 API Project
│   ├── app/
│   │   ├── Http/Controllers/
│   │   │   ├── Admin/                # Admin controllers (User, Role, Audit, Health)
│   │   │   ├── Auth/                 # AuthController, PasswordResetController
│   │   │   ├── CRM/                  # Lead, Deal, Client, Contact controllers
│   │   │   ├── Work/                 # Project, Task, Sprint, Time controllers
│   │   │   ├── Finance/              # Invoice, Expense, Payment controllers
│   │   │   └── ...
│   │   ├── Models/                   # Eloquent models
│   │   └── Events/                   # Broadcast events for Reverb
│   ├── config/                       # Laravel configurations (reverb.php, sanctum.php, etc.)
│   ├── database/
│   │   ├── migrations/               # 150+ database migrations
│   │   └── seeders/                  # Seeders for roles, permissions, demo data
│   ├── routes/
│   │   └── api.php                   # Over 800 API endpoints
│   └── composer.json
├── start-dev.ps1                     # Unified Windows startup script
├── start-dev.bat                     # Windows batch wrapper for start-dev.ps1
└── package.json
```

---

## 5. Development Setup & Launching

### Prerequisites
1. **Node.js**: v18.17.0 or v20+
2. **PHP**: v8.2+ with extensions: `pdo_mysql`, `mbstring`, `openssl`, `curl`, `fileinfo`
3. **Composer**: v2.5+
4. **MySQL**: v8.0+ running on port `3306` with database named `bg_agency_db`

### Quick Start (One Command)
Run the automated PowerShell launcher from the project root:
```powershell
.\start-dev.ps1
```
Or via the `.bat` file:
```cmd
start-dev.bat
```

#### What `start-dev.ps1` does:
1. Validates PHP, Node.js, and Composer installations.
2. Checks port availability for `7000` (Laravel), `8080` (Reverb), and `5000` (Next.js).
3. Clears Laravel caches (`config:clear`, `cache:clear`, `route:clear`).
4. Launches the Laravel API Server (`php artisan serve --port 7000`).
5. Launches the Laravel Reverb WebSocket Server (`php artisan reverb:start --port 8080`).
6. Starts Next.js Dev Server (`npm run dev` on port `5000`).

### Manual Step-by-Step Launch

**Terminal 1 — Backend API:**
```bash
cd backend
php artisan serve --host 0.0.0.0 --port 7000
```

**Terminal 2 — WebSocket Server:**
```bash
cd backend
php artisan reverb:start --host 0.0.0.0 --port 8080
```

**Terminal 3 — Frontend:**
```bash
# In the workspace root
$env:PORT="5000"
$env:HOSTNAME="0.0.0.0"
npm run dev
```

---

## 6. Environment Configuration

### Frontend (`.env.local`)
Create `.env.local` in the project root:
```ini
NEXT_PUBLIC_APP_NAME="BG Operation"
NEXT_PUBLIC_API_URL="http://localhost:7000/api"
NEXT_PUBLIC_REVERB_APP_KEY="bg-agency-key"
NEXT_PUBLIC_REVERB_HOST="localhost"
NEXT_PUBLIC_REVERB_PORT="8080"
NEXT_PUBLIC_REVERB_SCHEME="http"
PORT=5000
```

### Backend (`backend/.env`)
Ensure `backend/.env` is configured:
```ini
APP_NAME="BG Agency Backend"
APP_ENV=local
APP_KEY=base64:...
APP_DEBUG=true
APP_URL=http://localhost:7000
FRONTEND_URL=http://localhost:5000

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=bg_agency_db
DB_USERNAME=root
DB_PASSWORD=

BROADCAST_CONNECTION=reverb

REVERB_APP_ID=bg-agency-id
REVERB_APP_KEY=bg-agency-key
REVERB_APP_SECRET=bg-agency-secret
REVERB_HOST="localhost"
REVERB_PORT=8080
REVERB_SCHEME=http

SANCTUM_STATEFUL_DOMAINS=localhost:5000
SESSION_DOMAIN=localhost
```

---

## 7. Authentication & RBAC (Role-Based Access Control)

### Authentication Scheme
- **Mechanism**: Token-based authentication using **Laravel Sanctum**.
- **Headers**: All authenticated requests require:
  ```http
  Authorization: Bearer <access_token>
  Accept: application/json
  ```
- **Login Endpoint**: `POST /api/auth/login`
- **Logout Endpoint**: `POST /api/auth/logout`
- **User Profile**: `GET /api/auth/me`

### Role Hierarchy
1. **Super Admin**: Complete, unrestricted system access across all modules and settings.
2. **Admin**: Operational management, user provisioning, contract settings, and system monitoring.
3. **Manager**: Team oversight, project delivery, invoice approvals, client relationship management.
4. **Staff / Specialist**: Project task execution, time logging, creative asset uploads.
5. **Client**: Restricted access strictly to their assigned projects, invoices, and contracts.

### Permission Mapping Structure
Permissions are formatted as `module.action` (e.g. `users.view`, `roles.manage`, `contracts.edit`, `billing.view`).
The single source of truth for UI route guarding is defined in [lib/navigation-config.ts](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/lib/navigation-config.ts).

---

## 8. Application Modules

### 1. Operations Dashboard (`/`)
- Unified KPI cards: Active Projects, Team Utilization, Monthly Revenue, Pending Approvals.
- Quick action launcher for tasks, invoices, leads, and client onboardings.
- Live activity feed powered by WebSocket broadcast events.

### 2. CRM & Sales Pipeline (`/crm`)
- **Leads & Deals**: Kanban pipeline stages (Lead -> Qualified -> Proposal -> Negotiation -> Won/Lost).
- **Client Directory**: Client profiles, key contacts, contract values, historical engagements.
- **Proposals & Quotes**: Digital proposal builder with PDF export.

### 3. Work & Project Delivery (`/work`)
- **Projects**: Multi-view project tracker (Gantt, Kanban, Table, Sprints).
- **Tasks**: Priority matrices, sub-tasks, attachments, and automated status transitions.
- **Time Tracking**: Live timers, manual time logs, billable vs non-billable hour breakdowns.

### 4. Financial Operations (`/finance`)
- **Invoices**: Status tracking (Draft, Sent, Paid, Overdue), automated tax & discount calculation.
- **Expenses**: Operational expense tracking, category tags, receipt uploads.
- **Credit Catalogue**: Billable service units, prepaid credit balance management for retainer clients.

### 5. Creative Studio (`/studio`)
- **Digital Asset Management (DAM)**: Cloud asset storage, tag filtering, version history.
- **Brand Guidelines**: Brand kit repository (logos, hex colors, typography, guidelines).

### 6. People & HR (`/people`)
- Employee directory, departments, hire dates, emergency contacts.
- Leave & time-off request approvals workflow.

---

## 9. Admin Area Architecture & Top Navigation Redesign

### Admin Navigation Architecture (5 Canonical Domains)
The Admin workspace organizes all administrative operations into **5 canonical categories** with zero duplicate navigation layers:

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│ Admin Header (h-10 / 40px)                                                                   │
│ [🛡️ Admin] | [Overview] [People & Access] [Services & Pricing] [Workflows] [Governance]     │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

#### Canonical Category Breakdown:
1. **Overview** (`/admin`): Executive Command Center featuring compact 4-card KPI row, Workforce Distribution (58%), Attention Required exception tracking (42%), Recent Admin Activity (68%), and Real Administration Configuration Status (32%). Omits secondary sub-bars for maximum vertical density.
2. **People & Access**: Users & Teams (`/admin/users`), Roles & Permissions (`/admin/roles`), Staff Contracts (`/admin/contracts`).
3. **Services & Pricing**: Service Catalog (`/admin/services`), Credit Catalogue (`/admin/credit-catalogue`), Categories (`/admin/services/categories`), Request Fields (`/admin/services/request-fields`), Deliverables (`/admin/services/deliverable-templates`), Quotations (`/admin/services/quotations`).
4. **Workflows**: Notification Center & Bots (`/admin/notifications`), Reminders & SLA (`/admin/reminders`), Templates & Schedules (`/admin/templates`).
5. **Governance**: Security & Audit Logs (`/admin/audit`), Knowledge Share KPI Settings (`/admin/knowledge-settings`).

### Admin Sub-Pages Matrix

| Route | Component / Path | Description | Required Permission |
|---|---|---|---|
| `/admin` | [app/(dashboard)/admin/page.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/page.tsx) | System Overview Dashboard, user statistics, quick metrics | `admin.view` |
| `/admin/users` | [app/(dashboard)/admin/users/page.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/users/page.tsx) | User directory, invite users, status toggle, role assignment | `users.view` |
| `/admin/roles` | [app/(dashboard)/admin/roles/page.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/roles/page.tsx) | Roles & Permission matrix configuration | `roles.view` |
| `/admin/contracts` | [app/(dashboard)/admin/contracts/page.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/contracts/page.tsx) | Master contracts, e-signature statuses, contract lifecycle | `contracts.view` |
| `/admin/notifications` | [app/(dashboard)/admin/notifications/page.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/notifications/page.tsx) | Broadcast system announcements to user segments | `notifications.manage` |
| `/admin/credit-catalogue` | [app/(dashboard)/admin/credit-catalogue/page.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/credit-catalogue/page.tsx) | Service tiers, hourly rates, prepaid credit packages | `credits.manage` |
| `/admin/audit-trail` | [app/(dashboard)/admin/audit-trail/page.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/audit-trail/page.tsx) | Security logs, model change history, IP tracking | `audit.view` |
| `/admin/security` | [app/(dashboard)/admin/security/page.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/security/page.tsx) | 2FA enforcement, password policies, session timeouts | `security.manage` |
| `/admin/system-health` | [app/(dashboard)/admin/system-health/page.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/system-health/page.tsx) | CPU, Memory, Disk, Queue workers, and DB health | `system.view` |
| `/admin/database` | [app/(dashboard)/admin/database/page.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/database/page.tsx) | Backup snapshots, table sizes, optimization routines | `database.manage` |
| `/admin/integrations` | [app/(dashboard)/admin/integrations/page.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/integrations/page.tsx) | Slack, GitHub, Stripe, AWS S3 API connections | `integrations.manage` |
| `/admin/settings` | [app/(dashboard)/admin/settings/page.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/settings/page.tsx) | Application title, timezone, currencies, email SMTP | `settings.manage` |

---

## 10. Core API Endpoints Reference

The backend defines **812 API routes** in [backend/routes/api.php](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/backend/routes/api.php). Below are primary grouped endpoints:

### Authentication
- `POST /api/auth/login` - Authenticate user, receive Bearer token
- `POST /api/auth/logout` - Revoke current token
- `GET  /api/auth/me` - Fetch authenticated user profile & permissions

### Admin Management
- `GET  /api/admin/dashboard` - Admin KPI metrics (total users, active users, logins)
- `GET  /api/admin/users` - Paginated user accounts list
- `POST /api/admin/users` - Create/Invite new user
- `PUT  /api/admin/users/{id}` - Update user profile, roles, or status
- `GET  /api/admin/roles` - List all roles with attached permissions
- `POST /api/admin/roles` - Create new role with permission mapping
- `GET  /api/admin/system/health` - Diagnostics (memory, DB latency, disk usage)
- `GET  /api/admin/audit-logs` - System audit log records

### Work & Projects
- `GET  /api/work/projects` - List all active projects
- `POST /api/work/projects` - Create new project
- `GET  /api/work/tasks` - Filterable tasks list (by project, sprint, assignee)
- `POST /api/work/tasks` - Create task
- `PUT  /api/work/tasks/{id}/status` - Quick status transition (Kanban drop)

### CRM & Sales
- `GET  /api/crm/clients` - Client organizations
- `GET  /api/crm/deals` - Pipeline deals with stage grouping
- `POST /api/crm/deals` - Create new deal opportunity

### Finance
- `GET  /api/finance/invoices` - Invoices list with payment status filters
- `POST /api/finance/invoices` - Generate new invoice
- `GET  /api/finance/credit-catalogue` - Active credit package catalogue

---

## 11. Database Schema & Key Models

The database contains **157 migration files** structured into the following operational domains:

### Key Tables & Relationships
1. **Users & RBAC**:
   - `users`: `id`, `name`, `email`, `password`, `is_active`, `last_login_at`, `hire_date`, `created_at`, `updated_at` (Note: Does not use soft deletes)
   - `roles`: `id`, `name`, `slug`, `description`
   - `permissions`: `id`, `name`, `slug`, `module`
   - `role_user`: Pivot linking users to roles
   - `permission_role`: Pivot linking roles to permissions
2. **CRM Domain**:
   - `clients`: Organizations and accounts
   - `contacts`: Individual stakeholders per client
   - `deals`: Sales pipeline opportunities
   - `deal_stages`: Configurable pipeline stages
3. **Work Domain**:
   - `projects`: Client projects with budgets and dates
   - `sprints`: Agile development timeboxes
   - `tasks`: Work items with priority, estimation, and assignee
   - `time_logs`: Billable and non-billable tracked durations
4. **Finance Domain**:
   - `invoices`: Master invoice headers
   - `invoice_items`: Line items, quantity, rates, tax
   - `expenses`: Agency operational expenditures
   - `credit_packages`: Pre-purchased retainer credit bundles

---

## 12. Real-Time WebSockets (Laravel Reverb)

Real-time capabilities are driven by **Laravel Reverb**, a high-performance WebSocket server natively built for Laravel.

### Client Configuration
The frontend Echo client is initialized in [lib/echo.ts](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/lib/echo.ts):
```typescript
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

export const echo = new Echo({
    broadcaster: 'reverb',
    key: process.env.NEXT_PUBLIC_REVERB_APP_KEY,
    wsHost: process.env.NEXT_PUBLIC_REVERB_HOST,
    wsPort: process.env.NEXT_PUBLIC_REVERB_PORT ?? 8080,
    wssPort: process.env.NEXT_PUBLIC_REVERB_PORT ?? 8080,
    forceTLS: (process.env.NEXT_PUBLIC_REVERB_SCHEME ?? 'https') === 'https',
    enabledTransports: ['ws', 'wss'],
});
```

### Channel Conventions
- `private-App.Models.User.{id}`: Personal notifications and direct alerts.
- `presence-project.{id}`: Real-time user presence in active project rooms.
- `task-updates`: Broadcasted when task status moves across Kanban columns.

---

## 13. Known Issues & Troubleshooting

### 1. `SQLSTATE[42S22]: Column not found: 1054 Unknown column 'deleted_at'`
- **Cause**: Laravel's `User` model previously imported `SoftDeletes`, but the `users` table migration does not contain a `deleted_at` column.
- **Resolution**: Ensure the Eloquent query or Model does not use the `SoftDeletes` trait, or use raw count queries without `whereNull('deleted_at')`.

### 2. Browser Extension Attribute Warning (`bis_skin_checked`)
- **Cause**: Third-party browser extensions (e.g., Bitwarden, grammar extensions) inject `bis_skin_checked="1"` into the DOM before hydration, causing React to log a mismatch warning.
- **Impact**: Harmless in development. Can be suppressed in development builds or mitigated by running in an Incognito / clean profile during automated tests.

### 3. Port Conflicts (`5000` / `7000` / `8080`)
- If ports are occupied by stale processes on Windows, kill them via PowerShell:
  ```powershell
  # Find PID using port 7000
  Get-NetTCPConnection -LocalPort 7000 -ErrorAction SilentlyContinue | Select-Object OwningProcess
  # Terminate PID
  Stop-Process -Id <PID> -Force
  ```

---

## 14. Naming Rules & Project Conventions

To ensure consistency across frontend, backend, database, and documentation layers, the project strictly adheres to the following naming standards:

### 1. Documentation & Markdown Files
- **Root Main Documentation**: `README.md` (Standard project root entry point)
- **Root Summaries & Changelogs**: `UPPER_SNAKE_CASE.md`
  - Examples: `IMPLEMENTATION_CHANGELOG.md`, `CREDIT_FIX_SUMMARY.md`, `TEST_REPORT_AUTO_GROUPING.md`
- **Official Guides in `Md Document/`**: `UPPER-KEBAB-CASE.md`
  - Examples: `TECHNICAL-DOCUMENTATION.md`, `SYSTEM-GUIDE.md`, `DEPLOYMENT-WINDOWS.md`, `QUICK-REFERENCE.md`
- **Module Feature Specs**: `snake_case_spec.md`
  - Examples: `monthly_master_report_module_spec.md`

### 2. Frontend Conventions (Next.js & TypeScript)
- **App Router Directories**: `kebab-case`
  - Examples: `app/(dashboard)/admin/credit-catalogue/`, `app/(dashboard)/admin/system-health/`
- **App Router Special Files**: Lowercase standard Next.js conventions
  - `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`
- **React Components**: `PascalCase.tsx` or `kebab-case.tsx`
  - Examples: `AdminTopNav.tsx`, `UserNav.tsx`, `ProtectedRoute.tsx`, `admin-top-nav.tsx`
- **Custom Hooks**: `camelCase` prefixed with `use`
  - Examples: `useAuth()`, `useEcho()`, `useMediaQuery()`, `useDebounce()`
- **Zustand State Stores**: `use*Store.ts` in `camelCase`
  - Examples: `useAuthStore.ts`, `useNotificationStore.ts`, `useUIStore.ts`
- **Utility & Config Files**: `kebab-case.ts`
  - Examples: `navigation-config.ts`, `api.ts`, `utils.ts`, `echo.ts`
- **TypeScript Types & Interfaces**: `PascalCase`
  - Examples: `User`, `Role`, `Permission`, `Project`, `InvoiceItem`

### 3. Backend Conventions (Laravel 12 & PHP)
- **Eloquent Models**: Singular `PascalCase`
  - Examples: `User.php`, `Project.php`, `Deal.php`, `Invoice.php`, `CreditPackage.php`
- **Controllers**: `PascalCase` with `Controller` suffix
  - Examples: `UserController.php`, `RoleController.php`, `CreditCatalogueController.php`
- **Form Request Classes**: `PascalCase` prefixed with action verb and suffixed with `Request`
  - Examples: `StoreUserRequest.php`, `UpdateRoleRequest.php`, `CreateInvoiceRequest.php`
- **API Resource Collections**: `PascalCase` with `Resource` suffix
  - Examples: `UserResource.php`, `ProjectCollection.php`
- **Broadcast Events**: `PascalCase` past-tense or state change verb
  - Examples: `TaskStatusUpdated.php`, `InvoiceSent.php`, `UserStatusChanged.php`
- **Migration Files**: `YYYY_MM_DD_HHMMSS_action_target_table.php`
  - Examples: `2024_01_01_000000_create_credit_packages_table.php`, `2024_02_15_000001_add_status_to_invoices_table.php`

### 4. Database & SQL Conventions
- **Tables**: Plural `snake_case`
  - Examples: `users`, `roles`, `permissions`, `projects`, `tasks`, `invoices`, `credit_packages`
- **Pivot Tables**: Singular model names joined by underscore in alphabetical order
  - Examples: `permission_role`, `role_user`, `client_contact`
- **Primary Key**: `id` (Auto-incrementing unsigned big integer or UUID)
- **Foreign Keys**: Singular referenced entity name suffixed with `_id`
  - Examples: `user_id`, `project_id`, `client_id`, `assigned_to_id`
- **Boolean Columns**: Prefixed with `is_`, `has_`, `can_`, or `should_`
  - Examples: `is_active`, `is_billable`, `is_primary`, `has_2fa`, `can_approve`
- **Date & Timestamp Columns**:
  - Timestamps: Suffixed with `_at` (`created_at`, `updated_at`, `last_login_at`, `signed_at`)
  - Pure Dates: Suffixed with `_date` (`hire_date`, `due_date`, `invoice_date`)
- **Status & Enum Fields**: Lowercase `snake_case` string literals
  - Examples: `'in_progress'`, `'pending_approval'`, `'paid'`, `'completed'`

### 5. API & Routing Conventions
- **API Endpoints**: Lowercase plural `kebab-case`
  - Examples: `/api/admin/credit-catalogue`, `/api/work/time-logs`, `/api/finance/invoices`
- **HTTP Methods & Resource Semantics**:
  - `GET /items`: Fetch paginated list
  - `GET /items/{id}`: Fetch single record
  - `POST /items`: Create record
  - `PUT /items/{id}`: Full update of record
  - `PATCH /items/{id}`: Partial update (e.g. status transition)
  - `DELETE /items/{id}`: Remove record
- **Permission Slugs**: `module.action` format in lowercase
  - Examples: `users.view`, `users.create`, `roles.manage`, `contracts.sign`, `invoices.export`

### 6. Environment Variables & Constants
- **Configuration Keys**: `UPPER_SNAKE_CASE`
  - Examples: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_REVERB_PORT`, `DB_CONNECTION`, `SANCTUM_STATEFUL_DOMAINS`

---

## 15. Appendix: Key File References

| Purpose | File Path |
|---|---|
| Navigation & Route Permissions | [lib/navigation-config.ts](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/lib/navigation-config.ts) |
| Admin Layout Shell | [app/(dashboard)/admin/layout.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/layout.tsx) |
| Admin Top Navigation Component | [components/admin/admin-top-nav.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/components/admin/admin-top-nav.tsx) |
| Axios API Client & Interceptors | [lib/api.ts](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/lib/api.ts) |
| Route Guard & Permission Verifier | [components/auth/protected-route.tsx](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/components/auth/protected-route.tsx) |
| Backend API Routes Definition | [backend/routes/api.php](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/backend/routes/api.php) |
| Unified Windows Launcher | [start-dev.ps1](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/start-dev.ps1) |

