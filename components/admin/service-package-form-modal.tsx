"use client"

import { useEffect, useMemo, useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Loader2, Check, X } from "lucide-react"
import { servicePackagesApi } from "@/lib/admin-api"
import { formatCurrency } from "@/lib/utils"

interface ServiceOption {
  id: number
  name: string
  category: string
  pricing: {
    type: "monthly" | "project"
    amount: number
  }
}

// Maps service category -> deliverable quota type
const CATEGORY_QUOTA_MAP: Record<string, string> = {
  "Design":                "design",
  "Production":            "video",
  "Content Creation":      "post",
  "Social Media":          "post",
  "Performance Marketing": "ads",
  "Digital Marketing":     "copy",
}

const QUOTA_TYPE_COLORS: Record<string, string> = {
  design: "bg-purple-100 text-purple-700",
  video:  "bg-blue-100 text-blue-700",
  post:   "bg-green-100 text-green-700",
  ads:    "bg-orange-100 text-orange-700",
  copy:   "bg-yellow-100 text-yellow-700",
  other:  "bg-gray-100 text-gray-600",
}

function categoryToQuotaType(category: string): string {
  return CATEGORY_QUOTA_MAP[category] ?? "other"
}

interface ServicePackage {
  id?: number
  name: string
  description?: string
  price: number
  duration: "monthly" | "project"
  discount: number
  popular: boolean
  active: boolean
  services: ServiceOption[]
  quota_config?: Record<string, number>
  monthly_credits?: number
  topup_rate?: number
  credit_rollover?: boolean
}

interface ServicePackageFormModalProps {
  open: boolean
  onClose: () => void
  packageData?: ServicePackage | null
  services: ServiceOption[]
  onSuccess: () => void
}

