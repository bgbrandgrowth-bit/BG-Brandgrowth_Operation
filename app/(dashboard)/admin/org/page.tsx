'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { orgApi, OrgDepartment, OrgStaffMember } from '@/lib/admin-api';
import { cn } from '@/lib/utils';
import { RefreshCw, Search, Users, Crown, Mail, Building2, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { API_URL } from '@/lib/config';
const PALETTE = [
  '#6366f1','#8b5cf6','#ec4899','#f43f5e','#f97316',
  '#eab308','#22c55e','#10b981','#14b8a6','#3b82f6',
  '#06b6d4','#a855f7',
];

function deptColor(dept: OrgDepartment, idx: number) { return dept.color || PALETTE[idx % PALETTE.length]; }
function initials(name: string) { return name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2); }
function avatarUrl(avatar: string | null) {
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

// Tree CSS styles
const TREE_CSS = `
.org-tree-root { display: flex; flex-direction: column; align-items: center; }
.org-tree-ul {
  display: flex; flex-direction: row; justify-content: center;
  position: relative; padding: 28px 20px 0;
  list-style: none; margin: 0;
}
.org-tree-ul::before {
  content: ''; position: absolute;
  top: 0; left: 50%; width: 0; height: 28px;
  border-left: 2px solid #e2e8f0;
}
.org-tree-li {
  display: flex; flex-direction: column; align-items: center;
  position: relative; padding: 0 14px;
}
.org-tree-li::before,
.org-tree-li::after {
  content: ''; position: absolute; top: 0;
  border-top: 2px solid #e2e8f0; width: 50%; height: 28px;
}
.org-tree-li::before { left: 0; }
.org-tree-li::after  { right: 0; }
.org-tree-li:only-child::before,
.org-tree-li:only-child::after { border-top: none; }
.org-tree-li:only-child::before { border: none; }
.org-tree-li:first-child::before { border: none; }
.org-tree-li:last-child::after  { border: none; }
.org-tree-li:first-child::after { border-radius: 6px 0 0 0; }
.org-tree-li:last-child::before { border-radius: 0 6px 0 0; }

.org-staff-ul {
  display: flex; flex-direction: row; justify-content: center;
  position: relative; padding: 28px 8px 0;
  list-style: none; margin: 0;
}
.org-staff-ul::before {
  content: ''; position: absolute;
  top: 0; left: 50%; width: 0; height: 28px;
  border-left: 2px solid #e2e8f0;
}
.org-staff-li {
  display: flex; flex-direction: column; align-items: center;
  position: relative; padding: 0 6px;
}
.org-staff-li::before,
.org-staff-li::after {
  content: ''; position: absolute; top: 0;
  border-top: 2px solid #e2e8f0; width: 50%; height: 28px;
}
.org-staff-li::before { left: 0; }
.org-staff-li::after  { right: 0; }
.org-staff-li:only-child::before,
.org-staff-li:only-child::after { border-top: none; }
.org-staff-li:only-child::before { border: none; }
.org-staff-li:first-child::before { border: none; }
.org-staff-li:last-child::after  { border: none; }
.org-staff-li:first-child::after { border-radius: 6px 0 0 0; }
.org-staff-li:last-child::before { border-radius: 0 6px 0 0; }
`;

// Company root node
function CompanyNode({ totalStaff, deptCount }: { totalStaff: number; deptCount: number }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-primary/30 bg-gradient-to-br from-primary/10 to-primary/5 px-7 py-4 shadow-md min-w-[170px]">
      <div className="h-12 w-12 rounded-xl bg-primary flex items-center justify-center shadow">
        <Building2 className="h-6 w-6 text-primary-foreground" />
      </div>
      <p className="font-bold text-base">Organization</p>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><Users className="h-3 w-3" />{totalStaff}</span>
        <span>·</span>
        <span>{deptCount} depts</span>
      </div>
    </div>
  );
}

