'use client';

import { PortalShell } from '@/components/layout/PortalShell';
import { Card, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface AnalyticsResponse {
  summary: {
    totalJobPostings: number;
    activeJobs: number;
    totalApplicants: number;
    shortlistingRate: number;
    interviewRate: number;
    hiringRate: number;
    avgTimeToHireDays: number;
  };
  pipelineDistribution: Array<{ status: string; count: number }>;
  sourceDistribution: Array<{ source: string; count: number }>;
  applicationsPerJob: Array<{ jobTitle: string; applications: number }>;
}

const COLORS = ['#4F46E5', '#6366F1', '#10B981', '#F59E0B', '#EC4899', '#64748B'];

export default function RecruiterAnalyticsPage() {
  const [days, setDays] = useState(30);

  const { data, isLoading } = useQuery({
    queryKey: ['recruiter-analytics', days],
    queryFn: () => apiFetch<AnalyticsResponse>(`/recruiters/analytics?days=${days}`),
  });

  return (
    <PortalShell allowedRoles={['RECRUITER']}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Recruitment Analytics</h1>
            <p className="text-sm text-slate-600">
              Live hiring funnel metrics calculated from database records.
            </p>
          </div>
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </div>

        {isLoading || !data ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Shortlisting Rate', value: `${data.summary.shortlistingRate}%` },
                { label: 'Interview Rate', value: `${data.summary.interviewRate}%` },
                { label: 'Hiring Rate', value: `${data.summary.hiringRate}%` },
                { label: 'Avg Time to Hire', value: `${data.summary.avgTimeToHireDays} days` },
              ].map((m) => (
                <Card key={m.label}>
                  <p className="text-xs font-medium text-slate-500">{m.label}</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{m.value}</p>
                </Card>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <h2 className="mb-4 text-base font-semibold text-slate-900">
                  Applications per Job
                </h2>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.applicationsPerJob}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="jobTitle" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="applications" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card>
                <h2 className="mb-4 text-base font-semibold text-slate-900">
                  Pipeline Distribution
                </h2>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.pipelineDistribution}
                        dataKey="count"
                        nameKey="status"
                        outerRadius={95}
                        label
                      >
                        {data.pipelineDistribution.map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          </>
        )}
      </div>
    </PortalShell>
  );
}
