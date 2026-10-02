# Release v1.6.0: Sidebar Redesign, RBAC Matrix Realignment & Navigation Standardisation

| Attribute | Details |
| :--- | :--- |
| **Document ID** | `DOC-REL-20261002-V1.6.0` |
| **Version** | `v1.6.0` |
| **Status** | `ACTIVE` |
| **Release Date** | `2026-10-02` |
| **Last Updated** | `2026-10-02 15:30:00 UTC+7` |
| **Author / Agent** | `Antigravity AI Agent` |
| **Target Scope** | `Left Navigation Menu, Roles & RBAC System, People & Training Hubs, Recycle Bin Relocation, Dashboard Layout` |
| **Verification Status** | `Verified (TypeScript Exit 0, DB Migration & Seeder Synced, Git Origin Synced)` |

---

## 1. Executive Summary

Release v1.6.0 delivers a comprehensive aesthetic and functional modernization of the primary application navigation, purges obsolete and deleted modules from the role-based access control (RBAC) database and interface, standardizes top-navigation layouts across the Organization (People) and Training sections following the Reports hub architectural pattern, and relocates the Recycle Bin under the Admin governance suite with edge-to-edge responsive styling.

Prior to this release, the sidebar suffered from heavy solid-blue active tabs, raw unstyled notification counters (`11 | 2`), a 500px empty vertical void, and an awkward footer where notification badges collided with theme controls. Furthermore, the Roles & Permissions matrix displayed defunct modules (`Content Studio`, `Dev / AI`, `Insights & Analytics`, `IT Support`) that had previously been removed from the platform, causing administrative confusion and security inconsistencies.

Release v1.6.0 solves these issues holistically by establishing a clean, 10-module RBAC source of truth, modernizing sidebar interaction aesthetics (Linear-style active indicators, capsule dual pill badges, live workspace status pulse card), and aligning all sub-hubs under consistent top-navigation layouts.

---

## 2. Core Pillars of the Release

### Pillar 1: Left Menu Sidebar Redesign & Optimization
- **Linear/Stripe-Inspired Active State**: Replaced the outdated solid bright-blue block with a soft-tint background (`bg-primary/10 text-primary dark:bg-primary/15 font-semibold`) and an accent indicator bar on the left edge (`w-1 h-5 rounded-r-full bg-primary`).
- **Capsule Pill Badges**: Replaced raw, floating numbers with sleek, rounded capsule pills (`11 / 2` for work/inbox alerts with amber and emerald color accents, bordered container, and clean spacing).
- **Interactive Search with Shortcut**: Added `⌘K` keyboard badge and built instant real-time client-side navigation filtering with an instant clear (`×`) button.
- **Section Structural Hierarchy**: Added bold uppercase tracking and hairline divider rules (`h-px flex-1 ml-2.5 bg-border/40`) across `OVERVIEW`, `OPERATIONS`, and `MANAGEMENT`.
- **Digital Vault Live Ops Pulse Widget**: Eliminated the dead 500px void between navigation and footer by introducing an operational pulse card with green pulsing status indicator and direct shortcuts to *My Day Focus* (`/work/myday`) and *Reports Hub* (`/reports`).
- **Balanced Footer Utility Dock**: Upgraded the user profile card with an avatar online status dot (`bg-emerald-500`) and structured the footer dock into a balanced utility row for the Notifications bell, Sun/Moon theme switcher, and Logout.

---

### Pillar 2: RBAC Matrix Realignment & Obsolete Module Purge
- **Purged 4 Defunct Modules (21 Permissions)**:
  - `studio` (Content Studio — 11 permissions)
  - `dev-ai` (Dev / AI — 7 permissions)
  - `insights` (Insights & Analytics — 1 permission)
  - `it-support` (IT Support — 2 permissions)
- **Purged Obsolete Page Function Permissions**:
  - `work.strategy.view` and `work.strategy.manage` (Ops Strategy page deleted)
  - `work.approve` (Approvals standalone route merged)
  - `admin.hr-dashboard.view` (HR dashboard belongs under `/people`)
- **Strict 10 Active Modules Standard**:
  The system permissions matrix now strictly mirrors the active application modules:
  1. `dashboard` (Dashboard Overview)
  2. `users` (Users & Access)
  3. `people` (Organization / HR)
  4. `crm` (CRM & Sales Pipeline)
  5. `work` (Work, Contracts & Delivery)
  6. `finance` (Finance & Accounting)
  7. `training` (Training & Knowledge)
  8. `reports` (Operational & Executive Reports)
  9. `admin` (Admin & Settings)
  10. `client_portal` (External Client Portal)