// Department node
function DeptNode({ dept, idx, expanded, onToggle }: {
  dept: OrgDepartment; idx: number; expanded: boolean; onToggle: () => void;
}) {
  const color = deptColor(dept, idx);
  const active = dept.staff.filter((s: OrgStaffMember) => s.is_active).length;
  return (
    <button
      onClick={onToggle}
      className="group flex flex-col items-center gap-2 rounded-2xl border-2 px-4 py-3 shadow-sm hover:shadow-md transition-all min-w-[150px] max-w-[180px]"
      style={{ borderColor: `${color}50`, background: `linear-gradient(135deg, ${color}18, ${color}08)` }}
    >
      <div className="h-10 w-10 rounded-xl flex items-center justify-center text-white font-bold text-sm shadow"
        style={{ background: `linear-gradient(135deg, ${color}cc, ${color})` }}>
        {(dept.code ?? dept.name).slice(0, 2).toUpperCase()}
      </div>
      <p className="font-semibold text-sm text-center leading-tight">{dept.name}</p>
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1"><Users className="h-3 w-3" />{dept.users_count}</span>
        <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-green-500 inline-block" />{active}</span>
        {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
      </div>
    </button>
  );
}

// Manager node
function ManagerNode({ manager, color, onClick }: {
  manager: OrgStaffMember; color: string; onClick: () => void;
}) {
  const src = avatarUrl(manager.avatar);
  return (
    <button
      onClick={onClick}
      className="group flex flex-col items-center gap-2 rounded-2xl px-4 py-3 shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all min-w-[140px] max-w-[170px] text-white"
      style={{ background: `linear-gradient(135deg, ${color}dd, ${color})` }}
    >
      <div className="relative">
        <div className="h-12 w-12 rounded-full ring-2 ring-white/40 overflow-hidden bg-white/20 flex items-center justify-center text-base font-bold">
          {src ? <img src={src} alt={manager.name} className="h-full w-full object-cover" /> : initials(manager.name)}
        </div>
        <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-yellow-400 ring-2 ring-white shadow">
          <Crown className="h-3 w-3 text-yellow-900" />
        </span>
      </div>
      <div className="text-center">
        <p className="text-sm font-semibold leading-none">{manager.name}</p>
        <p className="mt-1 text-[11px] text-white/75 truncate max-w-[130px]">{manager.position || 'Manager'}</p>
      </div>
      <div className="flex items-center gap-1 text-[10px] text-white/60">
        <Mail className="h-3 w-3" /><span className="truncate max-w-[120px]">{manager.email}</span>
      </div>
    </button>
  );
}

// Staff leaf node
function StaffNode({ user, color, onClick }: {
  user: OrgStaffMember; color: string; onClick: () => void;
}) {
  const src = avatarUrl(user.avatar);
  return (
    <button
      onClick={onClick}
      className={cn(
        'group flex flex-col items-center gap-1.5 rounded-xl border bg-card px-3 py-3 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all min-w-[110px] max-w-[140px]',
        !user.is_active && 'opacity-60'
      )}
      style={{ borderColor: `${color}30` }}
    >
      <div className="relative">
        <div className="h-10 w-10 rounded-full flex items-center justify-center text-sm font-bold text-white overflow-hidden"
          style={{ background: color }}>
          {src ? <img src={src} alt={user.name} className="h-full w-full object-cover" /> : initials(user.name)}
        </div>
        <span className={cn(
          'absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white',
          user.is_active ? 'bg-green-400' : 'bg-gray-300'
        )} />
      </div>
      <div className="text-center">
        <p className="text-xs font-semibold leading-tight line-clamp-2">{user.name}</p>
        {user.position && <p className="text-[10px] text-muted-foreground truncate max-w-[120px]">{user.position}</p>}
      </div>
    </button>
  );
}

// Vertical connector between levels
function VConn({ color }: { color: string }) {
  return <div className="w-0.5 mx-auto" style={{ height: 28, background: `${color}80` }} />;
}

// Full department branch
function DeptBranch({ dept, idx, search, onUserClick }: {
  dept: OrgDepartment; idx: number; search: string; onUserClick: (id: number) => void;
}) {
  const color = deptColor(dept, idx);
  const [expanded, setExpanded] = useState(true);

  const filteredStaff = useMemo(() => {
    if (!search) return dept.staff;
    const q = search.toLowerCase();
    return dept.staff.filter((s: OrgStaffMember) =>
      s.name.toLowerCase().includes(q) ||
      (s.position ?? '').toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q)
    );
  }, [dept.staff, search]);

  const managerMatch = !search || !!(dept.manager && (
    dept.manager.name.toLowerCase().includes(search.toLowerCase()) ||
    (dept.manager.position ?? '').toLowerCase().includes(search.toLowerCase())
  ));

  if (search && !managerMatch && filteredStaff.length === 0) return null;

  const showManager = !!(dept.manager && managerMatch);
  const showStaff   = filteredStaff.length > 0;

  return (
    <li className="org-tree-li">
      <DeptNode dept={dept} idx={idx} expanded={expanded} onToggle={() => setExpanded(e => !e)} />

      {expanded && (showManager || showStaff) && (
        <>
          <VConn color={color} />

          {showManager && (
            <>
              <ManagerNode manager={dept.manager!} color={color} onClick={() => onUserClick(dept.manager!.id)} />
              {showStaff && <VConn color={color} />}
            </>
          )}

          {showStaff && (
            <ul className="org-staff-ul">
              {filteredStaff.map((s: OrgStaffMember) => (
                <li key={s.id} className="org-staff-li">
                  <StaffNode user={s} color={color} onClick={() => onUserClick(s.id)} />
                </li>
              ))}
            </ul>
          )}

          {!showManager && !showStaff && (
            <p className="text-xs text-muted-foreground/40 pb-2">No members</p>
          )}
        </>
      )}
    </li>
  );
}

