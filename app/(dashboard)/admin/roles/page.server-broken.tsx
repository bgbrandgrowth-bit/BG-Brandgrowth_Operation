import { cookies } from 'next/headers'
import { RolesClient } from './roles-client'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://192.168.100.8:8000'

async function getRolesData() {
  const cookieStore = cookies()
  const token = cookieStore.get('auth_token')?.value

  if (!token) {
    return { roles: [], permissionGroups: [] }
  }

  try {
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    }

    const [rolesRes, permissionsRes] = await Promise.all([
      fetch(`${API_URL}/api/admin/roles`, {
        headers,
        cache: 'no-store',
      }),
      fetch(`${API_URL}/api/admin/permissions/grouped`, {
        headers,
        cache: 'no-store',
      }),
    ])

    if (!rolesRes.ok || !permissionsRes.ok) {
      throw new Error('Failed to fetch data')
    }

    const [rolesData, permissionsData] = await Promise.all([
      rolesRes.json(),
      permissionsRes.json(),
    ])

    return {
      roles: rolesData.data?.data || [],
      permissionGroups: permissionsData.data || [],
    }
  } catch (error) {
    console.error('Failed to fetch roles data:', error)
    return { roles: [], permissionGroups: [] }
  }
}

// Server Component - Instant render like PHP!
export default async function RolesPage() {
  const { roles, permissionGroups } = await getRolesData()

  return (
    <div className="flex min-h-screen bg-background">
      <main className="main-content">
        <RolesClient roles={roles} permissionGroups={permissionGroups} />
      </main>
    </div>
  )
}
