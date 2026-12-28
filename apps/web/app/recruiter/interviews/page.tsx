'use client';

import { PortalShell } from '@/components/layout/PortalShell';
import { Badge, Button, Card, EmptyState, Input, Modal, Skeleton } from '@/components/ui/primitives';
import { apiFetch, ApiError } from '@/lib/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Download, Plus, Video } from 'lucide-react';
import React, { useState } from 'react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

interface InterviewItem {
  id: string;
  interviewType: string;
  status: string;
  startTime: string;
  endTime: string;
  timezone: string;
  meetingUrl?: string | null;
  application: {
    job: { title: string };
    candidateProfile: { user: { fullName: string; email: string } };
  };
}

interface ApplicantOption {
  id: string;
  job: { title: string };
  candidateProfile: { user: { fullName: string } };
}

export default function RecruiterInterviewsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    applicationId: '',
    interviewType: 'TECHNICAL',
    startTime: '',
    endTime: '',
    meetingUrl: '',
    notes: '',
  });

  const { data: interviews, isLoading } = useQuery({
    queryKey: ['recruiter-interviews'],
    queryFn: () => apiFetch<InterviewItem[]>('/interviews'),
  });

  const { data: applicants } = useQuery({
    queryKey: ['recruiter-applicants'],
    queryFn: () => apiFetch<ApplicantOption[]>('/recruiters/applicants'),
  });

  const schedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/interviews', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['recruiter-interviews'] });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to schedule interview');
    }
  };

  const cancelInterview = async (id: string) => {
    await apiFetch(`/interviews/${id}`, { method: 'DELETE' });
    await queryClient.invalidateQueries({ queryKey: ['recruiter-interviews'] });
  };

  return (
    <PortalShell allowedRoles={['RECRUITER']}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Interview Schedule</h1>
            <p className="text-sm text-slate-600">
              Schedule conflict-free interviews and manage upcoming sessions.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={viewMode === 'list' ? 'primary' : 'outline'}
              onClick={() => setViewMode('list')}
            >
              List View
            </Button>
            <Button
              size="sm"
              variant={viewMode === 'calendar' ? 'primary' : 'outline'}
              onClick={() => setViewMode('calendar')}
            >
              Calendar View
            </Button>
            <Button onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" />
              Schedule Interview
            </Button>
          </div>
        </div>

        {isLoading ? (
          <Skeleton className="h-56 w-full" />
        ) : !interviews?.length ? (
          <EmptyState
            icon={<Calendar className="h-10 w-10" />}
            title="No interviews scheduled"
            description="Schedule an interview with any applicant in your pipeline."
          />
        ) : viewMode === 'calendar' ? (
          <div className="grid gap-3 md:grid-cols-7">
            {Array.from({ length: 7 }, (_, offset) => {
              const day = new Date();
              day.setDate(day.getDate() + offset);
              const dayKey = day.toDateString();
              const dayEvents = interviews.filter(
                (iv) => new Date(iv.startTime).toDateString() === dayKey,
              );
              return (
                <Card key={dayKey} className="min-h-[180px] space-y-2 p-3">
                  <p className="border-b border-slate-100 pb-1.5 text-xs font-bold text-slate-700">
                    {day.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                  </p>
                  {dayEvents.length === 0 ? (
                    <p className="text-[11px] text-slate-400">No sessions</p>
                  ) : (
                    dayEvents.map((iv) => (
                      <div key={iv.id} className="rounded-lg bg-indigo-50 p-2 text-[11px]">
                        <p className="font-semibold text-indigo-900">
                          {new Date(iv.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                        <p className="truncate font-medium text-slate-800">
                          {iv.application.candidateProfile.user.fullName}
                        </p>
                        <p className="truncate text-slate-500">{iv.interviewType}</p>
                      </div>
                    ))
                  )}
                </Card>
              );
            })}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {interviews.map((iv) => (
              <Card key={iv.id} className="space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {iv.application.candidateProfile.user.fullName}
                    </p>
                    <p className="text-xs text-slate-500">{iv.application.job.title}</p>
                  </div>
                  <Badge variant={iv.status === 'CANCELLED' ? 'rose' : 'indigo'}>
                    {iv.interviewType} • {iv.status}
                  </Badge>
                </div>
                <p className="text-sm text-slate-700">
                  {new Date(iv.startTime).toLocaleString()} –{' '}
                  {new Date(iv.endTime).toLocaleTimeString()}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-3">
                    {iv.meetingUrl && (
                      <a
                        href={iv.meetingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        <Video className="h-3.5 w-3.5" />
                        Meeting Link
                      </a>
                    )}
                    <a
                      href={`${API_BASE}/interviews/${iv.id}/ics`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600"
                    >
                      <Download className="h-3.5 w-3.5" />
                      .ics
                    </a>
                  </div>
                  {iv.status !== 'CANCELLED' && (
                    <Button size="sm" variant="ghost" onClick={() => void cancelInterview(iv.id)}>
                      Cancel
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Schedule Interview">
        {error && (
          <div className="mb-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</div>
        )}
        <form onSubmit={schedule} className="space-y-3">
          <select
            required
            value={form.applicationId}
            onChange={(e) => setForm({ ...form, applicationId: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Select Applicant...</option>
            {applicants?.map((a) => (
              <option key={a.id} value={a.id}>
                {a.candidateProfile.user.fullName} — {a.job.title}
              </option>
            ))}
          </select>
          <select
            value={form.interviewType}
            onChange={(e) => setForm({ ...form, interviewType: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="PHONE">Phone</option>
            <option value="VIDEO">Video</option>
            <option value="TECHNICAL">Technical</option>
            <option value="HR">HR</option>
            <option value="ONSITE">Onsite</option>
          </select>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-slate-600">Start</label>
              <Input
                type="datetime-local"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">End</label>
              <Input
                type="datetime-local"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              />
            </div>
          </div>
          <Input
            placeholder="Meeting URL (e.g. https://meet.example.com/...)"
            value={form.meetingUrl}
            onChange={(e) => setForm({ ...form, meetingUrl: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Confirm Schedule</Button>
          </div>
        </form>
      </Modal>
    </PortalShell>
  );
}
