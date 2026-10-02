# Client Portal & Telegram Mini App — Implementation Guide

---

## Overview

When a staff member opens `/work/projects`, every client that has a linked CRM record can now be given **two access paths** to view their own projects and submit requests:

| Access Method | How it works |
|---|---|
| **Web Portal** | Staff generates a magic-link → client clicks it → lands on `/client-portal` |
| **Telegram Bot / Mini App** | Staff shares a Telegram deep-link → client starts the bot → linked to their profile |

Both paths let the client:
- View all their projects and task progress
- See budget usage
- Submit new requests (goes into the Approvals queue)

---

## What Was Added

### 1. Database Migrations

**`2026_02_27_000001_add_portal_fields_to_crm_clients_table.php`**

Adds 4 columns to the `crm_clients` table:

| Column | Type | Purpose |
|---|---|---|
| `portal_token` | `varchar(64)` UNIQUE | SHA-256 hash of the magic-link token |
| `portal_token_expires_at` | `timestamp` | Token expiry (default: 90 days) |
| `telegram_chat_id` | `varchar(64)` | Stores the client's Telegram chat ID once they start the bot |
| `user_id` | `bigint FK → users` | Links the CRM client to a Laravel user account |

---

**`2026_02_27_000002_add_source_and_telegram_username.php`**

| Table | Column | Purpose |
|---|---|---|
| `approvals` | `source varchar(30)` | Tracks where the request came from: `web`, `client_portal`, `telegram` |
| `notification_settings` | `telegram_bot_username varchar(100)` | Stores your bot's `@username` for building deep-links |

---

### 2. Backend — Models Updated

#### `App\Models\CrmClient`
- Added `portal_token`, `portal_token_expires_at`, `telegram_chat_id`, `user_id` to `$fillable`
- Added `portal_token_expires_at` to `$casts` (casts to `datetime`)
- Added `$hidden = ['portal_token']` — the raw hash is never exposed in API responses
- Added `user()` relationship (`belongsTo User`)

#### `App\Models\Approval`
- Added `source` to `$fillable`

#### `App\Models\NotificationSetting`
- Added `telegram_bot_username` to `$fillable`

---

### 3. Backend — New Controllers

#### `App\Http\Controllers\Api\ClientPortalController`

| Method | Route | Auth | Purpose |
|---|---|---|---|
| `info()` | `GET /api/client-portal/info?token=xxx` | Public | Preview client name without logging in |
| `auth()` | `POST /api/client-portal/auth` | Public | Exchange magic-link token for a Sanctum Bearer token |
| `me()` | `GET /api/client-portal/me` | Bearer | Return client profile + all linked projects + tasks |
| `submitRequest()` | `POST /api/client-portal/request` | Bearer | Submit a new request → creates an Approval record |
| `generateInvite()` | `POST /api/work/crm-clients/{id}/generate-invite` | Staff (Sanctum) | Generate a fresh portal token + auto-create user account |

**How the magic link works:**
1. Staff calls `generateInvite(clientId)` → backend generates a random 48-char token
2. The raw token is returned **once** to staff
3. The SHA-256 hash of that token is stored in `crm_clients.portal_token`
4. The raw token is embedded in the portal URL: `/client-portal?token=<raw>`
5. When the client clicks the link, `auth()` hashes the token, compares to DB, and issues a Sanctum token scoped to `client-portal`

---

#### `App\Http\Controllers\Api\TelegramWebhookController`

| Method | Route | Auth | Purpose |
|---|---|---|---|
| `handle()` | `POST /api/telegram/webhook` | Public (Telegram calls this) | Processes all incoming Telegram bot messages |
| `setWebhook()` | `POST /api/work/telegram/set-webhook` | Staff | Registers the webhook URL with Telegram |
| `miniAppLink()` | `GET /api/work/telegram/mini-app-link/{id}` | Staff | Returns the `t.me/YOUR_BOT` link for a client |

**Telegram bot commands the client can use:**

