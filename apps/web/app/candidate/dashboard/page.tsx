'use client';

import { PortalShell } from '@/components/layout/PortalShell';
import { Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Calendar, CheckCircle2, FileText, Sparkles, X } from 'lucide-react';
import Link from 'next/link';

interface DashboardData {
  profileCompletion: number;
  stats: {
    totalApplications: number;
    underReview: number;
    shortlisted: number;
    upcomingInterviews: number;
    savedJobs: number;
  };
  recentApplications: Array<{
    id: string;
    status: string;
    appliedAt: string;
    job: { id: string; title: string; company: { name: string } };
    matchResult?: { score: number } | null;
  }>;
  recommendedJobs: Array<{
    id: string;
    title: string;
    location: string;
    workMode: string;
    company: { name: string };
    matchPreviewScore: number;
    reason: string;
  }>;
}

export default function CandidateDashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['candidate-dashboard'],
    queryFn: () => apiFetch<DashboardData>('/candidates/dashboard'),
  });

  const dismissRecommendation = async (jobId: string) => {
    await apiFetch(`/candidates/recommendations/${jobId}/dismiss`, { method: 'POST' });
    await queryClient.invalidateQueries({ queryKey: ['candidate-dashboard'] });
  };

  return (
    <PortalShell allowedRoles={['CANDIDATE']}>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Welcome back, {user?.fullName}
            </h1>
            <p className="text-sm text-slate-600">
              Track your applications, resume analysis, and personalized job matches.
            </p>
          </div>
          <Link href="/jobs">
            <Button>Browse Open Jobs</Button>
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
            {/* Profile completion */}
            <Card>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Profile Completion</p>
                  <p className="text-xs text-slate-500">
                    Complete your profile and upload a resume for stronger AI matching.
                  </p>
                </div>
                <span className="text-lg font-bold text-indigo-600">
                  {data.profileCompletion}%
                </span>
              </div>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all"
                  style={{ width: `${data.profileCompletion}%` }}
                />
              </div>
            </Card>

            {/* Stats */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  label: 'Total Applications',
                  value: data.stats.totalApplications,
                  icon: <Briefcase className="h-5 w-5 text-indigo-600" />,
                },
                {
                  label: 'Under Review',
                  value: data.stats.underReview,
                  icon: <FileText className="h-5 w-5 text-amber-600" />,
                },
                {
                  label: 'Shortlisted',
                  value: data.stats.shortlisted,
                  icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
                },
                {
                  label: 'Upcoming Interviews',
                  value: data.stats.upcomingInterviews,
                  icon: <Calendar className="h-5 w-5 text-indigo-600" />,
                },
              ].map((stat) => (
                <Card key={stat.label} className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                    <p className="mt-1 text-2xl font-bold text-slate-900">{stat.value}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">{stat.icon}</div>
                </Card>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Recommended Jobs */}
              <Card>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                    <Sparkles className="h-5 w-5 text-indigo-600" />
                    Recommended for You
                  </h2>
                  <Link href="/jobs" className="text-xs font-medium text-indigo-600 hover:underline">
                    View all
                  </Link>
                </div>
                {data.recommendedJobs.length === 0 ? (
                  <EmptyState
                    title="No recommendations yet"
                    description="Add skills to your profile or upload a resume to unlock personalized recommendations."
                  />
                ) : (
                  <div className="space-y-3">
                    {data.recommendedJobs.map((job) => (
                      <div
                        key={job.id}
                        className="rounded-xl border border-slate-200 p-4 transition-colors hover:border-indigo-200"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <Link
                              href={`/jobs/${job.id}`}
                              className="font-semibold text-slate-900 hover:text-indigo-600"
                            >
                              {job.title}
                            </Link>
                            <p className="text-xs text-slate-500">
                              {job.company.name} • {job.location} • {job.workMode}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="indigo">{job.matchPreviewScore}% match</Badge>
                            <button
                              onClick={() => void dismissRecommendation(job.id)}
                              aria-label="Dismiss recommendation"
                              className="rounded p-1 text-slate-400 hover:bg-slate-100"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-2 text-xs text-slate-600">{job.reason}</p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Recent Applications */}
              <Card>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-slate-900">Recent Applications</h2>
                  <Link
                    href="/candidate/applications"
                    className="text-xs font-medium text-indigo-600 hover:underline"
                  >
                    Track all
                  </Link>
                </div>
                {data.recentApplications.length === 0 ? (
                  <EmptyState
                    title="No applications yet"
                    description="Explore open roles and submit your first application."
                    action={
                      <Link href="/jobs">
                        <Button size="sm">Find Jobs</Button>
                      </Link>
                    }
                  />
                ) : (
                  <div className="space-y-3">
                    {data.recentApplications.map((app) => (
                      <div
                        key={app.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">{app.job.title}</p>
                          <p className="text-xs text-slate-500">
                            {app.job.company.name} • Applied{' '}
                            {new Date(app.appliedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <Badge variant="indigo">{app.status.replace('_', ' ')}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </>
        )}
      </div>
    </PortalShell>
  );
}
