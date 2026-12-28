'use client';

import { ApplicationMessagesPanel } from '@/components/applications/ApplicationMessagesPanel';
import { PortalShell } from '@/components/layout/PortalShell';
import { Badge, Button, Card, EmptyState, Modal, Skeleton } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Calendar, CheckCircle2, Download, MessageSquare, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

interface CareerCoachData {
  jobTitle: string;
  companyName: string;
  matchScore: number | null;
  tailoredBullets: string[];
  interviewQuestions: string[];
}

interface ApplicationItem {
  id: string;
  status: string;
  appliedAt: string;
  recruiterFeedback?: string | null;
  job: { id: string; title: string; location: string; company: { name: string } };
  statusHistory: Array<{ id: string; toStatus: string; createdAt: string; reason?: string | null }>;
  interviews: Array<{
    id: string;
    interviewType: string;
    status: string;
    startTime: string;
    meetingUrl?: string | null;
  }>;
  matchResult?: {
    score: number;
    matchedSkills: string[];
    missingSkills: string[];
    explanation: string;
    learningTopicsJson?: Array<{ skill: string; topics: string[] }>;
  } | null;
}

export default function CandidateApplicationsPage() {
  const queryClient = useQueryClient();
  const [coachData, setCoachData] = useState<CareerCoachData | null>(null);
  const [coachLoading, setCoachLoading] = useState(false);
  const [messageAppId, setMessageAppId] = useState<string | null>(null);

  const { data: apps, isLoading } = useQuery({
    queryKey: ['my-applications'],
    queryFn: () => apiFetch<ApplicationItem[]>('/applications/me'),
  });

  const openCareerCoach = async (appId: string) => {
    setCoachLoading(true);
    try {
      const res = await apiFetch<CareerCoachData>(`/applications/${appId}/career-coach`);
      setCoachData(res);
    } finally {
      setCoachLoading(false);
    }
  };

  const withdraw = async (id: string) => {
    await apiFetch(`/applications/${id}/withdraw`, { method: 'PATCH' });
    await queryClient.invalidateQueries({ queryKey: ['my-applications'] });
  };

  return (
    <PortalShell allowedRoles={['CANDIDATE']}>
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">My Applications</h1>
            <p className="text-sm text-slate-600">
              Track status history, scheduled interviews, and AI skill insights.
            </p>
          </div>
          <Link href="/jobs">
            <Button variant="outline">Browse Jobs</Button>
          </Link>
        </div>

        {isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : !apps?.length ? (
          <EmptyState
            icon={<Briefcase className="h-10 w-10" />}
            title="No applications yet"
            description="Apply to roles that match your skills to track your progress here."
          />
        ) : (
          <div className="space-y-4">
            {apps.map((app) => (
              <Card key={app.id} className="space-y-4">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div>
                    <Link
                      href={`/jobs/${app.job.id}`}
                      className="text-lg font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {app.job.title}
                    </Link>
                    <p className="text-sm text-slate-500">
                      {app.job.company.name} • {app.job.location} • Applied{' '}
                      {new Date(app.appliedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        app.status === 'HIRED' || app.status === 'SHORTLISTED'
                          ? 'emerald'
                          : app.status === 'REJECTED' || app.status === 'WITHDRAWN'
                            ? 'rose'
                            : 'indigo'
                      }
                    >
                      {app.status.replace('_', ' ')}
                    </Badge>
                    {app.status !== 'WITHDRAWN' && app.status !== 'HIRED' && (
                      <Button variant="ghost" size="sm" onClick={() => void withdraw(app.id)}>
                        Withdraw
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      loading={coachLoading}
                      onClick={() => void openCareerCoach(app.id)}
                    >
                      <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                      AI Coach
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setMessageAppId(app.id)}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Message
                    </Button>
                  </div>
                </div>

                {/* Timeline */}
                <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-3">
                  {app.statusHistory.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center gap-1.5 rounded-full bg-slate-50 px-3 py-1 text-xs text-slate-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600" />
                      <span className="font-medium">{h.toStatus.replace('_', ' ')}</span>
                      <span className="text-slate-400">
                        {new Date(h.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Interviews */}
                {app.interviews.length > 0 && (
                  <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-3 text-sm">
                    {app.interviews.map((iv) => (
                      <div key={iv.id} className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-2 font-medium text-indigo-900">
                          <Calendar className="h-4 w-4 text-indigo-600" />
                          {iv.interviewType} Interview • {new Date(iv.startTime).toLocaleString()}
                        </span>
                        <div className="flex items-center gap-3">
                          {iv.meetingUrl && (
                            <a
                              href={iv.meetingUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-semibold text-indigo-600 underline"
                            >
                              Join Meeting
                            </a>
                          )}
                          <a
                            href={`${API_BASE}/interviews/${iv.id}/ics`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:underline"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Add to Calendar (.ics)
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* AI Match & Learning Topics */}
                {app.matchResult && (
                  <div className="rounded-lg bg-slate-50 p-3.5 text-xs text-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        AI Alignment: {app.matchResult.score}%
                      </span>
                    </div>
                    <p className="mt-1">{app.matchResult.explanation}</p>
                    {app.matchResult.learningTopicsJson &&
                      app.matchResult.learningTopicsJson.length > 0 && (
                        <div className="mt-2 border-t border-slate-200 pt-2">
                          <p className="font-semibold text-slate-800">Suggested Learning Topics:</p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4">
                            {app.matchResult.learningTopicsJson.map((lt) => (
                              <li key={lt.skill}>
                                <strong>{lt.skill}:</strong> {lt.topics.slice(0, 2).join('; ')}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(coachData)}
        onClose={() => setCoachData(null)}
        title={coachData ? `AI Career Coach — ${coachData.jobTitle}` : 'AI Career Coach'}
      >
        {coachData && (
          <div className="space-y-4 text-sm">
            <div>
              <h3 className="font-semibold text-slate-900">Tailored Resume Bullet Points</h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-slate-700">
                {coachData.tailoredBullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>
            <div className="border-t border-slate-100 pt-3">
              <h3 className="font-semibold text-slate-900">Practice Interview Questions</h3>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs text-slate-700">
                {coachData.interviewQuestions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(messageAppId)}
        onClose={() => setMessageAppId(null)}
        title="Messages with Recruiter"
      >
        {messageAppId && <ApplicationMessagesPanel applicationId={messageAppId} />}
      </Modal>
    </PortalShell>
  );
}