| Command | What it does |
|---|---|
| `/start <token>` | Links Telegram chat_id to the CRM client record |
| `/status` | Shows a summary of all active projects |
| `/tasks` | Lists the 10 most recent open tasks |
| `/request` | Shows portal URL + explains how to use `REQUEST:` prefix |
| `REQUEST: [text]` | Free-text shortcut to submit a request directly in chat |

---

### 4. Backend — `ProjectController` updated

`formatProject()` now includes in every project's `crm_client` object:

```json
{
  "id": 5,
  "company_name": "TechCorp",
  "contact_name": "John",
  "email": "john@techcorp.com",
  "portal_active": true,
  "telegram_connected": true,
  "telegram_chat_id": "123456789"
}
```

This lets the frontend show live access status per client without any extra API calls.

---

### 5. Backend — Routes Added (`routes/api.php`)

```
# Public (no authentication)
POST   /api/client-portal/auth       ← magic-link login
GET    /api/client-portal/info       ← preview client name
POST   /api/telegram/webhook         ← Telegram bot webhook

# Authenticated client (Sanctum Bearer, scope: client-portal)
GET    /api/client-portal/me         ← client dashboard data
POST   /api/client-portal/request    ← submit request

# Authenticated staff (Sanctum Bearer, any role)
POST   /api/work/crm-clients/{id}/generate-invite   ← generate magic-link
POST   /api/work/telegram/set-webhook               ← register bot webhook
GET    /api/work/telegram/mini-app-link/{id}        ← get bot deep-link for client
```

---

### 6. Frontend — `lib/work-api.ts`

Added to `projectsApi`:
```ts
projectsApi.generateClientInvite(crmClientId)
// Returns: { token, portal_url, expires_at, client: { ... } }
```

Added new export `clientPortalApi`:
```ts
clientPortalApi.login(token)       // POST /client-portal/auth
clientPortalApi.info(token)        // GET  /client-portal/info
clientPortalApi.me()               // GET  /client-portal/me
clientPortalApi.submitRequest(...)  // POST /client-portal/request
```

---

### 7. Frontend — `/work/projects` page changes

#### `CrmClientOption` type expanded
Added: `telegram_chat_id`, `portal_active`, `telegram_connected`

#### `ClientGroup` type expanded
Added: `crm_client_id`, `crm_client` (full object with access status)

#### New state: `clientAccessModal`
```tsx
const [clientAccessModal, setClientAccessModal] = useState<ClientGroup | null>(null)
```

#### New button in Client Header bar
A **"Client Access"** button (with shield icon) added next to "Request" and "New Project".

#### New `ClientAccessModal` component
When staff clicks "Client Access":
- Shows current status: Portal Active ✓ / Telegram Connected ✓
- Shows client's email
- Warns if no CRM client is linked or no email on file
- **Generate Access Link** button calls `generateClientInvite()`
- On success shows:
  - **Web Portal Link** with copy button
  - **Telegram Mini App deep-link** with copy + open buttons (only if `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` is set)
  - Expiry date of the link

#### Sidebar portal/Telegram status badges
Each client in the left sidebar now shows small `Portal ✓` and `TG ✓` badges when access is active.

---

### 8. Frontend — `/client-portal` page (new)

**File:** `app/client-portal/page.tsx`  
**File:** `app/client-portal/layout.tsx`

This is a **standalone public page** — it does NOT go through the dashboard layout or `ProtectedRoute`.

#### Flow:
```
URL: /client-portal?token=<magic-token>
          ↓
    Auto-calls POST /api/client-portal/auth
          ↓
    Stores Sanctum token as client_portal_token in localStorage
          ↓
    Calls GET /api/client-portal/me
          ↓
    Renders client dashboard
```

#### If no token in URL:
- Shows a manual token entry form
- Client can paste their token manually
- Link to Telegram bot shown if `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` is set

#### Dashboard shows:
- Summary stats (Active Projects, Open Tasks, Completed Tasks)
- Telegram connection CTA (if not yet connected)
- Project cards with:
  - Task progress breakdown (Pending / In Progress / Review / Completed)
  - Budget usage bar with remaining budget
  - Expandable task list
  - **Submit Request** button per project

