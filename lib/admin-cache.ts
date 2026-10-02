export const USERS_CACHE_TTL_MS = 10 * 60 * 1000 // 10 minutes
export const ROLES_CACHE_TTL_MS = 10 * 60 * 1000 // 10 minutes
export const SERVICES_CACHE_TTL_MS = 10 * 60 * 1000 // 10 minutes

export interface UsersCache {
  users: any[]
  stats: any
  roles: any[]
  departments: any[]
  positions: any[]
  timestamp: number
}

export interface RolesCache {
  roles: any[]
  permissionGroups: any[]
  timestamp: number
}

export interface ServicesCache {
  services: any[]
  packages: any[]
  timestamp: number
}

let usersCache: UsersCache | null = null
let rolesCache: RolesCache | null = null
let servicesCache: ServicesCache | null = null

/** Prevents AdminPrefetch and the users page from fetching simultaneously */
let usersFetchInFlight = false

export function getUsersCache() { return usersCache }
export function setUsersCache(cache: UsersCache | null) { usersCache = cache }

export function isUsersFetchInFlight() { return usersFetchInFlight }
export function setUsersFetchInFlight(v: boolean) { usersFetchInFlight = v }

export function getRolesCache() { return rolesCache }
export function setRolesCache(cache: RolesCache | null) { rolesCache = cache }

export function getServicesCache() { return servicesCache }
export function setServicesCache(cache: ServicesCache | null) { servicesCache = cache }
