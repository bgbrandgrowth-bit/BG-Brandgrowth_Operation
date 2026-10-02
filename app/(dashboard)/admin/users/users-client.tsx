"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Plus, Search, Filter, MoreVertical, Mail, Phone, Shield, Edit2, Trash2 } from "lucide-react"
import { formatDate } from "@/lib/utils"
import { useState } from "react"
import { API_URL } from "@/lib/config"

function getAvatarUrl(avatar: string | null) {
  if (!avatar) return null;
  if (avatar.startsWith('http') && !avatar.includes('localhost') && !avatar.includes('127.0.0.1')) {
    const storageMatch = avatar.indexOf('/storage/');
    if (storageMatch === -1) return avatar;
  }
  let path = avatar;
  const storageIndex = avatar.indexOf('/storage/');
  if (storageIndex !== -1) {
    path = avatar.substring(storageIndex + '/storage/'.length);
  } else if (avatar.startsWith('storage/')) {
    path = avatar.substring('storage/'.length);
  }
  const baseUrl = API_URL.replace(/\/$/, '');
  return `${baseUrl}/storage/${path}`;
}

interface User {
  id: number
  name: string
  email: string
  phone?: string
  position?: string
  department?: string
  avatar: string
  is_active: boolean
  last_login_at?: string
  roles?: Array<{
    id: number
    name: string
    slug: string
  }>
}

interface UsersClientProps {
  users: User[]
  stats: {
    total: number
    active: number
    inactive: number
    by_department?: Record<string, number>
  }
  roles: any[]
}

export function UsersClient({ users, stats, roles }: UsersClientProps) {
  const [searchQuery, setSearchQuery] = useState("")

  const getTeamColor = (name: string) => {
    const colors: Record<string, string> = {
      'Management': 'blue',
      'Creative': 'purple',
      'Content': 'green',
      'Marketing': 'orange',
      'Sales': 'red',
      'Production': 'cyan'
    }
    return colors[name] || 'gray'
  }

  const getRoleColor = (slug: string) => {
    const colors: Record<string, string> = {
      'admin': 'red',
      'manager': 'blue',
      'employee': 'green',
      'client': 'purple'
    }
    return colors[slug] || 'gray'
  }

  const filteredUsers = (users || []).filter(user => 
    user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    user.email.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const teamStats = stats?.by_department ? 
    Object.entries(stats.by_department).map(([name, count]) => ({
      name,
      members: count,
      color: getTeamColor(name)
    })) : []

  return (
    <>
      {/* Header */}
      <header className="border-b bg-card px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Users & Teams</h1>
            <p className="text-sm text-muted-foreground">Manage users, teams, roles, and permissions</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline">
              <Filter className="mr-2 h-4 w-4" />
              Filter
            </Button>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add User
            </Button>
          </div>
        </div>
      </header>

      <div className="p-6 space-y-6">
        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.total || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {stats?.active || 0} active, {stats?.inactive || 0} inactive
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Active Now</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.active || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">Currently online</p>
            </CardContent>
          </Card>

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
              <CardTitle className="text-sm font-medium">Teams</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{teamStats.length}</div>
              <p className="text-xs text-muted-foreground mt-1">Departments</p>
            </CardContent>
          </Card>
        </div>

        {/* Search and Filters */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>All Users ({filteredUsers.length})</CardTitle>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search users..."
                    className="pl-9 pr-4 py-2 border rounded-lg w-64"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {filteredUsers.map((user) => {
                const avatarSrc = getAvatarUrl(user.avatar);
                const initials = user.name ? user.name.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase() : '?';
                return (
                <div key={user.id} className="flex items-center gap-4 p-4 border rounded-lg hover:bg-accent/50 transition-colors">
                  <div className="h-10 w-10 shrink-0 rounded-full bg-primary/10 flex items-center justify-center font-semibold overflow-hidden">
                    {avatarSrc ? (
                      <img src={avatarSrc} alt={user.name} className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-primary">{initials}</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold">{user.name}</h3>
                      <Badge variant={user.is_active ? "default" : "secondary"}>
                        {user.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Mail className="h-3 w-3" />
                        {user.email}
                      </span>
                      {user.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {user.phone}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <p className="text-sm font-medium">{user.position || 'N/A'}</p>
                      <p className="text-xs text-muted-foreground">{user.department || 'No Department'}</p>
                    </div>
                    {user.roles && user.roles.length > 0 && (
                      <Badge variant="outline" className="ml-2">
                        <Shield className="mr-1 h-3 w-3" />
                        {user.roles[0].name}
                      </Badge>
                    )}
                    <Button variant="ghost" size="sm">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )})}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
