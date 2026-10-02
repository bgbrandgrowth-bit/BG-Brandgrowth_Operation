"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2 } from "lucide-react"
import { usersApi, rolesApi } from "@/lib/admin-api"

interface Role {
  id: number
  name: string
}

interface BulkActionsDialogProps {
  open: boolean
  onClose: () => void
  selectedUserIds: number[]
  onSuccess: () => void
}

export function BulkActionsDialog({ open, onClose, selectedUserIds, onSuccess }: BulkActionsDialogProps) {
  const [loading, setLoading] = useState(false)
  const [action, setAction] = useState<string>("")
  const [roleId, setRoleId] = useState<string>("")
  const [roles, setRoles] = useState<Role[]>([])
  const [error, setError] = useState<string>("")

  useEffect(() => {
    if (open) {
      loadRoles()
      setAction("")
      setRoleId("")
      setError("")
    }
  }, [open])

  const loadRoles = async () => {
    try {
      const result = await rolesApi.getAll()
      if (result?.success && result.data) {
        setRoles(Array.isArray(result.data) ? result.data : result.data.data || [])
      }
    } catch (error) {
      console.error('Failed to load roles:', error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (!action) {
      setError("Please select an action")
      return
    }

    if (action === 'assign_role' && !roleId) {
      setError("Please select a role")
      return
    }

    setLoading(true)

    try {
      const result = await usersApi.bulkAction(
        action as any,
        selectedUserIds,
        roleId ? parseInt(roleId) : undefined
      )

      if (result?.success) {
        onSuccess()
        onClose()
      } else {
        setError(result?.message || 'Failed to perform bulk action')
      }
    } catch (error: any) {
      console.error('Error performing bulk action:', error)
      setError(error.message || 'Failed to perform bulk action')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Bulk Actions</DialogTitle>
          <DialogDescription>
            Perform actions on {selectedUserIds.length} selected user{selectedUserIds.length !== 1 ? 's' : ''}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="action">Action</Label>
            <Select value={action} onValueChange={setAction}>
              <SelectTrigger>
                <SelectValue placeholder="Select action" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="activate">Activate Users</SelectItem>
                <SelectItem value="deactivate">Deactivate Users</SelectItem>
                <SelectItem value="assign_role">Assign Role</SelectItem>
                <SelectItem value="delete">Delete Users</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {action === 'assign_role' && (
            <div className="space-y-2">
              <Label htmlFor="role">Role</Label>
              <Select value={roleId} onValueChange={setRoleId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((role) => (
                    <SelectItem key={role.id} value={role.id.toString()}>
                      {role.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {action === 'delete' && (
            <div className="p-3 text-sm bg-destructive/10 text-destructive rounded">
              <strong>Warning:</strong> This action cannot be undone. Selected users will be permanently deleted.
            </div>
          )}

          {error && (
            <div className="p-3 text-sm text-destructive bg-destructive/10 rounded">
              {error}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={loading}
              variant={action === 'delete' ? 'destructive' : 'default'}
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Apply Action
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
