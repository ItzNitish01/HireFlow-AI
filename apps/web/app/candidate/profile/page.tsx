'use client';

import { PortalShell } from '@/components/layout/PortalShell';
import { Badge, Button, Card, Input, Skeleton, Textarea } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';

interface ProfileData {
  id: string;
  headline?: string | null;
  location?: string | null;
  phone?: string | null;
  summary?: string | null;
  yearsOfExperience?: number | null;
  currentJobTitle?: string | null;
  currentCompany?: string | null;
  linkedinUrl?: string | null;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  user: { fullName: string; email: string };
  skills: Array<{ id: string; skill: { id: string; name: string } }>;
  workExperiences: Array<{
    id: string;
    companyName: string;
    jobTitle: string;
    startDate: string;
    endDate?: string | null;
    isCurrent: boolean;
  }>;
  educations: Array<{
    id: string;
    institution: string;
    degree: string;
    fieldOfStudy?: string | null;
    endYear?: number | null;
  }>;
}

export default function CandidateProfilePage() {
  const queryClient = useQueryClient();
  const { data: profile, isLoading } = useQuery({
    queryKey: ['candidate-profile'],
    queryFn: () => apiFetch<ProfileData>('/candidates/me'),
  });

  const [form, setForm] = useState({
    fullName: '',
    headline: '',
    location: '',
    phone: '',
    summary: '',
    yearsOfExperience: '',
    currentJobTitle: '',
    currentCompany: '',
  });
  const [skillInput, setSkillInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [expForm, setExpForm] = useState({ companyName: '', jobTitle: '', startDate: '' });
  const [eduForm, setEduForm] = useState({ institution: '', degree: '', endYear: '' });

  useEffect(() => {
    if (profile) {
      setForm({
        fullName: profile.user.fullName ?? '',
        headline: profile.headline ?? '',
        location: profile.location ?? '',
        phone: profile.phone ?? '',
        summary: profile.summary ?? '',
        yearsOfExperience:
          profile.yearsOfExperience !== null && profile.yearsOfExperience !== undefined
            ? String(profile.yearsOfExperience)
            : '',
        currentJobTitle: profile.currentJobTitle ?? '',
        currentCompany: profile.currentCompany ?? '',
      });
    }
  }, [profile]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await apiFetch('/candidates/me', {
        method: 'PATCH',
        body: JSON.stringify({
          ...form,
          yearsOfExperience: form.yearsOfExperience ? Number(form.yearsOfExperience) : undefined,
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['candidate-profile'] });
      setMessage('Profile updated successfully.');
    } finally {
      setSaving(false);
    }
  };

  const addSkills = async (e: React.FormEvent) => {
    e.preventDefault();
    const list = skillInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!list.length) return;
    await apiFetch('/candidates/skills', {
      method: 'POST',
      body: JSON.stringify({ skills: list }),
    });
    setSkillInput('');
    await queryClient.invalidateQueries({ queryKey: ['candidate-profile'] });
  };

  const addExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/candidates/experiences', {
      method: 'POST',
      body: JSON.stringify(expForm),
    });
    setExpForm({ companyName: '', jobTitle: '', startDate: '' });
    await queryClient.invalidateQueries({ queryKey: ['candidate-profile'] });
  };

  const deleteExperience = async (id: string) => {
    await apiFetch(`/candidates/experiences/${id}`, { method: 'DELETE' });
    await queryClient.invalidateQueries({ queryKey: ['candidate-profile'] });
  };

  const addEducation = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/candidates/educations', {
      method: 'POST',
      body: JSON.stringify({
        institution: eduForm.institution,
        degree: eduForm.degree,
        endYear: eduForm.endYear ? Number(eduForm.endYear) : undefined,
      }),
    });
    setEduForm({ institution: '', degree: '', endYear: '' });
    await queryClient.invalidateQueries({ queryKey: ['candidate-profile'] });
  };

  const deleteEducation = async (id: string) => {
    await apiFetch(`/candidates/educations/${id}`, { method: 'DELETE' });
    await queryClient.invalidateQueries({ queryKey: ['candidate-profile'] });
  };

  return (
    <PortalShell allowedRoles={['CANDIDATE']}>
      <div className="mx-auto max-w-4xl space-y-6">
        <h1 className="text-2xl font-bold text-slate-900">Candidate Profile</h1>

        {message && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {message}
          </div>
        )}

        {isLoading || !profile ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <>
            <Card>
              <h2 className="text-lg font-semibold text-slate-900">Basic Information</h2>
              <form onSubmit={saveProfile} className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Full Name</label>
                  <Input
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Professional Headline
                  </label>
                  <Input
                    placeholder="Senior Full-Stack Engineer"
                    value={form.headline}
                    onChange={(e) => setForm({ ...form, headline: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Location</label>
                  <Input
                    placeholder="Austin, TX"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Years of Experience
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step="0.5"
                    value={form.yearsOfExperience}
                    onChange={(e) => setForm({ ...form, yearsOfExperience: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600">Summary</label>
                  <Textarea
                    rows={3}
                    value={form.summary}
                    onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <Button type="submit" loading={saving}>
                    Save Profile
                  </Button>
                </div>
              </form>
            </Card>

            <Card>
              <h2 className="text-lg font-semibold text-slate-900">Skills</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {profile.skills.map((s) => (
                  <Badge key={s.id} variant="indigo">
                    {s.skill.name}
                  </Badge>
                ))}
              </div>
              <form onSubmit={addSkills} className="mt-4 flex gap-2">
                <Input
                  placeholder="Add skills comma-separated (e.g. React, TypeScript, Docker)"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                />
                <Button type="submit" variant="outline">
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </form>
            </Card>

            <Card>
              <h2 className="text-lg font-semibold text-slate-900">Work Experience</h2>
              <div className="mt-3 space-y-2">
                {profile.workExperiences.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
                  >
                    <div>
                      <p className="font-medium text-slate-900">{exp.jobTitle}</p>
                      <p className="text-xs text-slate-500">
                        {exp.companyName} • Started {new Date(exp.startDate).toLocaleDateString()}
                      </p>
                    </div>
                    <button
                      onClick={() => void deleteExperience(exp.id)}
                      className="rounded p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <form onSubmit={addExperience} className="mt-4 grid gap-2 sm:grid-cols-4">
                <Input
                  required
                  placeholder="Job Title"
                  value={expForm.jobTitle}
                  onChange={(e) => setExpForm({ ...expForm, jobTitle: e.target.value })}
                />
                <Input
                  required
                  placeholder="Company"
                  value={expForm.companyName}
                  onChange={(e) => setExpForm({ ...expForm, companyName: e.target.value })}
                />
                <Input
                  required
                  type="date"
                  value={expForm.startDate}
                  onChange={(e) => setExpForm({ ...expForm, startDate: e.target.value })}
                />
                <Button type="submit" variant="outline">
                  Add Experience
                </Button>
              </form>
            </Card>

            <Card>
              <h2 className="text-lg font-semibold text-slate-900">Education</h2>
              <div className="mt-3 space-y-2">
                {profile.educations.map((edu) => (
                  <div
                    key={edu.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
                  >
                    <div>
                      <p className="font-medium text-slate-900">{edu.degree}</p>
                      <p className="text-xs text-slate-500">
                        {edu.institution} {edu.endYear ? `• ${edu.endYear}` : ''}
                      </p>
                    </div>
                    <button
                      onClick={() => void deleteEducation(edu.id)}
                      className="rounded p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <form onSubmit={addEducation} className="mt-4 grid gap-2 sm:grid-cols-4">
                <Input
                  required
                  placeholder="Institution"
                  value={eduForm.institution}
                  onChange={(e) => setEduForm({ ...eduForm, institution: e.target.value })}
                />
                <Input
                  required
                  placeholder="Degree (e.g. B.S. CS)"
                  value={eduForm.degree}
                  onChange={(e) => setEduForm({ ...eduForm, degree: e.target.value })}
                />
                <Input
                  type="number"
                  placeholder="Graduation Year"
                  value={eduForm.endYear}
                  onChange={(e) => setEduForm({ ...eduForm, endYear: e.target.value })}
                />
                <Button type="submit" variant="outline">
                  Add Education
                </Button>
              </form>
            </Card>
          </>
        )}
      </div>
    </PortalShell>
  );
}
