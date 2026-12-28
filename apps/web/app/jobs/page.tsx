'use client';

import { Navbar } from '@/components/layout/Navbar';
import { Badge, Button, Card, EmptyState, Input, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, Briefcase, Building2, MapPin, Search, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

interface JobItem {
  id: string;
  title: string;
  location: string;
  employmentType: string;
  workMode: string;
  salaryMin?: number | null;
  salaryMax?: number | null;
  experienceMinYears?: number | null;
  publishedAt?: string | null;
  semanticSimilarity?: number;
  company: { id: string; name: string; headquarters?: string | null };
  skills: Array<{ isRequired: boolean; skill: { id: string; name: string } }>;
}

export default function JobsPage() {
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [page, setPage] = useState(1);
  const [semanticMode, setSemanticMode] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const queryParams = new URLSearchParams({
    page: String(page),
    limit: '10',
    ...(q ? { q } : {}),
    ...(location ? { location } : {}),
    ...(workMode ? { workMode } : {}),
    ...(employmentType ? { employmentType } : {}),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['public-jobs', q, location, workMode, employmentType, page, semanticMode],
    queryFn: () => {
      if (semanticMode && q.trim()) {
        return apiFetch<{
          items: JobItem[];
          mode?: string;
          meta: { page: number; total: number; totalPages: number };
        }>(`/jobs/semantic?q=${encodeURIComponent(q.trim())}&limit=12`);
      }
      return apiFetch<{
        items: JobItem[];
        meta: { page: number; total: number; totalPages: number };
      }>(`/jobs?${queryParams.toString()}`);
    },
  });

  const handleSaveJob = async (jobId: string) => {
    try {
      await apiFetch(`/jobs/${jobId}/save`, { method: 'POST' });
      setSavedNotice('Job saved to your profile.');
      setTimeout(() => setSavedNotice(null), 3000);
    } catch {
      setSavedNotice('Job is already saved or requires candidate sign-in.');
      setTimeout(() => setSavedNotice(null), 3000);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Find Your Next Opportunity</h1>
          <p className="mt-1 text-slate-600">
            Search open roles with real-time filters and AI-powered skill alignment.
          </p>
        </div>

        {savedNotice && (
          <div className="mb-6 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-800">
            {savedNotice}
          </div>
        )}

        {/* Filters */}
        <Card className="mb-8">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Job title, keyword, or skill..."
                className="pl-9"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <Input
              placeholder="Location (e.g. Remote, Austin)"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setPage(1);
              }}
            />
            <select
              value={workMode}
              onChange={(e) => {
                setWorkMode(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All Work Modes</option>
              <option value="REMOTE">Remote</option>
              <option value="HYBRID">Hybrid</option>
              <option value="ONSITE">Onsite</option>
            </select>
            <select
              value={employmentType}
              onChange={(e) => {
                setEmploymentType(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All Employment Types</option>
              <option value="FULL_TIME">Full Time</option>
              <option value="PART_TIME">Part Time</option>
              <option value="CONTRACT">Contract</option>
              <option value="INTERNSHIP">Internship</option>
            </select>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={semanticMode}
                onChange={(e) => {
                  setSemanticMode(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              AI Semantic Search (`pgvector` embedding similarity)
            </label>
            {semanticMode && q.trim() && (
              <span className="text-xs text-indigo-600">
                Ranking jobs by vector similarity to &ldquo;{q.trim()}&rdquo;
              </span>
            )}
          </div>
        </Card>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-36 w-full" />
            ))}
          </div>
        ) : !data?.items?.length ? (
          <EmptyState
            icon={<Briefcase className="h-10 w-10" />}
            title="No matching jobs found"
            description="Try adjusting your search keywords or clearing filters."
          />
        ) : (
          <div className="space-y-4">
            {data.items.map((job) => (
              <Card key={job.id} className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/jobs/${job.id}`}
                      className="text-lg font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {job.title}
                    </Link>
                    <Badge variant="indigo">{job.workMode}</Badge>
                    <Badge variant="slate">{job.employmentType.replace('_', ' ')}</Badge>
                    {typeof job.semanticSimilarity === 'number' && (
                      <Badge variant="emerald">{job.semanticSimilarity}% Semantic Match</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600">
                    <span className="flex items-center gap-1">
                      <Building2 className="h-4 w-4 text-slate-400" />
                      {job.company.name}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      {job.location}
                    </span>
                    {job.salaryMin && job.salaryMax && (
                      <span className="font-medium text-emerald-700">
                        ${(job.salaryMin / 1000).toFixed(0)}k – ${(job.salaryMax / 1000).toFixed(0)}k
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {job.skills.slice(0, 6).map((s) => (
                      <Badge key={s.skill.id} variant={s.isRequired ? 'default' : 'slate'}>
                        {s.skill.name}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {user?.role === 'CANDIDATE' && (
                    <Button variant="outline" size="sm" onClick={() => void handleSaveJob(job.id)}>
                      <Bookmark className="h-4 w-4" />
                      Save
                    </Button>
                  )}
                  <Link href={`/jobs/${job.id}`}>
                    <Button size="sm">View &amp; Apply</Button>
                  </Link>
                </div>
              </Card>
            ))}

            {data.meta.totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-6">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <span className="text-sm text-slate-600">
                  Page {data.meta.page} of {data.meta.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
