"use client"

import { useEffect, useMemo, useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, Info } from "lucide-react"
import { rolesApi, departmentsApi } from "@/lib/admin-api"

interface Permission {
  id: number
  name: string
  slug: string
  module: string
}

interface PermissionGroup {
  module: string
  permissions: Permission[]
}

interface Role {
  id?: number
  name: string
  slug?: string
  description?: string
  department_id?: number | null
  permissions?: Array<Permission> | string[] | number[]
}

interface Department {
  id: number
  name: string
  slug: string
}

interface RoleFormModalProps {
  open: boolean
  onClose: () => void
  role?: Role | null
  permissionGroups: PermissionGroup[]
  onSuccess: () => void
}

export function RoleFormModal({ open, onClose, role, permissionGroups, onSuccess }: RoleFormModalProps) {
  const isClientRole = role?.slug === 'client'
  const isProtectedRole = ['admin', 'super_admin', 'manager', 'employee', 'client', 'crm_staff', 'crm_manager', 'production_staff', 'production_manager'].includes(role?.slug ?? '')
  // Admin/super_admin are truly global — no department scope. Other protected roles can still be dept-scoped.
  const isGlobalOnlyRole = ['admin', 'super_admin'].includes(role?.slug ?? '')

  // For the client role: show client_portal first, then the rest collapsed
  const orderedGroups = useMemo(() => {
    if (!isClientRole) return permissionGroups
    const portal = permissionGroups.filter(g => g.module === 'client_portal')
    const rest   = permissionGroups.filter(g => g.module !== 'client_portal')
    return [...portal, ...rest]
  }, [permissionGroups, isClientRole])

  const [staffExpanded, setStaffExpanded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [departments, setDepartments] = useState<Department[]>([])
  const [formData, setFormData] = useState<Role>({
    name: "",
    description: "",
    department_id: null,
    permissions: [],
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const permissionsBySlug = useMemo(() => {
    const map = new Map<string, number>()
    permissionGroups.forEach((group) => {
      group.permissions.forEach((permission) => {
        map.set(permission.slug, permission.id)
      })
    })
    return map
  }, [permissionGroups])

  useEffect(() => {
    if (open) {
      setStaffExpanded(false)
      // Load departments for the selector
      departmentsApi.getAll().then(res => {
        if (res?.success) setDepartments(res.data?.data ?? res.data ?? [])
      }).catch(() => {})

      if (role) {
        const rolePermissions = role.permissions || []
        const permissionIds = Array.isArray(rolePermissions)
          ? rolePermissions
              .map((permission) => {
                if (typeof permission === "number") return permission
                if (typeof permission === "string") return permissionsBySlug.get(permission) || null
                return permission.id
              })
              .filter((id): id is number => typeof id === "number")
          : []

        setFormData({
          name: role.name || "",
          description: role.description || "",
          department_id: role.department_id ?? null,
          permissions: permissionIds,
        })
      } else {
        setFormData({
          name: "",
          description: "",
          department_id: null,
          permissions: [],
        })
      }
      setErrors({})
    }
  }, [open, role, permissionsBySlug])

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.name?.trim()) {
      newErrors.name = "Role name is required"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const togglePermission = (permissionId: number) => {
    const permissions = formData.permissions as number[]
    const next = permissions.includes(permissionId)
      ? permissions.filter((id) => id !== permissionId)
      : [...permissions, permissionId]

    setFormData({
      ...formData,
      permissions: next,
    })
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!validateForm()) {
      return
    }

    setLoading(true)

    try {
      const submitData = {
        name: formData.name,
        description: formData.description,
        department_id: isGlobalOnlyRole ? undefined : (formData.department_id ?? null),
        permissions: (formData.permissions as number[]) || [],
      }

      let result
      if (role?.id) {
        result = await rolesApi.update(role.id, submitData)
      } else {
        result = await rolesApi.create(submitData)
      }

      if (result?.success) {
        onSuccess()
        onClose()
      } else {
        setErrors({ submit: result?.message || "Failed to save role" })
      }
    } catch (error: any) {
      console.error("Error saving role:", error)
      setErrors({ submit: error.message || "Failed to save role" })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{role ? "Edit Role" : "Create Role"}</DialogTitle>
          <DialogDescription>
            {role ? "Update role details and permissions" : "Define a new role and its permissions"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="role-name">
                Role Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="role-name"
                value={formData.name}
                onChange={(event) => setFormData({ ...formData, name: event.target.value })}
                placeholder="Admin, Editor, Manager"
                disabled={isProtectedRole}
              />
              {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
              {isProtectedRole && <p className="text-xs text-muted-foreground">System role name is locked. You can still edit description and permissions.</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="role-description">Description</Label>
              <Input
                id="role-description"
                value={formData.description}
                onChange={(event) => setFormData({ ...formData, description: event.target.value })}
                placeholder="Short description"
              />
            </div>
          </div>

          {/* Department association — only for non-system roles */}
          {!isGlobalOnlyRole && (
            <div className="space-y-2">
              <Label>Department <span className="text-xs text-muted-foreground font-normal">(optional — scope this role to a specific department)</span></Label>
              <Select
                value={formData.department_id ? String(formData.department_id) : "__none"}
                onValueChange={(v) => setFormData({ ...formData, department_id: v === "__none" ? null : Number(v) })}
              >
                <SelectTrigger className="h-9 bg-background">
                  <SelectValue placeholder="All departments (global)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">All departments (global)</SelectItem>
                  {departments.map(d => (
                    <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Scoped roles are suggested first when assigning staff within that department.</p>
            </div>
          )}

          <div className="space-y-3">
            <Label>Permissions</Label>

            {isClientRole && (
              <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-800 p-3 text-sm text-blue-700 dark:text-blue-400">
                <Info className="h-4 w-4 mt-0.5 shrink-0" />
                <span>
                  <strong>Client Portal Role</strong> — The <em>client_portal</em> permissions below control what clients see in their portal.
                  Staff-system permissions (admin, crm, people, etc.) are not applicable to portal clients.
                </span>
              </div>
            )}

            <div className="space-y-4">
              {(isClientRole ? orderedGroups.filter(g => g.module === 'client_portal') : orderedGroups).map((group) => (
                <div key={group.module} className={`rounded-lg border p-3 ${
                  group.module === 'client_portal' ? 'border-blue-300 dark:border-blue-700 bg-blue-50/50 dark:bg-blue-950/20' : ''
                }`}>
                  <div className="text-sm font-semibold mb-3 capitalize">
                    {group.module === 'client_portal' ? '🌐 Client Portal Permissions' : group.module}
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    {group.permissions.map((permission) => (
                      <div
                        key={permission.id}
                        className="flex items-center gap-2 text-sm cursor-pointer select-none"
                        onClick={() => togglePermission(permission.id)}
                      >
                        <Checkbox
                          checked={(formData.permissions as number[]).includes(permission.id)}
                          onCheckedChange={() => togglePermission(permission.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <span>{permission.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {isClientRole && (
              <div>
                <button
                  type="button"
                  className="text-xs text-muted-foreground underline underline-offset-2"
                  onClick={() => setStaffExpanded(v => !v)}
                >
                  {staffExpanded ? 'Hide' : 'Show'} staff-system permissions
                </button>
                {staffExpanded && (
                  <div className="mt-3 space-y-4 opacity-60">
                    {orderedGroups.filter(g => g.module !== 'client_portal').map((group) => (
                      <div key={group.module} className="rounded-lg border p-3">
                        <div className="text-sm font-medium mb-3 capitalize">{group.module}</div>
                        <div className="grid gap-2 md:grid-cols-2">
                          {group.permissions.map((permission) => (
                            <div
                              key={permission.id}
                              className="flex items-center gap-2 text-sm cursor-pointer select-none"
                              onClick={() => togglePermission(permission.id)}
                            >
                              <Checkbox
                                checked={(formData.permissions as number[]).includes(permission.id)}
                                onCheckedChange={() => togglePermission(permission.id)}
                                onClick={(e) => e.stopPropagation()}
                              />
                              <span>{permission.name}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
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
              {role ? "Update Role" : "Create Role"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
