# Dynamic Configuration Guide

This application now uses a fully dynamic configuration system. No more hardcoded ports or URLs!

## Environment Variables

All configuration is managed through environment variables in `.env.local`:

```env
# Port Configuration
PORT=5000                               # Frontend port (Next.js)
BACKEND_PORT=7000                       # Backend port (Laravel)

# API Configuration
NEXT_PUBLIC_API_URL=http://localhost:7000   # Backend API URL
```

## How It Works

### 1. **Configuration File** (`lib/config.ts`)
Centralized configuration management that reads environment variables:

```typescript
import config from '@/lib/config';

// Use in your code:
const apiUrl = config.API_URL;           // http://localhost:7000
const endpoint = config.getApiUrl('/users'); // http://localhost:7000/api/users
```

### 2. **Startup Scripts**
Both `start-dev.ps1` and `start-dev.bat` automatically read ports from `.env.local`:

```powershell
# PowerShell
./start-dev.ps1

# Batch
start-dev.bat
```

The scripts will:
- Read `PORT` and `BACKEND_PORT` from `.env.local`
- Fall back to defaults (5000 and 7000) if not found
- Start servers on the configured ports
- Display the correct URLs

### 3. **API Client**
The API client now imports from the config file:

```typescript
// lib/api-client.ts automatically uses dynamic config
import { API_URL, API_BASE } from './config';
```

## Changing Ports

### Option 1: Edit `.env.local`
```env
PORT=3000          # Change frontend to port 3000
BACKEND_PORT=8000  # Change backend to port 8000
NEXT_PUBLIC_API_URL=http://localhost:8000
```

### Option 2: Set Environment Variables (PowerShell)
```powershell
$env:PORT = "3000"
$env:BACKEND_PORT = "8000"
npm run dev
```

### Option 3: Inline (PowerShell)
```powershell
$env:PORT="3000"; npm run dev
```

## Deployment

### Local Network Access
Update `.env.local` with your local IP:
```env
NEXT_PUBLIC_API_URL=http://192.168.1.100:7000
```

### Production Server
Update with your server's IP or domain:
```env
NEXT_PUBLIC_API_URL=http://YOUR_SERVER_IP:7000
# or
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
```

### Docker/Cloud
Set environment variables in your deployment platform:
- Railway, Vercel, AWS: Use their environment variable settings
- Docker: Use `-e` flag or `docker-compose.yml`

## Benefits

✅ **No Hardcoded Values** - Everything is configurable  
✅ **Single Source of Truth** - `lib/config.ts` manages all config  
✅ **Easy Testing** - Change ports without code changes  
✅ **Team Friendly** - Each dev can use different ports  
✅ **Deployment Ready** - Just update environment variables  

## File Structure

```
.env.local              # Your local configuration (not in git)
.env.example            # Template with all options
lib/config.ts           # Centralized config management
lib/api-client.ts       # Uses config.ts
start-dev.ps1           # Reads .env.local for ports
start-dev.bat           # Reads .env.local for ports
backend/.env            # Backend configuration
backend/.env.example    # Backend template
```

## Migration from Hardcoded Values

All previous hardcoded references to `localhost:8000`, `localhost:7000`, or port numbers have been replaced with:

1. Environment variables in `.env.local`
2. Dynamic config from `lib/config.ts`
3. Fallback defaults that match your setup

## Troubleshooting

### Frontend can't connect to backend
1. Check `.env.local` has correct `NEXT_PUBLIC_API_URL`
2. Restart Next.js dev server (environment variables are loaded at startup)
3. Verify backend is running on the configured port

### Port already in use
1. Change `PORT` or `BACKEND_PORT` in `.env.local`
2. Restart the servers

### Config not working
1. Ensure `.env.local` exists in the root directory (next to package.json)
2. Restart the development server
3. Check that variable names match exactly (case-sensitive)

## Examples

### Example 1: Using Different Ports
```env
# .env.local
PORT=4000
BACKEND_PORT=9000
NEXT_PUBLIC_API_URL=http://localhost:9000
```

### Example 2: Team Development
```env
# Developer A
PORT=5000
BACKEND_PORT=7000
NEXT_PUBLIC_API_URL=http://localhost:7000

# Developer B (different ports to avoid conflicts)
PORT=5001
BACKEND_PORT=7001
NEXT_PUBLIC_API_URL=http://localhost:7001
```

### Example 3: Production
```env
PORT=80
NEXT_PUBLIC_API_URL=https://api.bgagency.com
```

## API Usage in Code

### Using the config helper:
```typescript
import config from '@/lib/config';

// Get full API URL
const url = config.getApiUrl('/users'); // http://localhost:7000/api/users

// Check environment
if (config.IS_DEVELOPMENT) {
  console.log('Dev mode');
}

// Get frontend URL
const redirectUrl = config.getFrontendUrl('/login'); // http://localhost:5000/login
```

### Direct usage:
```typescript
const response = await fetch(config.getApiUrl('/auth/me'));
```

---

**Note**: Always restart your development server after changing `.env.local` for changes to take effect!
