"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Plus, Shield, Edit2, Trash2, CheckSquare, Lock } from "lucide-react"
import { useState } from "react"

interface Role {
  id: number
  name: string
  slug: string
  description?: string
  color?: string
  is_active: boolean
  users_count: number
  permissions_count: number
  permissions?: Array<{
    id: number
    name: string
    slug: string
    module: string
  }>
}

interface PermissionGroup {
  module: string
  permissions: Array<{
    id: number
    name: string
    slug: string
    module: string
  }>
}

interface RolesClientProps {
  roles: Role[]
  permissionGroups: PermissionGroup[]
}

export function RolesClient({ roles, permissionGroups }: RolesClientProps) {
  const [selectedRole, setSelectedRole] = useState<Role | null>(null)

  const totalUsers = (roles || []).reduce((sum, r) => sum + r.users_count, 0)
  const customRoles = (roles || []).filter(r => !['admin', 'manager', 'employee', 'client'].includes(r.slug)).length

  const getRoleColor = (slug: string) => {
    const colors: Record<string, string> = {
      'admin': 'red',
      'manager': 'blue',
      'employee': 'green',
      'client': 'purple'
    }
    return colors[slug] || 'gray'
  }

  return (
    <>
      <header className="border-b bg-card px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Roles & Permissions</h1>
            <p className="text-sm text-muted-foreground">Manage user roles and their permissions</p>
          </div>
          <div className="flex items-center gap-3">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Role
            </Button>
          </div>
        </div>
      </header>

      <div className="p-6 space-y-6">
        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Total Roles</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{roles?.length || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">Permission groups</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Custom Roles</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{customRoles}</div>
              <p className="text-xs text-muted-foreground mt-1">User-defined roles</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalUsers}</div>
              <p className="text-xs text-muted-foreground mt-1">Across all roles</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Permissions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {(permissionGroups || []).reduce((sum, g) => sum + g.permissions.length, 0)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Total available</p>
            </CardContent>
          </Card>
        </div>

        {/* Roles Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(roles || []).map((role) => (
            <Card key={role.id} className="hover:border-primary transition-colors cursor-pointer">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`h-10 w-10 rounded-lg bg-${getRoleColor(role.slug)}-100 flex items-center justify-center`}>
                      <Shield className={`h-5 w-5 text-${getRoleColor(role.slug)}-600`} />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{role.name}</CardTitle>
                      <Badge variant="outline" className="mt-1">{role.slug}</Badge>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm">
                    <Edit2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  {role.description || 'No description'}
                </p>
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1">
                      <CheckSquare className="h-4 w-4 text-muted-foreground" />
                      {role.permissions_count} permissions
                    </span>
                    <span className="flex items-center gap-1">
                      <Lock className="h-4 w-4 text-muted-foreground" />
                      {role.users_count} users
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Permissions by Module */}
        <Card>
          <CardHeader>
            <CardTitle>All Permissions</CardTitle>
            <CardDescription>Grouped by module</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {(permissionGroups || []).map((group) => (
                <div key={group.module}>
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <Shield className="h-4 w-4" />
                    {group.module}
                    <Badge variant="secondary">{group.permissions.length}</Badge>
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                    {group.permissions.map((permission) => (
                      <div
                        key={permission.id}
                        className="flex items-center gap-2 p-2 border rounded text-sm"
                      >
                        <CheckSquare className="h-3 w-3 text-muted-foreground" />
                        <span>{permission.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
