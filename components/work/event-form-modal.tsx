"use client"

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2 } from "lucide-react"
import { workApi } from "@/lib/work-api"
import { appAlert } from "@/lib/app-dialog"

interface EventFormData {
  id?: number
  title: string
  description?: string
  type: 'meeting' | 'review' | 'planning' | 'training' | 'other'
  event_date: string
  start_time: string
  end_time?: string
  location?: string
}

interface EventFormModalProps {
  open: boolean
  onClose: () => void
  event?: EventFormData | null
  onSuccess: () => void
}

export function EventFormModal({ open, onClose, event, onSuccess }: EventFormModalProps) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState<EventFormData>({
    title: "",
    description: "",
    type: "meeting",
    event_date: new Date().toISOString().split('T')[0],
    start_time: "09:00",
    end_time: "",
    location: "",
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (open) {
      if (event) {
        setFormData({
          id: event.id,
          title: event.title || "",
          description: event.description || "",
          type: event.type || "meeting",
          event_date: event.event_date || new Date().toISOString().split('T')[0],
          start_time: event.start_time ? event.start_time.slice(0, 5) : "09:00",
          end_time: event.end_time ? event.end_time.slice(0, 5) : "",
          location: event.location || "",
        })
      } else {
        setFormData({
          title: "",
          description: "",
          type: "meeting",
          event_date: new Date().toISOString().split('T')[0],
          start_time: "09:00",
          end_time: "",
          location: "",
        })
      }
      setErrors({})
    }
  }, [open, event])

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.title?.trim()) {
      newErrors.title = "Event title is required"
    }

    if (!formData.event_date) {
      newErrors.event_date = "Event date is required"
    }

    if (!formData.start_time) {
      newErrors.start_time = "Start time is required"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleChange = (field: keyof EventFormData, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev }
        delete newErrors[field]
        return newErrors
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      return
    }

    setLoading(true)

    try {
      const submitData = {
        title: formData.title,
        description: formData.description || undefined,
        type: formData.type,
        event_date: formData.event_date,
        start_time: formData.start_time,
        end_time: formData.end_time || undefined,
        location: formData.location || undefined,
      }

      if (event?.id) {
        await workApi.updateEvent(event.id, submitData)
      } else {
        await workApi.createEvent(submitData)
      }
      onSuccess()
      onClose()
    } catch (error: any) {
      console.error('Failed to save event:', error)
      if (error.errors) {
        setErrors(error.errors)
      } else {
        await appAlert(error.message || 'Failed to save event')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{event?.id ? 'Edit Event' : 'Schedule Event'}</DialogTitle>
          <DialogDescription>
            {event?.id ? 'Update this event in your schedule' : 'Add a meeting or event to your schedule'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">
              Event Title <span className="text-red-500">*</span>
            </Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleChange('title', e.target.value)}
              placeholder="Enter event title"
              className={errors.title ? 'border-red-500' : ''}
            />
            {errors.title && <p className="text-sm text-red-500">{errors.title}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => handleChange('description', e.target.value)}
              placeholder="Enter event description"
              rows={3}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="type">Event Type</Label>
              <Select value={formData.type} onValueChange={(value) => handleChange('type', value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="meeting">Meeting</SelectItem>
                  <SelectItem value="review">Review</SelectItem>
                  <SelectItem value="planning">Planning</SelectItem>
                  <SelectItem value="training">Training</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="location">Location</Label>
              <Input
                id="location"
                value={formData.location}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleChange('location', e.target.value)}
                placeholder="Room / Zoom"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="event_date">
                Date <span className="text-red-500">*</span>
              </Label>
              <Input
                id="event_date"
                type="date"
                value={formData.event_date}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleChange('event_date', e.target.value)}
                className={errors.event_date ? 'border-red-500' : ''}
              />
              {errors.event_date && <p className="text-sm text-red-500">{errors.event_date}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="start_time">
                Start Time <span className="text-red-500">*</span>
              </Label>
              <Input
                id="start_time"
                type="time"
                value={formData.start_time}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleChange('start_time', e.target.value)}
                className={errors.start_time ? 'border-red-500' : ''}
              />
              {errors.start_time && <p className="text-sm text-red-500">{errors.start_time}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="end_time">End Time</Label>
              <Input
                id="end_time"
                type="time"
                value={formData.end_time}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleChange('end_time', e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {event?.id ? 'Update Event' : 'Add Event'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
