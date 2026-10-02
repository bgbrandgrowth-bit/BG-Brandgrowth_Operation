## Credit Display Issue - LBC Client - RESOLVED ✅

### Problem
The LBC client was seeing **0/0 credits** in the client portal request page, despite having purchased contracts with credit allocations:
- **Starter Package**: Should show 259 credits, but showed 0/0
- **Scale Package**: Should show 100 credits, but showed 0/0

### Root Cause
The `ContractPeriod` records for both contracts had `credits_allocated = 0` instead of the package's `monthly_credits` value.

**Why this happened:**
The `CrmContract::generatePeriods()` method was creating ContractPeriod records WITHOUT setting credit fields:
```php
// OLD: Missing credit information
$period = ContractPeriod::firstOrCreate(
    ['crm_contract_id' => $this->id, 'period_month' => $monthKey],
    [
        'period_start' => ...,
        'period_end' => ...,
        'request_cutoff' => ...,
        'status' => 'open',
        // ❌ NO credits_allocated field!
    ]
);
```

When the purchase endpoint later tried to use `firstOrCreate()` with `credits_allocated`, the record already existed, so it was never updated.

### Solution Implemented

**1. Fixed the LBC client data (completed)**
- Updated ContractPeriod records for both contracts
- **Starter Package**: 0 → 259 allocated, remaining: 79 (after 180 used)
- **Scale Package**: 0 → 100 allocated, remaining: 100 (unused)

**2. Updated CrmContract::generatePeriods() method**
```php
// NEW: Include credit information
$monthlyCredits = (int) ($this->package?->monthly_credits ?? 0);
$period = ContractPeriod::firstOrCreate(
    ['crm_contract_id' => $this->id, 'period_month' => $monthKey],
    [
        'period_start' => ...,
        'period_end' => ...,
        'request_cutoff' => ...,
        'status' => 'open',
        'credits_allocated' => $monthlyCredits,        // ✅ NEW
        'credits_rolled_over' => 0,                    // ✅ NEW
        'credits_topup' => 0,                          // ✅ NEW
        'credits_used' => 0,                           // ✅ NEW
    ]
);
```

**3. Created migration: `2026_04_01_fix_contract_period_credits.php`**
- Ensures all columns exist
- Fixes any existing records with 0 allocation but non-zero package credits
- Sets `credits_remaining` correctly based on allocated, used, and topup amounts

### Verification
After fix, LBC client now shows:
```
✅ Starter Package: 259 total credits, 79 remaining (180 used)
✅ Scale Package: 100 total credits, 100 remaining (0 used)
```

### Frontend Display
The client portal request page will now correctly display:
- **Credit chip**: "79/259 credits" or "100/100 credits"
- **Status**: No longer shows 0/0
- **Color indicator**: Red warning if credits ≤ 5

### Files Modified
1. ✅ `/backend/app/Models/CrmContract.php` - Updated `generatePeriods()` method
2. ✅ `/backend/database/migrations/2026_04_01_fix_contract_period_credits.php` - New migration for future-proofing

### Related Code Locations
- **Purchase endpoint**: `/backend/app/Http/Controllers/Api/ClientPortalController.php:1352`
- **Wallet API**: `/backend/app/Http/Controllers/Api/ClientPortalController.php:1154`
- **Frontend display**: `/app/client-portal/requests/page.tsx:1278-1279` (calculations)
- **Frontend display**: `/app/client-portal/requests/page.tsx:1517` (credit chip display)

### Next Steps
- Refresh the client portal page to see updated credits
- Other clients are not affected (verified that all other contract periods have correct allocation)
