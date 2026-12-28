'use client';

import { PortalShell } from '@/components/layout/PortalShell';
import { Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Trash2 } from 'lucide-react';
import Link from 'next/link';

interface SavedJobItem {
  id: string;
  job: {
    id: string;
    title: string;
    location: string;
    workMode: string;
    company: { name: string };
  };
}

export default function SavedJobsPage() {
  const queryClient = useQueryClient();
  const { data: saved, isLoading } = useQuery({
    queryKey: ['saved-jobs'],
    queryFn: () => apiFetch<SavedJobItem[]>('/jobs/saved/me'),
  });

  const removeSaved = async (jobId: string) => {
    await apiFetch(`/jobs/${jobId}/save`, { method: 'DELETE' });
    await queryClient.invalidateQueries({ queryKey: ['saved-jobs'] });
  };

  return (
    <PortalShell allowedRoles={['CANDIDATE']}>
      <div className="mx-auto max-w-4xl space-y-6">
        <h1 className="text-2xl font-bold text-slate-900">Saved Jobs</h1>
        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : !saved?.length ? (
          <EmptyState
            icon={<Bookmark className="h-10 w-10" />}
            title="No saved jobs"
            description="Bookmark interesting jobs while browsing to review and apply later."
            action={
              <Link href="/jobs">
                <Button size="sm">Find Jobs</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {saved.map((item) => (
              <Card key={item.id} className="flex items-center justify-between">
                <div>
                  <Link
                    href={`/jobs/${item.job.id}`}
                    className="font-semibold text-slate-900 hover:text-indigo-600"
                  >
                    {item.job.title}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {item.job.company.name} • {item.job.location}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="indigo">{item.job.workMode}</Badge>
                  <Link href={`/jobs/${item.job.id}`}>
                    <Button size="sm">Apply</Button>
                  </Link>
                  <Button variant="ghost" size="sm" onClick={() => void removeSaved(item.job.id)}>
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PortalShell>
  );
}
