'use client';

import { PortalShell } from '@/components/layout/PortalShell';
import { Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useQuery } from '@tanstack/react-query';
import { Briefcase, Calendar, CheckCircle2, Users } from 'lucide-react';
import Link from 'next/link';

interface RecruiterDashboard {
  stats: {
    activeJobs: number;
    totalJobs: number;
    totalApplicants: number;
    newApplicants: number;
    shortlisted: number;
    interviewsScheduled: number;
    hires: number;
    shortlistRate: number;
    hireRate: number;
  };
  recentApplicants: Array<{
    id: string;
    status: string;
    appliedAt: string;
    job: { id: string; title: string };
    candidateProfile: { user: { fullName: string; email: string } };
    matchResult?: { score: number } | null;
  }>;
}

export default function RecruiterDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['recruiter-dashboard'],
    queryFn: () => apiFetch<RecruiterDashboard>('/recruiters/dashboard'),
  });

  return (
    <PortalShell allowedRoles={['RECRUITER']}>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Recruiter Workspace</h1>
            <p className="text-sm text-slate-600">
              Monitor open roles, AI-ranked applicants, and interview pipelines.
            </p>
          </div>
          <Link href="/recruiter/jobs">
            <Button>Manage Job Postings</Button>
          </Link>
        </div>

        {isLoading || !data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  label: 'Active Job Postings',
                  value: data.stats.activeJobs,
                  sub: `${data.stats.totalJobs} total`,
                  icon: <Briefcase className="h-5 w-5 text-indigo-600" />,
                },
                {
                  label: 'Total Applicants',
                  value: data.stats.totalApplicants,
                  sub: `${data.stats.newApplicants} new`,
                  icon: <Users className="h-5 w-5 text-indigo-600" />,
                },
                {
                  label: 'Shortlisted',
                  value: data.stats.shortlisted,
                  sub: `${data.stats.shortlistRate}% shortlist rate`,
                  icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
                },
                {
                  label: 'Interviews Scheduled',
                  value: data.stats.interviewsScheduled,
                  sub: `${data.stats.hires} hires (${data.stats.hireRate}%)`,
                  icon: <Calendar className="h-5 w-5 text-amber-600" />,
                },
              ].map((s) => (
                <Card key={s.label} className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500">{s.label}</p>
                    <p className="mt-1 text-2xl font-bold text-slate-900">{s.value}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{s.sub}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">{s.icon}</div>
                </Card>
              ))}
            </div>

            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900">Recent Applicants</h2>
                <Link
                  href="/recruiter/applicants"
                  className="text-xs font-medium text-indigo-600 hover:underline"
                >
                  Open ATS Pipeline
                </Link>
              </div>
              {data.recentApplicants.length === 0 ? (
                <EmptyState
                  title="No applicants yet"
                  description="Publish a job posting to start receiving candidate applications."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="py-2.5 pr-4">Candidate</th>
                        <th className="py-2.5 pr-4">Role</th>
                        <th className="py-2.5 pr-4">AI Match</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5">Applied</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.recentApplicants.map((app) => (
                        <tr key={app.id}>
                          <td className="py-3 pr-4 font-medium text-slate-900">
                            {app.candidateProfile.user.fullName}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">{app.job.title}</td>
                          <td className="py-3 pr-4">
                            {app.matchResult ? (
                              <Badge variant="indigo">{app.matchResult.score}%</Badge>
                            ) : (
                              <span className="text-xs text-slate-400">Pending</span>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            <Badge variant="slate">{app.status.replace('_', ' ')}</Badge>
                          </td>
                          <td className="py-3 text-xs text-slate-500">
                            {new Date(app.appliedAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </PortalShell>
  );
}
