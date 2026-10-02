# BG Operation â€” Windows Services Guide

This guide details the native Windows Services architecture configured for **BG Operation** on this machine, matching the production setup of **BG Knowledge Service**.

---

## 1. Services Architecture

The system is configured with 3 background Windows Services that integrate directly with Windows Service Control Manager (`services.msc`):

| Service Name in `services.msc` | Service ID | Component | Port | Executable & Command | Startup Type |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **BG Operation Backend Service** | `BGOperationBackend` | Laravel REST API | `7000` | `artisan serve --host 0.0.0.0 --port 7000 --no-reload` (8 Workers) | Automatic (Boot) |
| **BG Operation WebSocket Service** | `BGOperationReverb` | Laravel Reverb WebSocket | `8080` | `artisan reverb:start --host 0.0.0.0 --port 8080` | Automatic (Boot) |
| **BG Operation Frontend Service** | `BGOperationFrontend` | Next.js Web Application | `5000` | `npm run start` (Pre-compiled Production Mode) on `http://0.0.0.0:5000` | Automatic (Boot) |

---

## 2. Dependencies & Resiliency

- **MySQL Dependency**: `BGOperationBackend` depends on `MySQL267`. It will only start after MySQL is healthy.
- **Backend Dependency**: `BGOperationReverb` and `BGOperationFrontend` depend on `BGOperationBackend`.
- **Automatic Failure Recovery**: If any service unexpectedly crashes, WinSW automatically restarts it after 10 seconds.
- **Log Rotation**: Service logs are automatically written to `<workspace>\logs\` with a 10MB size limit and 5-file rotation.
- **Multi-Worker Concurrency**: The backend service runs with `PHP_CLI_SERVER_WORKERS=8` to handle concurrent API requests across team members.
- **Portability**: Service paths and executables are auto-configured by `service-manager.ps1` to match whichever folder and drive the repository is installed on.

---

## 3. How to Install, Manage, and Uninstall

### Method A: From the Desktop (Recommended)
Shortcuts have been placed on your Desktop:
1. **`Install BG Operation Services`**: Double-click, approve the UAC prompt (click **Yes**), and it automatically installs and starts all 3 services.
2. **`Manage BG Operation Services`**: Double-click to open an interactive menu allowing you to:
   - Check health & ports (Option 1)
   - Install services (Option 2)
   - Start services (Option 3)
   - Stop services (Option 4)
   - Restart services (Option 5)
   - Uninstall services (Option 6)

### Method B: From the Project Directory
Double-click any of the following command files in `D:\1.Production\4.BG_Operation_APP_V1\`:
- `Install Windows Services.cmd`
- `Manage Windows Services.cmd`
- `Uninstall Windows Services.cmd`

### Method C: From PowerShell (Administrator)
```powershell
# Check status
powershell -ExecutionPolicy Bypass -File "D:\1.Production\4.BG_Operation_APP_V1\bin\service\service-manager.ps1" status

# Install & start
powershell -ExecutionPolicy Bypass -File "D:\1.Production\4.BG_Operation_APP_V1\bin\service\service-manager.ps1" install

# Restart all
powershell -ExecutionPolicy Bypass -File "D:\1.Production\4.BG_Operation_APP_V1\bin\service\service-manager.ps1" restart

# Uninstall
powershell -ExecutionPolicy Bypass -File "D:\1.Production\4.BG_Operation_APP_V1\bin\service\service-manager.ps1" uninstall
```

---

## 4. Viewing in Windows Services Manager (`services.msc`)

1. Press `Win + R`, type `services.msc`, and press **Enter**.
2. Scroll to **B**:
   - `BG Knowledge Service` (running on port 3000)
   - `BG Operation Backend Service` (running on port 7000)
   - `BG Operation Frontend Service` (running on port 5000)
   - `BG Operation WebSocket Service` (running on port 8080)
