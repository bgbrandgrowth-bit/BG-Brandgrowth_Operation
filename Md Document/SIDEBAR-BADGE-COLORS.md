# Sidebar Badge Color System

This document defines the color rules for all count badges in the sidebar navigation.
Badges are plain **bold numbers** — no background, no border-radius — just a colored count.

---

## How It Works

Badges are rendered by `renderAlertBadge()` in `components/layout/sidebar.tsx`.

Color priority (highest wins):
1. **Per-alert-id override** — `ALERT_ID_COLOR` map (most specific)
2. **Per-signal color** — `SIGNAL_COLOR` map (category default)
3. **Fallback** — `#6b7280` (gray)

---

## Signal Colors — `SIGNAL_COLOR`

These apply to all alerts sharing a signal type unless overridden by ID.

| Signal | Color Name | Hex | Meaning |
|---|---|---|---|
| `overdue` | Red | `#ef4444` | Past-due tasks or deliverables |
| `review` | Purple | `#a855f7` | Stalled in review (48h+) |
| `unassigned` | Amber | `#f59e0b` | Items needing an assignee |
| `requests` | Emerald | `#10b981` | Incoming / new requests |
| `contract` | Cyan | `#06b6d4` | New contract activity |
| `expiry` | Pink | `#ec4899` | Contract expiring soon |
| `leave` | Lime | `#84cc16` | Pending leave requests |
| `event` | Violet | `#8b5cf6` | Upcoming events / calendar |

---

## Per-Alert-ID Overrides — `ALERT_ID_COLOR`

Use these to give a specific alert a different color from its signal default.

| Alert ID | Color Name | Hex | Reason |
|---|---|---|---|
| `work_today_tasks` | Orange | `#f97316` | Due today — urgent but not overdue |
| `work_today_deliverables` | Orange | `#f97316` | Due today — urgent but not overdue |
| `work_week_tasks` | Blue | `#3b82f6` | Due this week — plan ahead |
| `work_week_deliverables` | Blue | `#3b82f6` | Due this week — plan ahead |
| `my_work_new_assignments` | Emerald | `#10b981` | Incoming assignment to me |
| `work_new_requests` | Emerald | `#10b981` | Incoming inbox requests |
| `work_inbox_not_converted` | Orange | `#f97316` | Approved but not yet acted on |

---

## Color Summary (quick reference)

| Color | Hex | When to use |
|---|---|---|
| 🔴 Red | `#ef4444` | **Overdue** — already past deadline |
| 🟠 Orange | `#f97316` | **Today / Needs action** — due today or pending conversion |
| 🔵 Blue | `#3b82f6` | **This week** — coming up soon |
| 🟢 Emerald | `#10b981` | **Incoming / New** — new requests or assignments |
| 🟣 Purple | `#a855f7` | **Stalled** — stuck in review |
| 🟡 Amber | `#f59e0b` | **Unassigned** — nobody assigned yet |
| 🩵 Cyan | `#06b6d4` | **Contract** — new contract activity |
| 🩷 Pink | `#ec4899` | **Expiry** — contract expiring |
| 🟩 Lime | `#84cc16` | **Leave** — leave request pending |
| 🔮 Violet | `#8b5cf6` | **Event** — upcoming calendar event |

---

## How to Add a New Badge Color

### Step 1 — Add the alert in `contexts/alerts-context.tsx`

```ts
next.push({
  id: "my_new_alert_id",         // unique string
  severity: "warning",            // "error" | "warning" | "info"
  signal: "requests",             // existing signal or new one
  title: "My Alert Title",
  description: "Description shown in tooltip or panel",
  href: "/work/some-page",
  count: someCount,
  dedupe_key: "optional_dedup",   // optional: groups similar alerts
})
```

### Step 2 — Register the color in `components/layout/sidebar.tsx`

**Option A — use an existing signal** (no code change needed if signal already exists in `SIGNAL_COLOR`)

**Option B — override by ID** (add to `ALERT_ID_COLOR`):
```ts
const ALERT_ID_COLOR: Record<string, string> = {
  // ...existing entries...
  my_new_alert_id: "#f97316",  // orange — add your hex here
}
```

**Option C — add a new signal** (add to `SIGNAL_COLOR` and to the `signal` union type in `contexts/alerts-context.tsx`):
```ts
// In sidebar.tsx
const SIGNAL_COLOR: Record<string, string> = {
  // ...existing entries...
  my_signal: "#14b8a6",   // teal — new signal category
}

// In contexts/alerts-context.tsx — update the signal union type:
signal: "overdue" | "review" | "unassigned" | "requests" | "contract" | "expiry" | "leave" | "event" | "my_signal"
```

### Step 3 — Extend `ProductionStats` if backed by a new count

In `lib/production-api.ts`:
```ts
export interface ProductionStats {
  // ...existing fields...
  my_new_count: number;
}
```

And add the matching field to the backend `stats()` method in
`backend/app/Http/Controllers/Api/Work/ProductionController.php`.

---

## Files to Edit

| File | Purpose |
|---|---|
| `contexts/alerts-context.tsx` | Push new alert objects, update signal union type |
| `components/layout/sidebar.tsx` | Add color to `SIGNAL_COLOR` or `ALERT_ID_COLOR` |
| `lib/production-api.ts` | Extend `ProductionStats` interface |
| `backend/.../ProductionController.php` | Add count to `stats()` query |
