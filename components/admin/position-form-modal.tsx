"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Loader2 } from "lucide-react"
import { positionsApi } from "@/lib/admin-api"

interface Department { id: number; name: string }
interface Position {
  id?: number
  name: string
  department_id?: number
  description?: string
  level?: string
  is_active?: boolean
}

interface PositionFormModalProps {
  open: boolean
  onClose: () => void
  position?: Position | null
  departments: Department[]
  defaultDepartmentId?: number
  onSuccess: () => void
}

const LEVELS = ['junior', 'mid', 'senior', 'lead', 'manager', 'director', 'other']

export function PositionFormModal({ open, onClose, position, departments, defaultDepartmentId, onSuccess }: PositionFormModalProps) {
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [form, setForm] = useState<Position>({
    name: '', department_id: undefined, description: '', level: '', is_active: true,
  })

  useEffect(() => {
    if (open) {
      setErrors({})
      setForm(position ? { ...position } : { name: '', description: '', level: '', is_active: true, department_id: defaultDepartmentId })
    }
  }, [open, position, defaultDepartmentId])

  const set = (key: keyof Position, value: any) => setForm(f => ({ ...f, [key]: value }))

  const handleSubmit = async () => {
    setLoading(true)
    setErrors({})
    try {
      const res = position?.id
        ? await positionsApi.update(position.id, form)
        : await positionsApi.create(form as any)
      if (res?.success) { onSuccess(); onClose() }
      else setErrors(res?.errors || { general: res?.message || 'Something went wrong' })
    } catch (e: any) {
      setErrors({ general: e.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-md" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{position?.id ? 'Edit Position' : 'New Position'}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          {errors.general && <p className="text-sm text-destructive">{errors.general}</p>}

          <div className="space-y-1.5">
            <Label>Position Name <span className="text-destructive">*</span></Label>
            <Input value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Senior Designer" />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>Department</Label>
            <Select value={form.department_id ? String(form.department_id) : '__none__'} onValueChange={v => set('department_id', v === '__none__' ? undefined : Number(v))}>
              <SelectTrigger><SelectValue placeholder="All departments" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No Department</SelectItem>
                {departments.map(d => <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Level</Label>
            <Select value={form.level || '__none__'} onValueChange={v => set('level', v === '__none__' ? undefined : v)}>
              <SelectTrigger><SelectValue placeholder="Select level" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No Level</SelectItem>
                {LEVELS.map(l => <SelectItem key={l} value={l}>{l.charAt(0).toUpperCase() + l.slice(1)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Description</Label>
            <textarea
              className="w-full min-h-[80px] rounded-md border bg-transparent px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
              value={form.description || ''}
              onChange={e => set('description', e.target.value)}
              placeholder="Optional description..."
            />
          </div>

          <div className="flex items-center gap-3">
            <Switch checked={!!form.is_active} onCheckedChange={v => set('is_active', v)} />
            <Label>Active</Label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {position?.id ? 'Save Changes' : 'Create Position'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
