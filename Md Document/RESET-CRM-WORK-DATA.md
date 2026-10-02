# reset:crm-work-data — Test Data Reset Command

Truncates all CRM client, contract, and task-related data so you can retest `/crm/clients` and `/work/contracts` from a clean state.

---

## Usage

```bash
# With confirmation prompt
php artisan reset:crm-work-data

# Skip confirmation (CI / scripted resets)
php artisan reset:crm-work-data --force
```

Run from the `backend/` directory.

---

## Tables Cleared

| Table | Description |
|---|---|
| `contract_period_quotas` | Quota rows per deliverable type per billing period |
| `contract_periods` | Monthly billing periods for CRM contracts |
| `prod_task_assignees` | Assignee records for production tasks |
| `prod_task_comments` | Comments on production tasks |
| `prod_task_attachments` | Attachments on production tasks |
| `prod_subtasks` | Subtasks under production tasks |
| `prod_tasks` | Production tasks (Studio board) |
| `prod_deliverables` | Deliverable items linked to contracts |
| `prod_request_inbox` | Client content requests |
| `prod_milestones` | Contract milestones |
| `client_portal_users` | Portal login accounts for clients |
| `client_confirmations` | Client approval/revision confirmation logs |
| `approvals` | Work approval records (tasks & contracts) |
| `crm_contracts` | CRM contracts (`/work/contracts`) |
| `contracts` | Legacy work contracts table |
| `crm_clients` | CRM clients (`/crm/clients`) |
| `tasks` | General work-board tasks |

---

## What It Does NOT Clear

| Kept | Reason |
|---|---|
| `crm_leads` | Lead pipeline data is independent |
| `crm_invoices` | Financial records — clear manually if needed |
| `projects` | Project board data is independent |
| `users` / `staff` | Auth data is never touched |
| `studio_*` / `video_productions` | Studio content is independent |
| `services` / `packages` | Lookup/master data |

---

## Command File

```
backend/app/Console/Commands/ResetCrmWorkData.php
```

---

## Last Run (2026-03-17)

| Table | Rows cleared |
|---|---|
| contract_period_quotas | 6 |
| contract_periods | 2 |
| prod_task_assignees | 36 |
| prod_subtasks | 148 |
| prod_tasks | 61 |
| prod_deliverables | 8 |
| prod_request_inbox | 10 |
| crm_contracts | 5 |
| crm_clients | 4 |
| tasks | 23 |
