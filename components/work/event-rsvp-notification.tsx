"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Bell, Calendar, Clock, MapPin, Check, X, ChevronDown, ChevronUp } from "lucide-react"

export interface PendingRsvpEvent {
  id: number
  title: string
  description?: string
  type: 'meeting' | 'review' | 'planning' | 'training' | 'other'
  event_date: string
  start_time?: string
  end_time?: string
  formatted_start_time?: string
  formatted_end_time?: string
  location?: string
}

interface EventRsvpNotificationProps {
  events: PendingRsvpEvent[]
  onRespond: (id: number, response: 'accepted' | 'declined') => Promise<void>
}

const typeColors: Record<string, { bg: string; text: string; dot: string }> = {
  meeting:  { bg: 'bg-blue-100 dark:bg-blue-900/40',   text: 'text-blue-700 dark:text-blue-300',   dot: 'bg-blue-500' },
  review:   { bg: 'bg-purple-100 dark:bg-purple-900/40', text: 'text-purple-700 dark:text-purple-300', dot: 'bg-purple-500' },
  planning: { bg: 'bg-amber-100 dark:bg-amber-900/40', text: 'text-amber-700 dark:text-amber-300',  dot: 'bg-amber-500' },
  training: { bg: 'bg-green-100 dark:bg-green-900/40', text: 'text-green-700 dark:text-green-300',  dot: 'bg-green-500' },
  other:    { bg: 'bg-gray-100 dark:bg-gray-800',      text: 'text-gray-700 dark:text-gray-300',    dot: 'bg-gray-400' },
}

function formatEventDate(dateStr: string): string {
  try {
    const date = new Date(dateStr + 'T00:00:00')
    const today = new Date()
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + 1)

    if (date.toDateString() === today.toDateString()) return 'Today'
    if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow'
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  } catch {
    return dateStr
  }
}

export function EventRsvpNotification({ events, onRespond }: EventRsvpNotificationProps) {
  const [responding, setResponding] = useState<Record<number, boolean>>({})
  const [collapsed, setCollapsed] = useState(false)

  if (events.length === 0) return null

  const handleRespond = async (id: number, response: 'accepted' | 'declined') => {
    setResponding(prev => ({ ...prev, [id]: true }))
    try {
      await onRespond(id, response)
    } finally {
      setResponding(prev => ({ ...prev, [id]: false }))
    }
  }

  return (
    <Card className="border-orange-200 dark:border-orange-800 bg-orange-50/50 dark:bg-orange-950/20">
      <CardContent className="p-4">
        {/* Banner header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-900/50">
              <Bell className="h-4 w-4 text-orange-600 dark:text-orange-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-orange-800 dark:text-orange-200">
                {events.length === 1
                  ? '1 event awaiting your response'
                  : `${events.length} events awaiting your response`}
              </p>
              <p className="text-xs text-orange-600 dark:text-orange-400">
                Please accept or decline each event
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-orange-600 hover:text-orange-700 hover:bg-orange-100 dark:text-orange-400"
            onClick={() => setCollapsed(c => !c)}
            aria-label={collapsed ? 'Expand events' : 'Collapse events'}
          >
            {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </Button>
        </div>

        {/* Event cards */}
        {!collapsed && (
          <div className="space-y-2">
            {events.map(event => {
              const colors = typeColors[event.type] ?? typeColors.other
              const isLoading = responding[event.id]
              return (
                <div
                  key={event.id}
                  className="flex items-start gap-3 rounded-lg border border-orange-100 dark:border-orange-800/50 bg-white/70 dark:bg-card p-3"
                >
                  {/* Color dot */}
                  <div className={`mt-1 h-2.5 w-2.5 flex-shrink-0 rounded-full ${colors.dot}`} />

                  {/* Event info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${colors.bg} ${colors.text}`}>
                        {event.type}
                      </span>
                      <span className="text-sm font-semibold truncate">{event.title}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {formatEventDate(event.event_date)}
                      </span>
                      {(event.formatted_start_time || event.start_time) && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {event.formatted_start_time ?? event.start_time}
                          {(event.formatted_end_time ?? event.end_time) && (
                            <> – {event.formatted_end_time ?? event.end_time}</>
                          )}
                        </span>
                      )}
                      {event.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {event.location}
                        </span>
                      )}
                    </div>

                    {event.description && (
                      <p className="mt-1 text-xs text-muted-foreground line-clamp-1">
                        {event.description}
                      </p>
                    )}
                  </div>

                  {/* RSVP buttons */}
                  <div className="flex flex-shrink-0 items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 border-green-300 bg-green-50 text-green-700 hover:bg-green-100 hover:text-green-800 dark:border-green-700 dark:bg-green-950/30 dark:text-green-400 dark:hover:bg-green-900/40"
                      disabled={isLoading}
                      onClick={() => handleRespond(event.id, 'accepted')}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span className="text-xs">Accept</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 border-red-300 bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-800 dark:border-red-700 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-900/40"
                      disabled={isLoading}
                      onClick={() => handleRespond(event.id, 'declined')}
                    >
                      <X className="h-3.5 w-3.5" />
                      <span className="text-xs">Decline</span>
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