// Page
export default function OrgChartPage() {
  const router = useRouter();
  const [departments, setDepartments] = useState<OrgDepartment[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState<string | null>(null);
  const [search, setSearch]           = useState('');
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  const fetchData = async () => {
    setLoading(true); setError(null);
    try {
      const res = await orgApi.getOrgChart();
      if (res.success) { setDepartments(res.data); setLastRefresh(new Date()); }
    } catch { setError('Failed to load organization chart.'); }
    finally   { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const totalStaff = departments.reduce((s, d) => s + d.users_count, 0);

  const visibleDepts = useMemo(() => {
    if (!search) return departments;
    const q = search.toLowerCase();
    return departments.filter(d =>
      d.name.toLowerCase().includes(q) ||
      (d.manager?.name ?? '').toLowerCase().includes(q) ||
      d.staff.some((s: OrgStaffMember) => s.name.toLowerCase().includes(q) || (s.position ?? '').toLowerCase().includes(q))
    );
  }, [departments, search]);

  return (
    <main className="main-content">
      <style>{TREE_CSS}</style>

      <div className="flex flex-col h-full">

        {/* Header */}
        <div className="flex-shrink-0 px-6 pt-6 pb-4 border-b bg-background/90 backdrop-blur-sm sticky top-0 z-10">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-2xl font-bold">Organization Chart</h1>
              <p className="text-xs text-muted-foreground mt-0.5">Last updated: {lastRefresh.toLocaleTimeString()}</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text" value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Search name, position…"
                  className="pl-9 pr-4 py-2 text-sm rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-primary w-60"
                />
              </div>
              <Button variant="outline" size="sm" onClick={fetchData} disabled={loading}>
                <RefreshCw className={cn('h-4 w-4 mr-1', loading && 'animate-spin')} />Refresh
              </Button>
              <Button size="sm" onClick={() => router.push('/admin/users')}>
                <Users className="h-4 w-4 mr-1" />Manage Staff
              </Button>
            </div>
          </div>

          {!loading && departments.length > 0 && (
            <div className="flex items-center gap-6 mt-3 flex-wrap text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5 text-indigo-500" /><strong>{departments.length}</strong> Departments</span>
              <span className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-blue-500" /><strong>{totalStaff}</strong> Total Staff</span>
              <span className="flex items-center gap-1.5"><Crown className="h-3.5 w-3.5 text-yellow-500" /><strong>{departments.filter(d => d.manager).length}</strong> Managers</span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-green-500" />
                <strong>{departments.reduce((s, d) => s + d.staff.filter((u: OrgStaffMember) => u.is_active).length + (d.manager?.is_active ? 1 : 0), 0)}</strong> Active
              </span>
            </div>
          )}
        </div>

        {/* Tree canvas */}
        <div className="flex-1 overflow-auto p-8">

          {loading && departments.length === 0 ? (
            <div className="flex flex-col items-center gap-10 animate-pulse">
              <div className="h-28 w-44 rounded-2xl bg-muted" />
              <div className="flex gap-10">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex flex-col items-center gap-6">
                    <div className="h-24 w-40 rounded-2xl bg-muted" />
                    <div className="h-20 w-36 rounded-2xl bg-muted" />
                    <div className="flex gap-4">
                      {Array.from({ length: 2 }).map((_, j) => <div key={j} className="h-20 w-28 rounded-xl bg-muted" />)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-3 min-h-[300px]">
              <p className="text-muted-foreground">{error}</p>
              <Button variant="outline" onClick={fetchData}><RefreshCw className="h-4 w-4 mr-1" />Retry</Button>
            </div>
          ) : departments.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 min-h-[300px] text-muted-foreground">
              <Building2 className="h-12 w-12 opacity-20" />
              <p>No departments found</p>
            </div>
          ) : (
            <div className="org-tree-root min-w-max mx-auto pb-10">
              <CompanyNode totalStaff={totalStaff} deptCount={departments.length} />
              <ul className="org-tree-ul">
                {visibleDepts.map((dept, i) => (
                  <DeptBranch
                    key={dept.id}
                    dept={dept}
                    idx={departments.indexOf(dept)}
                    search={search}
                    onUserClick={(id) => router.push(`/admin/users?user=${id}`)}
                  />
                ))}
              </ul>
              {visibleDepts.length === 0 && search && (
                <p className="mt-10 text-sm text-muted-foreground">No results for &quot;{search}&quot;</p>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
