/**
 * Application Configuration
 * Centralized configuration management for dynamic environment variables
 */

// Port Configuration
export const FRONTEND_PORT = process.env.PORT || '5000';
export const BACKEND_PORT = process.env.BACKEND_PORT || '7000';

function getServerBackendBaseUrl(): string {
  const configuredBase =
    process.env.BACKEND_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    `http://127.0.0.1:${BACKEND_PORT}`;

  return configuredBase.replace(/\/+$/, '').replace(/\/api$/, '');
}

/**
 * Get dynamic API URL based on current hostname.
 * In the browser we use a relative origin so all requests go through the
 * Next.js rewrite proxy (same-origin) → zero CORS preflight overhead.
 * On the server side (SSR / API routes) we call Laravel directly.
 */
function getDynamicApiUrl(): string {
  // Explicit override always wins (e.g. production env var)
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }

  // Browser: use same origin so requests go through the Next.js rewrite proxy.
  // This eliminates cross-origin CORS preflight on every request.
  if (typeof window !== 'undefined') {
    return window.location.origin; // e.g. http://localhost:5000
  }

  // Server-side (SSR): call Laravel directly since there is no browser CORS concern
  return getServerBackendBaseUrl();
}

// API Configuration
export const API_URL = getDynamicApiUrl();
export const API_BASE = `${API_URL}/api`;

// Environment
export const IS_DEVELOPMENT = process.env.NODE_ENV === 'development';
export const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Feature Flags (can be extended)
export const FEATURES = {
  DARK_MODE: process.env.NEXT_PUBLIC_ENABLE_DARK_MODE === 'true',
  NOTIFICATIONS: process.env.NEXT_PUBLIC_ENABLE_NOTIFICATIONS !== 'false', // enabled by default
};

// Cache Configuration
export const CACHE_TTL = parseInt(process.env.NEXT_PUBLIC_CACHE_TTL || '300000', 10); // 5 minutes default

// App Metadata
export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'BG Agency';
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0';

/**
 * Get full API endpoint URL
 * @param endpoint - API endpoint path (without /api prefix)
 * @returns Full URL for the API endpoint
 */
export function getApiUrl(endpoint: string): string {
  // Ensure endpoint starts with /
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_BASE}${normalizedEndpoint}`;
}

/**
 * Check if running in browser environment
 */
export const isBrowser = typeof window !== 'undefined';

/**
 * Get the current frontend URL (useful for redirects)
 */
export function getFrontendUrl(path: string = ''): string {
  if (isBrowser) {
    return `${window.location.origin}${path}`;
  }
  return `http://localhost:${FRONTEND_PORT}${path}`;
}

export default {
  API_URL,
  API_BASE,
  FRONTEND_PORT,
  BACKEND_PORT,
  IS_DEVELOPMENT,
  IS_PRODUCTION,
  FEATURES,
  CACHE_TTL,
  APP_NAME,
  APP_VERSION,
  getApiUrl,
  getFrontendUrl,
  isBrowser,
};