- **Database & Seeder Synchronization**:
  - Rewrote [`RolesAndPermissionsSeeder.php`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/backend/database/seeders/RolesAndPermissionsSeeder.php) to automatically purge obsolete records, seed only active permissions, and sync clean role assignments.
  - Flushed Laravel permission cache (`Cache::flush()`).
  - Added `VALID_MODULES` guard in [`app/(dashboard)/admin/roles/page.tsx`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/roles/page.tsx) so stale client caches never render ghost tabs.

---

### Pillar 3: Organization & Training Top-Nav Standardization
- **Pattern Alignment with Reports Hub**: Replaced deep accordion sidebar nesting with clean top navigation bars:
  - **Organization (People)**: Created [`components/people/people-top-nav.tsx`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/components/people/people-top-nav.tsx) and [`app/(dashboard)/people/layout.tsx`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/people/layout.tsx) linking *Organization Hub*, *Daily Attendance*, *Leave Requests*, *Holiday Calendar*, *Monthly Register*, *Employee Report*, and *Department Report*.
  - **Training**: Created [`components/training/training-top-nav.tsx`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/components/training/training-top-nav.tsx) and [`app/(dashboard)/training/layout.tsx`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/training/layout.tsx) linking *Training Hub*, *Programs & Courses*, *Consulting Sessions*, and *Knowledge Share*.

---

### Pillar 4: Recycle Bin Relocation to Admin & Full-Fit Layouts
- **Recycle Bin Relocation**: Moved the Recycle Bin from `/work/recycle-bin` to [`/admin/recycle-bin`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/recycle-bin/page.tsx), categorizing its permission under **Admin & Settings**.
- **Edge-to-Edge Responsive Layout**:
  - Upgraded [`/admin/recycle-bin`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/recycle-bin/page.tsx) to full-fit responsive design without vertical clipping or awkward horizontal overflows.
  - Removed restrictive `h-screen max-h-screen overflow-hidden` and `max-w-[1920px]` constraints on the primary Dashboard (`app/(dashboard)/page.tsx`), enabling natural full-screen scaling on 2K/4K displays.

---

## 3. Modified Files Inventory

| File Path | Nature of Changes |
| :--- | :--- |
| [`components/layout/sidebar.tsx`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/components/layout/sidebar.tsx) | Complete sidebar aesthetic redesign, badge pills, live ops card, dock footer. |
| [`app/(dashboard)/admin/roles/page.tsx`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/roles/page.tsx) | Removed defunct modules, updated `PERM_SORT_ORDER`, added `VALID_MODULES` guard. |
| [`backend/database/seeders/RolesAndPermissionsSeeder.php`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/backend/database/seeders/RolesAndPermissionsSeeder.php) | Cleaned permission seeds, purged 25 obsolete permissions, updated role assignments. |
| [`app/(dashboard)/admin/recycle-bin/page.tsx`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/admin/recycle-bin/page.tsx) | Created full-fit responsive Recycle Bin under Admin governance suite. |
| `app/(dashboard)/work/recycle-bin/page.tsx` | Deleted old redundant location. |
| [`lib/navigation-config.ts`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/lib/navigation-config.ts) | Updated navigation tree, added Recycle Bin to Admin category, top-nav configs. |
| [`app/(dashboard)/people/layout.tsx`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/people/layout.tsx) | Added persistent People layout with sticky top navigation. |
| [`components/people/people-top-nav.tsx`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/components/people/people-top-nav.tsx) | Sub-nav bar for all Organization pages. |
| [`app/(dashboard)/training/layout.tsx`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/training/layout.tsx) | Added persistent Training layout with sticky top navigation. |
| [`components/training/training-top-nav.tsx`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/components/training/training-top-nav.tsx) | Sub-nav bar for all Training pages. |
| [`app/(dashboard)/page.tsx`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/app/(dashboard)/page.tsx) | Removed viewport lock; full-fit responsive edge-to-edge dashboard layout. |
| [`package.json`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/package.json) | Version bumped to `1.6.0`. |

---

## 4. Verification & Quality Assurance

- **TypeScript Compilation**: `npx tsc --noEmit` passed with 0 errors.
- **Database Seeder**: `php artisan db:seed --class=RolesAndPermissionsSeeder` completed with 0 errors.
- **Active Permissions Total**: Exactly 115 active permissions grouped into 10 clean modules.
- **Git State**: Committed and pushed to local network git repository (`X:/4.BG_Operation_APP_V1.git`) with tag `v1.6.0`.
