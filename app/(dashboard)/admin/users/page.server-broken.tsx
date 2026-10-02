import { cookies } from 'next/headers'
import { UsersClient } from './users-client'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

async function getUsersData() {
  const cookieStore = cookies()
  const token = cookieStore.get('auth_token')?.value

  if (!token) {
    return { users: [], stats: { total: 0, active: 0, inactive: 0 }, roles: [] }
  }

  try {
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    }

    const [usersRes, statsRes, rolesRes] = await Promise.all([
      fetch(`${API_URL}/api/admin/users`, {
        headers,
        cache: 'no-store',
      }),
      fetch(`${API_URL}/api/admin/users/stats`, {
        headers,
        cache: 'no-store',
      }),
      fetch(`${API_URL}/api/admin/roles`, {
        headers,
        cache: 'no-store',
      }),
    ])

    if (!usersRes.ok || !statsRes.ok || !rolesRes.ok) {
      throw new Error('Failed to fetch data')
    }

    const [usersData, statsData, rolesData] = await Promise.all([
      usersRes.json(),
      statsRes.json(),
      rolesRes.json(),
    ])

    return {
      users: usersData.data?.data || [],
      stats: statsData.data || { total: 0, active: 0, inactive: 0 },
      roles: rolesData.data?.data || [],
    }
  } catch (error) {
    console.error('Failed to fetch users data:', error)
    return { users: [], stats: { total: 0, active: 0, inactive: 0 }, roles: [] }
  }
}

// Server Component - Data fetched on server, rendered instantly like PHP!
export default async function UsersPageServer() {
  const { users, stats, roles } = await getUsersData()

  return (
    <div className="flex min-h-screen bg-background">
      <main className="main-content">
        <UsersClient users={users} stats={stats} roles={roles} />
      </main>
    </div>
  )
}
