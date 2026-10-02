"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Loader2 } from "lucide-react"
import { departmentsApi } from "@/lib/admin-api"

const PALETTE = ['#6366f1','#8b5cf6','#ec4899','#f43f5e','#f97316','#eab308','#22c55e','#10b981','#14b8a6','#06b6d4','#3b82f6','#64748b']

interface User { id: number; name: string }
interface Department {
  id?: number; name: string; description?: string
  manager_id?: number; color?: string; code?: string; is_active?: boolean
}

interface DepartmentFormModalProps {
  open: boolean; onClose: () => void
  department?: Department | null
  users?: User[]
  onSuccess: () => void
}

export function DepartmentFormModal({ open, onClose, department, users = [], onSuccess }: DepartmentFormModalProps) {
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState<Department>({ name: '', description: '', code: '', color: '#6366f1', is_active: true })
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (open) {
      setErrors({})
      setForm(department ? {
        name: department.name || '',
        description: department.description || '',
        manager_id: department.manager_id,
        color: department.color || '#6366f1',
        code: department.code || '',
        is_active: department.is_active ?? true,
      } : { name: '', description: '', code: '', color: '#6366f1', is_active: true })
    }
  }, [open, department])

  const set = (key: keyof Department, value: any) => setForm(f => ({ ...f, [key]: value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) { setErrors({ name: 'Department name is required' }); return }
    setLoading(true); setErrors({})
    try {
      const res = department?.id
        ? await departmentsApi.update(department.id, form)
        : await departmentsApi.create(form)
      if (res?.success) { onSuccess(); onClose() }
      else setErrors({ submit: res?.message || 'Failed to save department' })
    } catch (e: any) {
      setErrors({ submit: e.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{department?.id ? 'Edit Department' : 'New Department'}</DialogTitle>
          <DialogDescription>Organize your team structure with departments</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {errors.submit && <div className="p-3 text-sm text-destructive bg-destructive/10 rounded">{errors.submit}</div>}

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-1.5">
              <Label>Name <span className="text-destructive">*</span></Label>
              <Input value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Design" />
              {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Code</Label>
              <Input value={form.code || ''} onChange={e => set('code', e.target.value)} placeholder="DEPT-001" />
            </div>
            <div className="space-y-1.5">
              <Label>Color</Label>
              <div className="flex gap-1 flex-wrap">
                {PALETTE.map(c => (
                  <button key={c} type="button" onClick={() => set('color', c)}
                    className={`h-6 w-6 rounded-full border-2 transition-transform ${form.color === c ? 'border-foreground scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c }} />
                ))}
              </div>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Description</Label>
              <textarea
                value={form.description || ''}
                onChange={e => set('description', e.target.value)}
                placeholder="Brief description..."
                className="flex min-h-[70px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            {users.length > 0 && (
              <div className="col-span-2 space-y-1.5">
                <Label>Department Manager</Label>
                <Select value={form.manager_id ? String(form.manager_id) : '__none__'} onValueChange={v => set('manager_id', v === '__none__' ? undefined : Number(v))}>
                  <SelectTrigger><SelectValue placeholder="Select manager" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">No Manager</SelectItem>
                    {users.map(u => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="col-span-2 flex items-center gap-3">
              <Switch checked={!!form.is_active} onCheckedChange={v => set('is_active', v)} />
              <Label>Active</Label>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {department?.id ? 'Save Changes' : 'Create Department'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
