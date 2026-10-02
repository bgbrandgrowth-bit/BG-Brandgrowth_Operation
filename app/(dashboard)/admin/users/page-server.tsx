import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Plus, Search, Filter, Mail, Phone, Shield, Edit2, Trash2 } from "lucide-react"
import { formatDate } from "@/lib/utils"
import { cookies } from 'next/headers'

// Server Component - fetches data on server like PHP
async function getUsersData() {
  const cookieStore = cookies()
  const token = cookieStore.get('auth_token')?.value

  if (!token) {
    return { users: [], stats: null, roles: [] }
  }

  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://192.168.100.8:7000'
    
    const [usersRes, statsRes, rolesRes] = await Promise.all([
      fetch(`${baseUrl}/api/admin/users`, {
        headers: { 'Authorization': `Bearer ${token}` },
        cache: 'no-store' // Always fresh data like PHP
      }),
      fetch(`${baseUrl}/api/admin/users/stats`, {
        headers: { 'Authorization': `Bearer ${token}` },
        cache: 'no-store'
      }),
      fetch(`${baseUrl}/api/admin/roles`, {
        headers: { 'Authorization': `Bearer ${token}` },
        cache: 'no-store'
      })
    ])

    const [usersData, statsData, rolesData] = await Promise.all([
      usersRes.json(),
      statsRes.json(),
      rolesRes.json()
    ])

    return {
      users: usersData.data?.data || [],
      stats: statsData.data || null,
      roles: rolesData.data?.data || []
    }
  } catch (error) {
    console.error('Failed to fetch data:', error)
    return { users: [], stats: null, roles: [] }
  }
}

// Server Component - NO loading state, renders with data instantly like PHP
export default async function UsersPage() {
  const { users, stats, roles } = await getUsersData()

  const teamStats = stats?.by_department ? 
    Object.entries(stats.by_department).map(([name, count]) => ({
      name,
      members: count,
      color: getTeamColor(name)
    })) : []

  // Page renders instantly with data - just like PHP!
  return (
    <div className="flex min-h-screen bg-background">
      <main className="main-content">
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
          {/* Stats Cards - Rendered instantly with data */}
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

          {/* Users Table - Instant render */}
          <Card>
            <CardHeader>
              <CardTitle>All Users</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {users.map((user: any) => (
                  <div key={user.id} className="flex items-center gap-4 p-4 border rounded-lg">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <span className="text-sm font-semibold">{user.avatar}</span>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold">{user.name}</h3>
                      <p className="text-sm text-muted-foreground">{user.email}</p>
                    </div>
                    <Badge variant={user.is_active ? "default" : "secondary"}>
                      {user.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}

function getTeamColor(name: string) {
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