export function ServicePackageFormModal({
  open,
  onClose,
  packageData,
  services,
  onSuccess,
}: ServicePackageFormModalProps) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState<ServicePackage>({
    name: "",
    description: "",
    price: 0,
    duration: "monthly",
    discount: 0,
    popular: false,
    active: true,
    services: [],
    monthly_credits: 100,
    topup_rate: 2.00,
    credit_rollover: false,
  })
  const [serviceQty, setServiceQty] = useState<Record<number, number>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Derive quota_config automatically from selected services x qty x category mapping
  const derivedQuota = useMemo(() => {
    const q: Record<string, number> = {}
    formData.services.forEach(svc => {
      const type = categoryToQuotaType(svc.category)
      q[type] = (q[type] ?? 0) + (serviceQty[svc.id] ?? 1)
    })
    return q
  }, [formData.services, serviceQty])

  useEffect(() => {
    if (open) {
      if (packageData) {
        setFormData({
          name: packageData.name || "",
          description: packageData.description || "",
          price: packageData.price ?? 0,
          duration: packageData.duration || "monthly",
          discount: packageData.discount ?? 0,
          popular: packageData.popular ?? false,
          active: packageData.active ?? true,
          services: packageData.services || [],
          monthly_credits: packageData.monthly_credits ?? 100,
          topup_rate: packageData.topup_rate ?? 2.00,
          credit_rollover: packageData.credit_rollover ?? false,
        })
        const initQty: Record<number, number> = {}
        ;(packageData.services ?? []).forEach(s => { initQty[s.id] = (s as any).qty ?? 1 })
        setServiceQty(initQty)
      } else {
        setFormData({
          name: "",
          description: "",
          price: 0,
          duration: "monthly",
          discount: 0,
          popular: false,
          active: true,
          services: [],
          monthly_credits: 100,
          topup_rate: 2.00,
          credit_rollover: false,
        })
        setServiceQty({})
      }
      setErrors({})
    }
  }, [open, packageData])

  const validateForm = () => {
    const nextErrors: Record<string, string> = {}
    if (!formData.name.trim()) nextErrors.name = "Package name is required"
    if (formData.price < 0) nextErrors.price = "Price must be 0 or higher"
    if (formData.services.length === 0) nextErrors.services = "Select at least one service"
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const toggleService = (serviceId: number) => {
    const exists = formData.services.some((s) => s.id === serviceId)
    if (exists) {
      setFormData({ ...formData, services: formData.services.filter((s) => s.id !== serviceId) })
      setServiceQty(prev => { const next = { ...prev }; delete next[serviceId]; return next })
    } else {
      const svc = services.find((s) => s.id === serviceId)
      if (svc) {
        setFormData({ ...formData, services: [...formData.services, svc] })
        setServiceQty(prev => ({ ...prev, [serviceId]: 1 }))
      }
    }
  }

  const setQty = (serviceId: number, qty: number) => {
    setServiceQty(prev => ({ ...prev, [serviceId]: Math.max(1, qty) }))
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!validateForm()) return
    setLoading(true)
    try {
      const payload = {
        name: formData.name,
        description: formData.description,
        price: formData.price,
        duration: formData.duration,
        discount: formData.discount,
        is_popular: formData.popular,
        is_active: formData.active,
        service_ids: formData.services.map((s) => s.id),
        service_quantities: Object.fromEntries(
          formData.services.map(s => [s.id, serviceQty[s.id] ?? 1])
        ),
        quota_config: derivedQuota,
        ...(formData.duration === "monthly" && {
          monthly_credits: derivedMonthlyCredits,
          topup_rate:      formData.topup_rate ?? 2.00,
          credit_rollover: formData.credit_rollover ?? false,
        }),
      }
      const result = packageData?.id
        ? await servicePackagesApi.update(packageData.id, payload)
        : await servicePackagesApi.create(payload)
      if (result?.success) { onSuccess(); onClose() }
      else setErrors({ submit: result?.message || "Failed to save package" })
    } catch (error: any) {
      setErrors({ submit: error.message || "Failed to save package" })
    } finally {
      setLoading(false)
    }
  }

  // Group available services by category
  const byCategory = services.reduce<Record<string, ServiceOption[]>>((acc, svc) => {
    const cat = svc.category || "Other"
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(svc)
    return acc
  }, {})

  const selectedIds = new Set(formData.services.map((s) => s.id))
  const servicesTotal = formData.services.reduce((sum, s) => sum + s.pricing.amount * (serviceQty[s.id] ?? 1), 0)
  const derivedMonthlyCredits = Math.max(1, Math.round(servicesTotal))
  const savings = servicesTotal - formData.price
  const savingsPct = servicesTotal > 0 ? Math.round((savings / servicesTotal) * 100) : 0

  useEffect(() => {
    // Keep package price aligned to selected micro-service totals with discount applied.
    const discountFactor = formData.discount > 0 && formData.discount <= 100 ? (1 - formData.discount / 100) : 1
    const discountedPrice = servicesTotal * discountFactor
    setFormData(prev => (prev.price === discountedPrice ? prev : { ...prev, price: discountedPrice }))
  }, [servicesTotal, formData.discount])

  useEffect(() => {
    // Monthly credits follow summed service value for monthly packages.
    if (formData.duration !== "monthly") return
    setFormData(prev => (prev.monthly_credits === derivedMonthlyCredits ? prev : { ...prev, monthly_credits: derivedMonthlyCredits }))
  }, [formData.duration, derivedMonthlyCredits])

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{packageData ? "Edit Package" : "Create Package"}</DialogTitle>
          <DialogDescription>
            {packageData ? "Update package details" : "Bundle multiple services into a single package"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Name + Price */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="pkg-name">Package Name <span className="text-destructive">*</span></Label>
              <Input id="pkg-name" value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Growth Starter Bundle" />
              {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="pkg-price">Package Price</Label>
              <Input id="pkg-price" type="number" min="0" step="0.01" value={formData.price}
                readOnly />
              <p className="text-xs text-slate-400">
                {formData.discount > 0
                  ? `Auto-calculated with ${formData.discount}% discount applied.`
                  : "Auto-calculated from selected services."}
              </p>
              {errors.price && <p className="text-xs text-destructive">{errors.price}</p>}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="pkg-desc">Description</Label>
            <textarea id="pkg-desc" value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="What does this package offer?"
              className="flex min-h-[72px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </div>

          {/* Duration + Discount + Popular */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Duration</Label>
              <Select value={formData.duration} onValueChange={(v: "monthly" | "project") => setFormData({ ...formData, duration: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="project">Project</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pkg-discount">Discount (%)</Label>
              <Input id="pkg-discount" type="number" min="0" max="100" value={formData.discount}
                onChange={(e) => setFormData({ ...formData, discount: Number(e.target.value) })} />
            </div>
            <div className="space-y-2">
              <Label>Mark as Popular</Label>
              <div className="flex h-10 items-center justify-between rounded-md border px-3">
                <span className="text-sm text-muted-foreground">Highlight</span>
                <Switch checked={formData.popular}
                  onCheckedChange={(v) => setFormData({ ...formData, popular: v })} />
              </div>
            </div>
          </div>

          {/* Monthly Credit Settings — only shown for monthly packages */}
          {formData.duration === "monthly" && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-3">
              <p className="text-sm font-semibold text-blue-900">Monthly Credit Settings</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="pkg-credits">Credits per Month</Label>
                  <Input
                    id="pkg-credits" type="number" min="1"
                    value={formData.monthly_credits ?? derivedMonthlyCredits}
                    readOnly
                  />
                  <p className="text-xs text-muted-foreground">Auto-calculated from summed service price.</p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pkg-topup">Topup Rate (RM / credit)</Label>
                  <Input
                    id="pkg-topup" type="number" min="0" step="0.01"
                    value={formData.topup_rate ?? 2.00}
                    onChange={(e) => setFormData({ ...formData, topup_rate: Number(e.target.value) })}
                  />
                  <p className="text-xs text-muted-foreground">Fee charged per extra credit when client goes over budget.</p>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg border bg-white px-3 py-2.5">
                <div>
                  <p className="text-sm font-medium">Credit Rollover</p>
                  <p className="text-xs text-muted-foreground">
                    {formData.credit_rollover
                      ? "Unused credits carry over to next month"
                      : "Credits expire at end of month"}
                  </p>
                </div>
                <Switch
                  checked={formData.credit_rollover ?? false}
                  onCheckedChange={(v) => setFormData({ ...formData, credit_rollover: v })}
                />
              </div>
            </div>
          )}

          {/* Service Selection */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Included Services <span className="text-destructive">*</span></Label>
              <span className="text-xs text-muted-foreground">
                {formData.services.length} service{formData.services.length !== 1 ? "s" : ""} selected
              </span>
            </div>

            {services.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center border rounded-lg">
                No services available. Create services first.
              </p>
            ) : (
              <div className="space-y-3 border rounded-lg p-3 max-h-64 overflow-y-auto">
                {Object.entries(byCategory).map(([category, catServices]) => (
                  <div key={category}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">{category}</p>
                    <div className="grid gap-2">
                      {catServices.map((svc) => {
                        const selected = selectedIds.has(svc.id)
                        const qty = serviceQty[svc.id] ?? 1
                        return (
                          <div key={svc.id} className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleService(svc.id)}
                              className={`flex flex-1 items-center justify-between rounded-md border px-3 py-2.5 text-left text-sm transition-colors ${
                                selected
                                  ? "border-primary bg-primary/5 text-foreground"
                                  : "border-border hover:border-muted-foreground/50 hover:bg-muted/40"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                                  selected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40"
                                }`}>
                                  {selected && <Check className="h-3 w-3" />}
                                </div>
                                <span className="font-medium">{svc.name}</span>
                              </div>
                              <span className="text-xs text-muted-foreground">
                                {formatCurrency(svc.pricing.amount)}
                                <span className="ml-0.5 opacity-60">/{svc.pricing.type === "monthly" ? "mo" : "proj"}</span>
                              </span>
                            </button>
                            {selected && (
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <button type="button" onClick={() => setQty(svc.id, qty - 1)}
                                  className="w-6 h-6 rounded border border-gray-200 text-sm font-bold flex items-center justify-center hover:bg-gray-100 disabled:opacity-40"
                                  disabled={qty <= 1}>-</button>
                                <input
                                  type="number" min={1} value={qty}
                                  onChange={e => setQty(svc.id, Number(e.target.value))}
                                  className="w-10 h-6 rounded border border-primary text-center text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                                />
                                <button type="button" onClick={() => setQty(svc.id, qty + 1)}
                                  className="w-6 h-6 rounded border border-gray-200 text-sm font-bold flex items-center justify-center hover:bg-gray-100">+</button>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {errors.services && <p className="text-xs text-destructive">{errors.services}</p>}
          </div>

          {/* Package Breakdown + Auto Quota */}
          {formData.services.length > 0 && (
            <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Package Breakdown</p>
                <p className="text-xs text-muted-foreground">Qty = monthly deliverable quota</p>
              </div>

              <div className="space-y-1.5">
                {formData.services.map((svc) => {
                  const qty = serviceQty[svc.id] ?? 1
                  const qType = categoryToQuotaType(svc.category)
                  return (
                    <div key={svc.id} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <button type="button" onClick={() => toggleService(svc.id)}
                          className="text-muted-foreground hover:text-destructive transition-colors flex-shrink-0">
                          <X className="h-3.5 w-3.5" />
                        </button>
                        <span className="truncate">{svc.name}</span>
                        <Badge variant="outline" className="text-xs flex-shrink-0">{svc.category}</Badge>
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0 ${QUOTA_TYPE_COLORS[qType] ?? "bg-gray-100 text-gray-600"}`}>
                          {qType}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => setQty(svc.id, qty - 1)}
                            className="w-5 h-5 rounded border text-xs font-bold flex items-center justify-center hover:bg-gray-100 disabled:opacity-40"
                            disabled={qty <= 1}>-</button>
                          <input type="number" min={1} value={qty}
                            onChange={e => setQty(svc.id, Number(e.target.value))}
                            className="w-10 h-5 rounded border text-center text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-primary" />
                          <button type="button" onClick={() => setQty(svc.id, qty + 1)}
                            className="w-5 h-5 rounded border text-xs font-bold flex items-center justify-center hover:bg-gray-100">+</button>
                        </div>
                        <span className="font-medium w-20 text-right">
                          {qty > 1 && <span className="text-xs text-muted-foreground mr-1">{qty}x</span>}
                          {formatCurrency(svc.pricing.amount * qty)}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Monthly quota pill summary — auto-derived from the qty above, no separate input needed */}
              {Object.keys(derivedQuota).length > 0 && (
                <div className="border-t pt-2">
                  <p className="text-xs font-medium text-muted-foreground mb-1.5">Monthly quota (auto-derived)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(derivedQuota).map(([type, count]) => (
                      <span key={type} className={`text-xs font-semibold px-2 py-0.5 rounded-full ${QUOTA_TYPE_COLORS[type] ?? "bg-gray-100 text-gray-600"}`}>
                        {count} {type}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Price summary */}
              <div className="border-t pt-2 space-y-1">
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Sum of services</span>
                  <span>{formatCurrency(servicesTotal)}</span>
                </div>
                <div className="flex justify-between text-sm font-semibold">
                  <span>Package price</span>
                  <span>{formatCurrency(formData.price)}</span>
                </div>
                {savings > 0 && (
                  <div className="flex justify-between text-sm text-green-600">
                    <span>Client saves</span>
                    <span>{formatCurrency(savings)} ({savingsPct}% off)</span>
                  </div>
                )}
                {savings < 0 && (
                  <p className="text-xs text-amber-600">Package price exceeds sum of services</p>
                )}
              </div>
            </div>
          )}

          {/* Status */}
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <p className="text-sm font-medium">Package Status</p>
              <p className="text-xs text-muted-foreground">Enable or disable this package</p>
            </div>
            <Switch checked={formData.active}
              onCheckedChange={(v) => setFormData({ ...formData, active: v })} />
          </div>

          {errors.submit && (
            <div className="rounded bg-destructive/10 p-3 text-sm text-destructive">{errors.submit}</div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading || formData.services.length === 0}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {packageData ? "Update Package" : "Create Package"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