#### Uses its own `portalFetch()` helper
Uses `client_portal_token` from localStorage (not `auth_token`), so it never conflicts with the staff session.

---

## Environment Variables Needed

Add these to your `.env` (backend) and `.env.local` (frontend):

```env
# Backend .env
FRONTEND_URL=http://localhost:5000
TELEGRAM_BOT_USERNAME=your_bot_username   # without @

# Frontend .env.local (Next.js)
NEXT_PUBLIC_TELEGRAM_BOT_USERNAME=your_bot_username
```

---

## Setup Steps (One-Time)

### Step 1 — Set Telegram webhook
After deploying, call this from an admin-authenticated session:
```
POST /api/work/telegram/set-webhook
```
This registers `https://yourdomain.com/api/telegram/webhook` with Telegram.

### Step 2 — Configure Telegram bot username
In Admin → Notifications settings, fill in the **Bot Username** field (the new field added).

### Step 3 — Generate invite for a client
1. Go to `/work/projects`
2. Select a client in the sidebar
3. Click **Client Access** in the client header
4. Click **Generate Access Link**
5. Copy the **Web Portal Link** and send via email
6. Copy the **Telegram Link** and send via Telegram/WhatsApp

### Step 4 — Client onboarding
**Via web:** Client clicks the magic link → auto-logs in → sees their projects

**Via Telegram:** Client starts the bot → sends `/start <token>` (embedded in the deep-link) → bot confirms linkage → client can use commands any time

---

## Data Flow Summary

```
Staff generates invite (ProjectsPage → ClientAccessModal)
    ↓
POST /api/work/crm-clients/{id}/generate-invite
    ↓ Laravel creates portal_token hash in crm_clients
    ↓ Creates user account (role: client) if email exists
    ↓ Returns raw token + portal URL + Telegram link
    ↓
Staff sends links to client
    ↓
━━━━━━━━━━━ CLIENT: WEB PORTAL ━━━━━━━━━━━
Client opens /client-portal?token=xxx
    ↓
POST /api/client-portal/auth (hashes token, finds client, issues Bearer)
    ↓
GET  /api/client-portal/me   (returns projects + tasks)
    ↓
Client submits request
    ↓
POST /api/client-portal/request → creates Approval (source: client_portal)
    ↓
Staff sees it in /work/approvals

━━━━━━━━━━━ CLIENT: TELEGRAM ━━━━━━━━━━━
Client opens t.me/bot?start=xxx → sends /start xxx
    ↓
POST /api/telegram/webhook
    ↓ Hashes token, finds client, saves telegram_chat_id
    ↓
Client sends: REQUEST: new banner design
    ↓
Bot creates Approval (source: telegram)
    ↓
Staff sees it in /work/approvals
```

---

## Files Changed / Created

| File | Change |
|---|---|
| `backend/database/migrations/2026_02_27_000001_*` | NEW — portal fields on crm_clients |
| `backend/database/migrations/2026_02_27_000002_*` | NEW — source + telegram_bot_username |
| `backend/app/Models/CrmClient.php` | UPDATED — new fillable/casts/relations |
| `backend/app/Models/Approval.php` | UPDATED — source in fillable |
| `backend/app/Models/NotificationSetting.php` | UPDATED — telegram_bot_username |
| `backend/app/Http/Controllers/Api/ClientPortalController.php` | NEW |
| `backend/app/Http/Controllers/Api/TelegramWebhookController.php` | NEW |
| `backend/app/Http/Controllers/Api/Work/ProjectController.php` | UPDATED — formatProject() |
| `backend/app/Http/Controllers/Api/Admin/NotificationController.php` | UPDATED — validation |
| `backend/routes/api.php` | UPDATED — 7 new routes |
| `lib/work-api.ts` | UPDATED — generateClientInvite + clientPortalApi |
| `app/(dashboard)/work/projects/page.tsx` | UPDATED — ClientAccessModal + status badges |
| `app/client-portal/page.tsx` | NEW — public client portal page |
| `app/client-portal/layout.tsx` | NEW — Suspense wrapper layout |
