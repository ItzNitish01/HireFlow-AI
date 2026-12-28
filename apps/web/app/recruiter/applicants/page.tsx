'use client';

import { ApplicationMessagesPanel } from '@/components/applications/ApplicationMessagesPanel';
import { PortalShell } from '@/components/layout/PortalShell';
import { Badge, Button, Card, EmptyState, Modal, Skeleton, Textarea } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, GripVertical, Sparkles } from 'lucide-react';
import { useState } from 'react';

interface ApplicantRow {
  id: string;
  status: string;
  appliedAt: string;
  job: { id: string; title: string };
  candidateProfile: {
    yearsOfExperience?: number | null;
    user: { fullName: string; email: string };
    skills: Array<{ skill: { name: string } }>;
  };
  matchResult?: {
    score: number;
    matchedSkills: string[];
    missingSkills: string[];
    explanation: string;
  } | null;
}

const PIPELINE_STATUSES = [
  'APPLIED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'INTERVIEW_SCHEDULED',
  'OFFERED',
  'HIRED',
  'REJECTED',
];

export default function RecruiterApplicantsPage() {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('kanban');
  const [selected, setSelected] = useState<ApplicantRow | null>(null);
  const [noteText, setNoteText] = useState('');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);

  const { data: applicants, isLoading } = useQuery({
    queryKey: ['recruiter-applicants'],
    queryFn: () => apiFetch<ApplicantRow[]>('/recruiters/applicants'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ appId, status }: { appId: string; status: string }) =>
      apiFetch(`/applications/${appId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onMutate: async ({ appId, status }) => {
      await queryClient.cancelQueries({ queryKey: ['recruiter-applicants'] });
      const previous = queryClient.getQueryData<ApplicantRow[]>(['recruiter-applicants']);
      queryClient.setQueryData<ApplicantRow[]>(['recruiter-applicants'], (old) =>
        old?.map((a) => (a.id === appId ? { ...a, status } : a)),
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(['recruiter-applicants'], ctx.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['recruiter-applicants'] });
    },
  });

  const updateStatus = async (appId: string, status: string) => {
    statusMutation.mutate({ appId, status });
    if (selected?.id === appId) {
      setSelected({ ...selected, status });
    }
  };

  const addNote = async () => {
    if (!selected || !noteText.trim()) return;
    await apiFetch(`/applications/${selected.id}/notes`, {
      method: 'POST',
      body: JSON.stringify({ content: noteText }),
    });
    setNoteText('');
  };

  const recomputeMatch = async (appId: string) => {
    await apiFetch(`/applications/${appId}/match`, { method: 'POST' });
    await queryClient.invalidateQueries({ queryKey: ['recruiter-applicants'] });
  };

  return (
    <PortalShell allowedRoles={['RECRUITER']}>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Applicant Tracking Pipeline</h1>
            <p className="text-sm text-slate-600">
              Review AI match explanations, shortlist candidates, and manage stages.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={viewMode === 'table' ? 'primary' : 'outline'}
              onClick={() => setViewMode('table')}
            >
              Table View
            </Button>
            <Button
              size="sm"
              variant={viewMode === 'kanban' ? 'primary' : 'outline'}
              onClick={() => setViewMode('kanban')}
            >
              Kanban View
            </Button>
          </div>
        </div>

        {isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : !applicants?.length ? (
          <EmptyState
            title="No applicants found"
            description="Applicants will appear here once candidates apply to your published jobs."
          />
        ) : viewMode === 'table' ? (
          <Card className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Candidate</th>
                  <th className="py-2.5 pr-4">Job</th>
                  <th className="py-2.5 pr-4">AI Match</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applicants.map((app) => (
                  <tr key={app.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900">
                        {app.candidateProfile.user.fullName}
                      </p>
                      <p className="text-xs text-slate-500">{app.candidateProfile.user.email}</p>
                    </td>
                    <td className="py-3 pr-4 text-slate-700">{app.job.title}</td>
                    <td className="py-3 pr-4">
                      {app.matchResult ? (
                        <Badge variant="indigo">{app.matchResult.score}%</Badge>
                      ) : (
                        <Button size="sm" variant="ghost" onClick={() => void recomputeMatch(app.id)}>
                          <Sparkles className="h-3.5 w-3.5" />
                          Analyze
                        </Button>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        value={app.status}
                        onChange={(e) => void updateStatus(app.id, e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                      >
                        {PIPELINE_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s.replace('_', ' ')}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3">
                      <Button size="sm" variant="outline" onClick={() => setSelected(app)}>
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        ) : (
          <div className="grid gap-4 overflow-x-auto md:grid-cols-4">
            {['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW_SCHEDULED'].map((stage) => {
              const items = applicants.filter((a) => a.status === stage);
              const isOver = dragOverStage === stage;
              return (
                <div
                  key={stage}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverStage(stage);
                  }}
                  onDragLeave={() => setDragOverStage(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverStage(null);
                    if (draggedId) {
                      void updateStatus(draggedId, stage);
                      setDraggedId(null);
                    }
                  }}
                  className={`min-h-[260px] rounded-xl border p-3 transition-colors ${
                    isOver
                      ? 'border-indigo-400 bg-indigo-50/70'
                      : 'border-slate-200 bg-slate-100/70'
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-700">
                      {stage.replace('_', ' ')}
                    </span>
                    <Badge variant="slate">{items.length}</Badge>
                  </div>
                  <div className="space-y-2.5">
                    {items.map((app) => (
                      <div
                        key={app.id}
                        draggable
                        onDragStart={() => setDraggedId(app.id)}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDragOverStage(null);
                        }}
                        className="cursor-grab active:cursor-grabbing"
                      >
                        <Card className="p-3.5 transition-shadow hover:shadow-md">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-slate-900">
                                {app.candidateProfile.user.fullName}
                              </p>
                              <p className="text-xs text-slate-500">{app.job.title}</p>
                            </div>
                            <GripVertical className="h-4 w-4 shrink-0 text-slate-300" />
                          </div>
                          <div className="mt-2 flex items-center justify-between">
                            {app.matchResult ? (
                              <Badge variant="indigo">{app.matchResult.score}% match</Badge>
                            ) : (
                              <span />
                            )}
                            <button
                              onClick={() => setSelected(app)}
                              className="text-xs font-medium text-indigo-600 hover:underline"
                            >
                              Review
                            </button>
                          </div>
                        </Card>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.candidateProfile.user.fullName ?? 'Applicant Details'}
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Applied for</p>
              <p className="font-semibold text-slate-900">{selected.job.title}</p>
            </div>
            {selected.matchResult && (
              <div className="rounded-xl bg-indigo-50/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-indigo-900">Explainable AI Match</span>
                  <Badge variant="indigo">{selected.matchResult.score}%</Badge>
                </div>
                <p className="mt-2 text-xs text-slate-700">{selected.matchResult.explanation}</p>
                {selected.matchResult.missingSkills.length > 0 && (
                  <p className="mt-2 text-xs text-amber-800">
                    Not found in resume: {selected.matchResult.missingSkills.join(', ')}
                  </p>
                )}
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Add Private Recruiter Note
              </label>
              <Textarea
                rows={3}
                placeholder="Internal evaluation note (never visible to candidate)..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
              />
              <div className="mt-2 flex justify-end">
                <Button size="sm" onClick={() => void addNote()}>
                  Save Note
                </Button>
              </div>
            </div>
            <ApplicationMessagesPanel applicationId={selected.id} />
          </div>
        )}
      </Modal>
    </PortalShell>
  );
}
