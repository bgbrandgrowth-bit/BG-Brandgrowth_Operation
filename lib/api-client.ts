import { API_URL, API_BASE } from './config';

// Export for backward compatibility
export { API_URL, API_BASE };

// API Client
class ApiClient {
  private baseURL: string;
  private token: string | null;
  private cache: Map<string, { timestamp: number; data: any }>;
  private cacheTTL: number;
  /** In-flight dedup: same GET endpoint requested simultaneously shares one Promise */
  private inFlight: Map<string, Promise<any>>;

  constructor() {
    this.baseURL = API_BASE;
    this.token = null;
    this.cache = new Map();
    this.inFlight = new Map();
    this.cacheTTL = 30 * 1000; // 30 seconds

    // Load token from localStorage if available
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('auth_token');

      // Throttle tab-switch refreshes: only clear cache + dispatch app:refresh
      // if the user has been away for at least 60 seconds.
      let lastVisibilityRefresh = 0;
      let hiddenAt = 0;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          hiddenAt = Date.now();
        } else if (document.visibilityState === 'visible') {
          const awayMs = Date.now() - hiddenAt;
          const cooldownMs = 60_000;
          if (awayMs >= cooldownMs && Date.now() - lastVisibilityRefresh >= cooldownMs) {
            lastVisibilityRefresh = Date.now();
            this.cache.clear();
            this.inFlight.clear();
            window.dispatchEvent(new CustomEvent('app:refresh'));
          }
        }
      });

      // Clear cache when the device comes back online
      window.addEventListener('online', () => {
        this.cache.clear();
        this.inFlight.clear();
        window.dispatchEvent(new CustomEvent('app:refresh'));
      });
    }
  }

  setToken(token: string | null) {
    this.token = token;
    if (typeof window !== 'undefined') {
      if (token) {
        localStorage.setItem('auth_token', token);
      } else {
        localStorage.removeItem('auth_token');
      }
    }
  }

  private getCacheKey(endpoint: string) {
    const tokenPart = this.token ? `token:${this.token}` : 'token:guest';
    return `${this.baseURL}${endpoint}|${tokenPart}`;
  }

  private isCacheFresh(entry: { timestamp: number }) {
    return Date.now() - entry.timestamp <= this.cacheTTL;
  }

  /**
   * Selectively invalidate only cache entries that share the same top-level
   * resource path as the mutated endpoint.
   * e.g. POST /users/5  → clears all keys containing "/users"
   *      POST /tasks/3  → clears all keys containing "/tasks"
   * Falls back to clear everything only when the endpoint can't be parsed.
   */
  private invalidateCacheFor(endpoint: string) {
    const path = endpoint.split('?')[0]; // strip query string first
    const parts = path.split('/').filter(Boolean);
    // Build the most-specific resource prefix by stopping at the first numeric ID.
    // e.g. /work/production/tasks/5         → /work/production/tasks
    //      /work/production/bundles/5/tasks → /work/production/bundles
    //      /users                           → /users
    const resourceParts: string[] = [];
    for (const p of parts) {
      if (/^\d+$/.test(p)) break;
      resourceParts.push(p);
    }
    if (resourceParts.length === 0) { this.cache.clear(); return; }
    const resourcePath = '/' + resourceParts.join('/');
    const parentResourcePath = resourceParts.length > 1
      ? '/' + resourceParts.slice(0, -1).join('/')
      : null;
    for (const key of this.cache.keys()) {
      if (key.includes(resourcePath) || (parentResourcePath && key.includes(parentResourcePath))) {
        this.cache.delete(key);
      }
    }
  }

  private invalidateCache() {
    this.cache.clear();
  }

  /** Public: clear all GET cache entries matching the given path segment (e.g. "admin", "work") */
  clearCacheFor(segment: string) {
    for (const key of this.cache.keys()) {
      if (key.includes(`/${segment}`)) this.cache.delete(key);
    }
  }

  /** Public: clear the entire GET cache */
  clearCache() {
    this.cache.clear();
  }

  getToken() {
    return this.token;
  }

  async request<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const method = (options.method || 'GET').toUpperCase();
    const isGet = method === 'GET';
    const bypassCache = options.cache === 'no-store' || options.cache === 'reload';
    const cacheKey = this.getCacheKey(endpoint);
    const cachedEntry = isGet && !bypassCache ? this.cache.get(cacheKey) : null;

    if (isGet && cachedEntry && this.isCacheFresh(cachedEntry)) {
      return cachedEntry.data;
    }

    // In-flight deduplication: if an identical GET is already in-progress, wait for it
    if (isGet && !bypassCache) {
      const existing = this.inFlight.get(cacheKey);
      if (existing) return existing;
    }

    const headers: Record<string, string> = {
      'Accept': 'application/json',
    };

    // Only set Content-Type for non-FormData requests
    // FormData will set its own Content-Type with boundary
    const isFormData = options.body instanceof FormData;
    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }

    // Merge custom headers if they exist and are a plain object
    if (options.headers) {
      const customHeaders = options.headers as Record<string, string>;
      Object.assign(headers, customHeaders);
    }

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const controller = new AbortController();
    let didTimeout = false;
    const timeoutId = setTimeout(() => {
      didTimeout = true;
      controller.abort(new Error(`Request timed out after 45 seconds: ${method} ${endpoint}`));
    }, 45000);

    const fetchPromise = fetch(`${this.baseURL}${endpoint}`, {
      ...options,
      headers,
      signal: options.signal || controller.signal,
    }).then(async (response) => {
      let data: any;
      const contentType = response.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        data = await response.json();
      } else {
        const text = await response.text();
        if (!response.ok) throw new Error(`Server error (${response.status})`);
        try { data = JSON.parse(text); } catch { data = text; }
      }
      if (!response.ok) {
        let reason = data?.message || data?.error;
        if (!reason && data?.errors) {
          if (typeof data.errors === 'object') {
            reason = Object.values(data.errors)
              .flatMap((msgs: any) => Array.isArray(msgs) ? msgs : [msgs])
              .join(' ');
          } else if (typeof data.errors === 'string') {
            reason = data.errors;
          }
        }
        if (!reason) {
          reason = `Server error (${response.status})`;
        }
        if (typeof window !== 'undefined' && response.status === 401 && endpoint !== '/login') {
          window.dispatchEvent(new CustomEvent('auth:unauthorized'));
        }
        throw new Error(`[${method} ${endpoint}] ${reason}`);
      }
      if (isGet && !bypassCache) {
        this.cache.set(cacheKey, { timestamp: Date.now(), data });
      } else {
        // Surgically clear only the cache entries for the same resource
        // (e.g. POST /tasks/3 clears "/tasks" entries, not "/users" or "/projects").
        // Falls back to clearing everything when the endpoint cannot be parsed.
        this.invalidateCacheFor(endpoint);
      }
      return data;
    }).catch((error) => {
      if (didTimeout) {
        throw new Error(`[${method} ${endpoint}] Request timed out. Please try again.`);
      }
      throw error;
    }).finally(() => {
      clearTimeout(timeoutId);
      if (isGet && !bypassCache) this.inFlight.delete(cacheKey);
    });

    if (isGet && !bypassCache) this.inFlight.set(cacheKey, fetchPromise);

    return fetchPromise;
  }

  async login(email: string, password: string) {
    const data = await this.request('/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    
    if (data.success && data.data.token) {
      this.setToken(data.data.token);
    }
    
    return data;
  }

  async register(userData: {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
    phone?: string;
    position?: string;
    department?: string;
  }) {
    const data = await this.request('/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
    
    if (data.success && data.data.token) {
      this.setToken(data.data.token);
    }
    
    return data;
  }

  async logout() {
    try {
      await this.request('/logout', {
        method: 'POST',
      });
    } finally {
      this.setToken(null);
    }
  }

  async getUser() {
    // Always fetch fresh — never serve stale permissions from cache
    const cacheKey = this.getCacheKey('/me')
    this.cache.delete(cacheKey)
    this.inFlight.delete(cacheKey)
    return await this.request('/me')
  }

  async refreshToken() {
    const data = await this.request('/refresh', {
      method: 'POST',
    });
    
    if (data.success && data.data.token) {
      this.setToken(data.data.token);
    }
    
    return data;
  }
}

export const apiClient = new ApiClient();
