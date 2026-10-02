"use client"

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2 } from "lucide-react"
import { leaveRequestsApi } from "@/lib/people-api"

interface LeaveRequestModalProps {
  open: boolean
  onClose: () => void
  request?: {
    id: number
    type: string
    startDate: Date
    endDate: Date
    reason?: string
  } | null
  onSuccess: () => void
}

const leaveTypes = [
  "Annual Leave",
  "Sick Leave",
  "Personal Leave",
  "Work from Home",
]

export function LeaveRequestModal({ open, onClose, request, onSuccess }: LeaveRequestModalProps) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    type: "",
    startDate: "",
    endDate: "",
    reason: "",
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const toDateInput = (value: Date) => {
    const year = value.getFullYear()
    const month = String(value.getMonth() + 1).padStart(2, "0")
    const day = String(value.getDate()).padStart(2, "0")
    return `${year}-${month}-${day}`
  }

  useEffect(() => {
    if (open) {
      if (request) {
        setFormData({
          type: request.type,
          startDate: toDateInput(request.startDate),
          endDate: toDateInput(request.endDate),
          reason: request.reason || "",
        })
      } else {
        setFormData({
          type: "",
          startDate: "",
          endDate: "",
          reason: "",
        })
      }
      setErrors({})
    }
  }, [open, request])

  const validateForm = () => {
    const nextErrors: Record<string, string> = {}

    if (!formData.type) {
      nextErrors.type = "Leave type is required"
    }
    if (!formData.startDate) {
      nextErrors.startDate = "Start date is required"
    }
    if (!formData.endDate) {
      nextErrors.endDate = "End date is required"
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!validateForm()) {
      return
    }

    setLoading(true)

    try {
      const payload = {
        type: formData.type,
        start_date: formData.startDate,
        end_date: formData.endDate,
        reason: formData.reason || undefined,
      }

      const result = request?.id
        ? await leaveRequestsApi.update(request.id, payload)
        : await leaveRequestsApi.create(payload)

      if (result?.success) {
        onSuccess()
        onClose()
      } else {
        setErrors({ submit: result?.message || "Failed to submit leave request" })
      }
    } catch (error: any) {
      console.error("Failed to submit leave request:", error)
      setErrors({ submit: error.message || "Failed to submit leave request" })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{request ? "Edit Leave Request" : "Request Leave"}</DialogTitle>
          <DialogDescription>
            {request ? "Update leave request details" : "Submit a new leave request"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Leave Type</Label>
            <Select
              value={formData.type}
              onValueChange={(value) => setFormData({ ...formData, type: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select leave type" />
              </SelectTrigger>
              <SelectContent>
                {leaveTypes.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.type && <p className="text-xs text-destructive">{errors.type}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="leave-start">Start Date</Label>
              <Input
                id="leave-start"
                type="date"
                value={formData.startDate}
                onChange={(event) => setFormData({ ...formData, startDate: event.target.value })}
              />
              {errors.startDate && <p className="text-xs text-destructive">{errors.startDate}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="leave-end">End Date</Label>
              <Input
                id="leave-end"
                type="date"
                value={formData.endDate}
                onChange={(event) => setFormData({ ...formData, endDate: event.target.value })}
              />
              {errors.endDate && <p className="text-xs text-destructive">{errors.endDate}</p>}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="leave-reason">Reason (optional)</Label>
            <textarea
              id="leave-reason"
              value={formData.reason}
              onChange={(event) => setFormData({ ...formData, reason: event.target.value })}
              placeholder="Add a short reason"
              className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>

          {errors.submit && (
            <div className="rounded bg-destructive/10 p-3 text-sm text-destructive">
              {errors.submit}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {request ? "Save Changes" : "Submit Request"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
