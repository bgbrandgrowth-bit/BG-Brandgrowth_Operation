"use client"

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Loader2, Plus, Trash2 } from "lucide-react"
import { servicesApi, serviceCategoriesApi } from "@/lib/admin-api"

interface Service {
  id?: number
  name: string
  category: string
  description?: string
  pricing: {
    type: "monthly" | "project"
    amount: number
  }
  deliverables: string[]
  active: boolean
}

interface ServiceFormModalProps {
  open: boolean
  onClose: () => void
  service?: Service | null
  onSuccess: () => void
}

export function ServiceFormModal({ open, onClose, service, onSuccess }: ServiceFormModalProps) {
  const [loading, setLoading] = useState(false)
  const [categories, setCategories] = useState<string[]>([])
  const [newDeliverable, setNewDeliverable] = useState("")
  const [formData, setFormData] = useState<Service>({
    name: "",
    category: "",
    description: "",
    pricing: { type: "monthly", amount: 0 },
    deliverables: [],
    active: true,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (open) {
      // Load category names from the database
      serviceCategoriesApi.getList().then(res => {
        setCategories((res.data ?? []).map((c: { name: string }) => c.name))
      }).catch(() => {})

      if (service) {
        setFormData({
          name: service.name || "",
          category: service.category || "",
          description: service.description || "",
          pricing: {
            type: service.pricing?.type || "monthly",
            amount: service.pricing?.amount ?? 0,
          },
          deliverables: service.deliverables || [],
          active: service.active ?? true,
        })
      } else {
        setFormData({
          name: "",
          category: "",
          description: "",
          pricing: { type: "monthly", amount: 0 },
          deliverables: [],
          active: true,
        })
      }
      setNewDeliverable("")
      setErrors({})
    }
  }, [open, service])

  const validateForm = () => {
    const nextErrors: Record<string, string> = {}

    if (!formData.name.trim()) {
      nextErrors.name = "Service name is required"
    }
    if (!formData.category.trim()) {
      nextErrors.category = "Category is required"
    }
    if (!formData.pricing.amount || formData.pricing.amount < 0) {
      nextErrors.pricing = "Pricing amount must be 0 or higher"
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const addDeliverable = () => {
    const trimmed = newDeliverable.trim()
    if (!trimmed) return
    if (formData.deliverables.includes(trimmed)) {
      setNewDeliverable("")
      return
    }

    setFormData({
      ...formData,
      deliverables: [...formData.deliverables, trimmed],
    })
    setNewDeliverable("")
  }

  const removeDeliverable = (value: string) => {
    setFormData({
      ...formData,
      deliverables: formData.deliverables.filter((item) => item !== value),
    })
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!validateForm()) {
      return
    }

    setLoading(true)

    try {
      const payload = {
        name: formData.name,
        category: formData.category,
        description: formData.description,
        pricing_type: formData.pricing.type,
        pricing_amount: formData.pricing.amount,
        deliverables: formData.deliverables,
        is_active: formData.active,
      }

      let result
      if (service?.id) {
        result = await servicesApi.update(service.id, payload)
      } else {
        result = await servicesApi.create(payload)
      }

      if (result?.success) {
        onSuccess()
        onClose()
      } else {
        setErrors({ submit: result?.message || "Failed to save service" })
      }
    } catch (error: any) {
      console.error("Error saving service:", error)
      setErrors({ submit: error.message || "Failed to save service" })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{service ? "Edit Service" : "Create Service"}</DialogTitle>
          <DialogDescription>
            {service ? "Update service details and pricing" : "Add a new service to your catalog"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="service-name">
                Service Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="service-name"
                value={formData.name}
                onChange={(event) => setFormData({ ...formData, name: event.target.value })}
                placeholder="Social Media Management"
              />
              {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="service-category">
                Category <span className="text-destructive">*</span>
              </Label>
              <Select
                value={formData.category}
                onValueChange={value => setFormData({ ...formData, category: value })}
              >
                <SelectTrigger id="service-category">
                  <SelectValue placeholder="Select a category…" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.category && <p className="text-xs text-destructive">{errors.category}</p>}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="service-description">Description</Label>
            <textarea
              id="service-description"
              value={formData.description}
              onChange={(event) => setFormData({ ...formData, description: event.target.value })}
              placeholder="Short description"
              className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Pricing Type</Label>
              <Select
                value={formData.pricing.type}
                onValueChange={(value: "monthly" | "project") =>
                  setFormData({
                    ...formData,
                    pricing: { ...formData.pricing, type: value },
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="project">Project</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="service-price">Pricing Amount</Label>
              <Input
                id="service-price"
                type="number"
                min="0"
                step="0.01"
                value={formData.pricing.amount}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    pricing: { ...formData.pricing, amount: Number(event.target.value) },
                  })
                }
              />
              {errors.pricing && <p className="text-xs text-destructive">{errors.pricing}</p>}
            </div>
          </div>

          <div className="space-y-3">
            <Label>Deliverables</Label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                value={newDeliverable}
                onChange={(event) => setNewDeliverable(event.target.value)}
                placeholder="Add deliverable"
              />
              <Button type="button" variant="outline" onClick={addDeliverable}>
                <Plus className="mr-2 h-4 w-4" />
                Add
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {formData.deliverables.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm"
                >
                  {item}
                  <button
                    type="button"
                    onClick={() => removeDeliverable(item)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <p className="text-sm font-medium">Service Status</p>
              <p className="text-xs text-muted-foreground">Enable or disable this service</p>
            </div>
            <Switch
              checked={formData.active}
              onCheckedChange={(checked: boolean) => setFormData({ ...formData, active: checked })}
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
              {service ? "Update Service" : "Create Service"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
