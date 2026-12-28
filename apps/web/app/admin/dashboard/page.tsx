'use client';

import { PortalShell } from '@/components/layout/PortalShell';
import { Badge, Button, Card, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';

interface AdminOverview {
  stats: {
    totalUsers: number;
    totalCompanies: number;
    totalJobs: number;
    totalApplications: number;
    reportedJobsCount: number;
    aiFailuresCount: number;
  };
  auditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    createdAt: string;
    user?: { email: string } | null;
  }>;
}

interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  isActive: boolean;
}

export default function AdminDashboardPage() {
  const queryClient = useQueryClient();

  const { data: overview, isLoading } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => apiFetch<AdminOverview>('/admin/overview'),
  });

  const { data: users } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiFetch<AdminUser[]>('/admin/users'),
  });

  const toggleStatus = async (userId: string, isActive: boolean) => {
    await apiFetch(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
    await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    await queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
  };

  return (
    <PortalShell allowedRoles={['ADMIN']}>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-slate-900">Platform Administration</h1>

        {isLoading || !overview ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Users', value: overview.stats.totalUsers },
                { label: 'Companies', value: overview.stats.totalCompanies },
                { label: 'Jobs', value: overview.stats.totalJobs },
                { label: 'Applications', value: overview.stats.totalApplications },
                { label: 'Reported Jobs', value: overview.stats.reportedJobsCount },
                { label: 'AI Failures', value: overview.stats.aiFailuresCount },
              ].map((s) => (
                <Card key={s.label}>
                  <p className="text-xs text-slate-500">{s.label}</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{s.value}</p>
                </Card>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <h2 className="mb-4 text-lg font-semibold text-slate-900">User Management</h2>
                <div className="space-y-2.5">
                  {users?.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{u.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {u.email} • {u.role}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={u.isActive ? 'emerald' : 'rose'}>
                          {u.isActive ? 'Active' : 'Suspended'}
                        </Badge>
                        {u.role !== 'ADMIN' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void toggleStatus(u.id, !u.isActive)}
                          >
                            {u.isActive ? 'Suspend' : 'Activate'}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card>
                <h2 className="mb-4 text-lg font-semibold text-slate-900">Recent Audit Logs</h2>
                <div className="space-y-2 text-xs">
                  {overview.auditLogs.map((log) => (
                    <div key={log.id} className="rounded-lg bg-slate-50 p-2.5">
                      <span className="font-semibold text-slate-900">{log.action}</span> on{' '}
                      {log.entityType} •{' '}
                      <span className="text-slate-500">
                        {log.user?.email ?? 'system'} ({new Date(log.createdAt).toLocaleString()})
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </>
        )}
      </div>
    </PortalShell>
  );
}
