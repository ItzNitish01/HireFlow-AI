'use client';

import { PortalShell } from '@/components/layout/PortalShell';
import { Badge, Button, Card, EmptyState, Input, Modal, Skeleton, Textarea } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Pause, Play, Plus, Trash2, XCircle } from 'lucide-react';
import React, { useState } from 'react';

interface RecruiterJob {
  id: string;
  title: string;
  location: string;
  workMode: string;
  employmentType: string;
  status: string;
  _count: { applications: number };
}

export default function RecruiterJobsPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    department: '',
    location: 'Remote',
    workMode: 'REMOTE',
    employmentType: 'FULL_TIME',
    salaryMin: '',
    salaryMax: '',
    experienceMinYears: '',
    requiredSkills: '',
    preferredSkills: '',
    description: '',
    responsibilities: '',
  });

  const { data: jobs, isLoading } = useQuery({
    queryKey: ['recruiter-jobs'],
    queryFn: () => apiFetch<RecruiterJob[]>('/recruiters/jobs'),
  });

  const createJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          title: form.title,
          department: form.department || undefined,
          location: form.location,
          workMode: form.workMode,
          employmentType: form.employmentType,
          salaryMin: form.salaryMin ? Number(form.salaryMin) : undefined,
          salaryMax: form.salaryMax ? Number(form.salaryMax) : undefined,
          experienceMinYears: form.experienceMinYears ? Number(form.experienceMinYears) : undefined,
          requiredSkills: form.requiredSkills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          preferredSkills: form.preferredSkills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          description: form.description,
          responsibilities: form.responsibilities || undefined,
        }),
      });
      setCreateOpen(false);
      setForm({
        title: '',
        department: '',
        location: 'Remote',
        workMode: 'REMOTE',
        employmentType: 'FULL_TIME',
        salaryMin: '',
        salaryMax: '',
        experienceMinYears: '',
        requiredSkills: '',
        preferredSkills: '',
        description: '',
        responsibilities: '',
      });
      await queryClient.invalidateQueries({ queryKey: ['recruiter-jobs'] });
    } finally {
      setSaving(false);
    }
  };

  const action = async (id: string, endpoint: string, method = 'POST') => {
    await apiFetch(`/jobs/${id}${endpoint}`, { method });
    await queryClient.invalidateQueries({ queryKey: ['recruiter-jobs'] });
  };

  return (
    <PortalShell allowedRoles={['RECRUITER']}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Job Postings</h1>
            <p className="text-sm text-slate-600">Create, publish, pause, and manage open roles.</p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New Job Posting
          </Button>
        </div>

        {isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : !jobs?.length ? (
          <EmptyState
            title="No job postings yet"
            description="Create your first job posting to start attracting candidates."
            action={<Button onClick={() => setCreateOpen(true)}>Create Job</Button>}
          />
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => (
              <Card key={job.id} className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-semibold text-slate-900">{job.title}</h3>
                    <Badge
                      variant={
                        job.status === 'PUBLISHED'
                          ? 'emerald'
                          : job.status === 'DRAFT'
                            ? 'amber'
                            : 'slate'
                      }
                    >
                      {job.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {job.location} • {job.workMode} • {job._count.applications} applicants
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {job.status !== 'PUBLISHED' && job.status !== 'CLOSED' && (
                    <Button size="sm" onClick={() => void action(job.id, '/publish')}>
                      <Play className="h-3.5 w-3.5" />
                      Publish
                    </Button>
                  )}
                  {job.status === 'PUBLISHED' && (
                    <Button size="sm" variant="outline" onClick={() => void action(job.id, '/pause')}>
                      <Pause className="h-3.5 w-3.5" />
                      Pause
                    </Button>
                  )}
                  {job.status !== 'CLOSED' && (
                    <Button size="sm" variant="outline" onClick={() => void action(job.id, '/close')}>
                      <XCircle className="h-3.5 w-3.5" />
                      Close
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => void action(job.id, '/duplicate')}>
                    <Copy className="h-3.5 w-3.5" />
                    Duplicate
                  </Button>
                  {job.status === 'DRAFT' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void action(job.id, '', 'DELETE')}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Job Posting">
        <form onSubmit={createJob} className="space-y-3">
          <Input
            required
            placeholder="Job Title (e.g. Senior Full-Stack Engineer)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              required
              placeholder="Location"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
            <select
              value={form.workMode}
              onChange={(e) => setForm({ ...form, workMode: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="REMOTE">Remote</option>
              <option value="HYBRID">Hybrid</option>
              <option value="ONSITE">Onsite</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Input
              type="number"
              placeholder="Min Salary"
              value={form.salaryMin}
              onChange={(e) => setForm({ ...form, salaryMin: e.target.value })}
            />
            <Input
              type="number"
              placeholder="Max Salary"
              value={form.salaryMax}
              onChange={(e) => setForm({ ...form, salaryMax: e.target.value })}
            />
            <Input
              type="number"
              placeholder="Min Years Exp"
              value={form.experienceMinYears}
              onChange={(e) => setForm({ ...form, experienceMinYears: e.target.value })}
            />
          </div>
          <Input
            placeholder="Required Skills (comma-separated: React, TypeScript, PostgreSQL)"
            value={form.requiredSkills}
            onChange={(e) => setForm({ ...form, requiredSkills: e.target.value })}
          />
          <Input
            placeholder="Preferred Skills (comma-separated: Docker, AWS)"
            value={form.preferredSkills}
            onChange={(e) => setForm({ ...form, preferredSkills: e.target.value })}
          />
          <Textarea
            required
            rows={4}
            placeholder="Job description..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Draft
            </Button>
          </div>
        </form>
      </Modal>
    </PortalShell>
  );
}
