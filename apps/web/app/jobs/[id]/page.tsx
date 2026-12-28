'use client';

import { Navbar } from '@/components/layout/Navbar';
import { Badge, Button, Card, Modal, Skeleton, Textarea } from '@/components/ui/primitives';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useQuery } from '@tanstack/react-query';
import { Building2, Calendar, CheckCircle2, MapPin, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

interface SandboxMatchResponse {
  parsedSkills: string[];
  experienceYears: number | null;
  provider: string;
  match: {
    match_score: number;
    breakdown: {
      required_skills_score: number;
      preferred_skills_score: number;
      experience_score: number;
      semantic_score: number;
      education_score: number;
    };
    matched_skills: string[];
    missing_required_skills: string[];
    strengths: string[];
    improvement_areas: string[];
    learning_topics: Array<{ skill: string; topics: string[] }>;
    explanation: string;
  };
}

interface JobDetail {
  id: string;
  title: string;
  department?: string | null;
  location: string;
  workMode: string;
  employmentType: string;
  salaryMin?: number | null;
  salaryMax?: number | null;
  experienceMinYears?: number | null;
  educationRequirement?: string | null;
  description: string;
  responsibilities?: string | null;
  applicationDeadline?: string | null;
  company: {
    id: string;
    name: string;
    description?: string | null;
    industry?: string | null;
    website?: string | null;
  };
  skills: Array<{ isRequired: boolean; skill: { id: string; name: string } }>;
}

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [applyOpen, setApplyOpen] = useState(false);
  const [coverLetter, setCoverLetter] = useState('');
  const [selectedResumeVersionId, setSelectedResumeVersionId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [sandboxText, setSandboxText] = useState('');
  const [sandboxLoading, setSandboxLoading] = useState(false);
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const [sandboxResult, setSandboxResult] = useState<SandboxMatchResponse | null>(null);

  const runSandbox = async () => {
    setSandboxLoading(true);
    setSandboxError(null);
    try {
      const res = await apiFetch<SandboxMatchResponse>(`/jobs/${id}/sandbox-match`, {
        method: 'POST',
        body: JSON.stringify({ resumeText: sandboxText }),
      });
      setSandboxResult(res);
    } catch (err) {
      setSandboxError(err instanceof ApiError ? err.message : 'Unable to run AI sandbox');
    } finally {
      setSandboxLoading(false);
    }
  };

  const loadSampleResume = () => {
    setSandboxText(
      'Senior Full-Stack Engineer with 5 years of experience in TypeScript, React, Next.js, Node.js, NestJS, PostgreSQL, Docker, and AWS. Built high-throughput SaaS platforms, REST APIs, and automated CI/CD pipelines. B.S. in Computer Science.',
    );
  };

  const { data: job, isLoading } = useQuery({
    queryKey: ['job', id],
    queryFn: () => apiFetch<JobDetail>(`/jobs/${id}`),
  });

  const { data: resumes } = useQuery({
    queryKey: ['my-resumes'],
    queryFn: () =>
      apiFetch<Array<{ id: string; title: string; isDefault: boolean; versions: Array<{ id: string; fileName: string }> }>>(
        '/resumes',
      ),
    enabled: user?.role === 'CANDIDATE',
  });

  const handleApply = async () => {
    setSubmitting(true);
    setFeedback(null);
    try {
      await apiFetch('/applications', {
        method: 'POST',
        body: JSON.stringify({
          jobId: id,
          resumeVersionId: selectedResumeVersionId || undefined,
          coverLetter: coverLetter || undefined,
        }),
      });
      setFeedback({ type: 'ok', msg: 'Application submitted! Redirecting to your applications...' });
      setTimeout(() => router.push('/candidate/applications'), 1200);
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof ApiError ? err.message : 'Unable to submit application',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        {isLoading || !job ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <div className="space-y-6">
            <Card>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-bold text-slate-900">{job.title}</h1>
                    <Badge variant="indigo">{job.workMode}</Badge>
                    <Badge variant="slate">{job.employmentType.replace('_', ' ')}</Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-slate-600">
                    <span className="flex items-center gap-1">
                      <Building2 className="h-4 w-4 text-slate-400" />
                      {job.company.name}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      {job.location}
                    </span>
                    {job.applicationDeadline && (
                      <span className="flex items-center gap-1">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        Deadline: {new Date(job.applicationDeadline).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  {user?.role === 'CANDIDATE' ? (
                    <Button onClick={() => setApplyOpen(true)}>Apply Now</Button>
                  ) : !user ? (
                    <Link href="/login">
                      <Button>Sign in to Apply</Button>
                    </Link>
                  ) : null}
                </div>
              </div>
            </Card>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <Card>
                  <h2 className="text-lg font-semibold text-slate-900">Job Overview</h2>
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {job.description}
                  </p>
                  {job.responsibilities && (
                    <>
                      <h3 className="mt-6 text-base font-semibold text-slate-900">
                        Responsibilities
                      </h3>
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                        {job.responsibilities}
                      </p>
                    </>
                  )}
                </Card>

                <Card>
                  <h2 className="text-lg font-semibold text-slate-900">Required &amp; Preferred Skills</h2>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {job.skills.map((s) => (
                      <Badge key={s.skill.id} variant={s.isRequired ? 'indigo' : 'slate'}>
                        {s.skill.name} {s.isRequired ? '(Required)' : '(Preferred)'}
                      </Badge>
                    ))}
                  </div>
                </Card>

                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                        <Sparkles className="h-5 w-5 text-indigo-600" />
                        Interactive AI Match Sandbox
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Paste any resume text below (no sign-in required) to test the 5-factor explainable AI scorer.
                      </p>
                    </div>
                    <Button size="sm" variant="outline" onClick={loadSampleResume}>
                      Load Sample Resume
                    </Button>
                  </div>

                  <div className="mt-4 space-y-3">
                    <Textarea
                      rows={4}
                      placeholder="Paste resume summary, skills, and experience..."
                      value={sandboxText}
                      onChange={(e) => setSandboxText(e.target.value)}
                    />
                    {sandboxError && (
                      <p className="text-xs text-rose-600">{sandboxError}</p>
                    )}
                    <Button
                      size="sm"
                      onClick={() => void runSandbox()}
                      loading={sandboxLoading}
                      disabled={sandboxText.trim().length < 20}
                    >
                      <Sparkles className="h-4 w-4" />
                      Analyze Fit Score
                    </Button>
                  </div>

                  {sandboxResult && (
                    <div className="mt-6 space-y-4 border-t border-slate-100 pt-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Overall AI Match Score
                          </p>
                          <p className="text-3xl font-bold text-indigo-600">
                            {sandboxResult.match.match_score}%
                          </p>
                        </div>
                        <Badge variant="slate">Provider: {sandboxResult.provider}</Badge>
                      </div>

                      <p className="text-sm text-slate-700">{sandboxResult.match.explanation}</p>

                      <div className="h-48 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={[
                              { factor: 'Required (40%)', score: sandboxResult.match.breakdown.required_skills_score },
                              { factor: 'Preferred (15%)', score: sandboxResult.match.breakdown.preferred_skills_score },
                              { factor: 'Experience (20%)', score: sandboxResult.match.breakdown.experience_score },
                              { factor: 'Semantic (20%)', score: sandboxResult.match.breakdown.semantic_score },
                              { factor: 'Education (5%)', score: sandboxResult.match.breakdown.education_score },
                            ]}
                          >
                            <XAxis dataKey="factor" tick={{ fontSize: 11 }} />
                            <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Bar dataKey="score" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-lg bg-emerald-50 p-3 text-xs">
                          <p className="font-semibold text-emerald-900">Matched Skills</p>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {sandboxResult.match.matched_skills.length ? (
                              sandboxResult.match.matched_skills.map((s) => (
                                <Badge key={s} variant="emerald">{s}</Badge>
                              ))
                            ) : (
                              <span className="text-emerald-700">None directly matched</span>
                            )}
                          </div>
                        </div>
                        <div className="rounded-lg bg-amber-50 p-3 text-xs">
                          <p className="font-semibold text-amber-900">Skills to Develop</p>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {sandboxResult.match.missing_required_skills.length ? (
                              sandboxResult.match.missing_required_skills.map((s) => (
                                <Badge key={s} variant="amber">{s}</Badge>
                              ))
                            ) : (
                              <span className="text-amber-700">All required skills covered</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </Card>
              </div>

              <div className="space-y-6">
                <Card>
                  <h3 className="text-base font-semibold text-slate-900">Role Summary</h3>
                  <dl className="mt-3 space-y-2.5 text-sm">
                    {job.salaryMin && job.salaryMax && (
                      <div>
                        <dt className="text-slate-500">Compensation</dt>
                        <dd className="font-semibold text-emerald-700">
                          ${job.salaryMin.toLocaleString()} – ${job.salaryMax.toLocaleString()}
                        </dd>
                      </div>
                    )}
                    {job.experienceMinYears !== null && job.experienceMinYears !== undefined && (
                      <div>
                        <dt className="text-slate-500">Experience</dt>
                        <dd className="font-medium text-slate-900">
                          {job.experienceMinYears}+ years
                        </dd>
                      </div>
                    )}
                    {job.educationRequirement && (
                      <div>
                        <dt className="text-slate-500">Education</dt>
                        <dd className="font-medium text-slate-900">{job.educationRequirement}</dd>
                      </div>
                    )}
                  </dl>
                </Card>

                <Card>
                  <h3 className="text-base font-semibold text-slate-900">About {job.company.name}</h3>
                  <p className="mt-2 text-sm text-slate-600">
                    {job.company.description || 'Verified employer on HireFlow AI.'}
                  </p>
                </Card>
              </div>
            </div>
          </div>
        )}
      </div>

      <Modal open={applyOpen} onClose={() => setApplyOpen(false)} title={`Apply for ${job?.title ?? ''}`}>
        {feedback && (
          <div
            className={`mb-4 flex items-center gap-2 rounded-lg p-3 text-sm ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800'
                : 'bg-rose-50 text-rose-700'
            }`}
          >
            {feedback.type === 'ok' && <CheckCircle2 className="h-4 w-4" />}
            {feedback.msg}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Select Resume</label>
            <select
              value={selectedResumeVersionId}
              onChange={(e) => setSelectedResumeVersionId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Use default resume</option>
              {resumes?.map((r) =>
                r.versions[0] ? (
                  <option key={r.id} value={r.versions[0].id}>
                    {r.title} ({r.versions[0].fileName})
                  </option>
                ) : null,
              )}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Cover Note (Optional)
            </label>
            <Textarea
              rows={4}
              placeholder="Highlight why you are a great fit for this role..."
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setApplyOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleApply()} loading={submitting}>
              Submit Application
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
