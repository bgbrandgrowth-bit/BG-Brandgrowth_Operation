export const MYDAY_CACHE_TTL_MS = 60 * 1000 // 1 minute (live-ish data)

export interface MyDayCache {
  date?: string
  tasks: any[]
  events: any[]
  project_deadlines: any[]
  stats: {
    today: {
      completed_tasks: number
      total_tasks: number
      high_priority_count: number
      total_estimated_time: number
    }
    weekly: {
      completed_tasks: number
      total_tasks: number
      hours_logged: number
      meetings: number
      KPI_ShareKnowledge?: {
        uploaded: number
        target: number
        met: boolean
        percentage: number
        current_week: number
        current_year: number
      }
    }
  }
  timestamp: number
}

let myDayCache: MyDayCache | null = null

export function getMyDayCache() {
  if (myDayCache && myDayCache.date && myDayCache.date !== new Date().toDateString()) {
    myDayCache = null
  }
  return myDayCache
}

export function setMyDayCache(cache: MyDayCache | null) {
  if (cache) {
    cache.date = new Date().toDateString()
  }
  myDayCache = cache
}
