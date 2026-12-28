'use client';

import { PortalShell } from '@/components/layout/PortalShell';
import { Button, Card, Input, Skeleton, Textarea } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';

interface CompanyData {
  id: string;
  name: string;
  industry?: string | null;
  website?: string | null;
  companySize?: string | null;
  headquarters?: string | null;
  description?: string | null;
}

export default function RecruiterCompanyPage() {
  const queryClient = useQueryClient();
  const { data: company, isLoading } = useQuery({
    queryKey: ['recruiter-company'],
    queryFn: () => apiFetch<CompanyData>('/recruiters/company'),
  });

  const [form, setForm] = useState({
    name: '',
    industry: '',
    website: '',
    companySize: '',
    headquarters: '',
    description: '',
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (company) {
      setForm({
        name: company.name ?? '',
        industry: company.industry ?? '',
        website: company.website ?? '',
        companySize: company.companySize ?? '',
        headquarters: company.headquarters ?? '',
        description: company.description ?? '',
      });
    }
  }, [company]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    await apiFetch('/recruiters/company', {
      method: 'PATCH',
      body: JSON.stringify(form),
    });
    await queryClient.invalidateQueries({ queryKey: ['recruiter-company'] });
    setSaved(true);
  };

  return (
    <PortalShell allowedRoles={['RECRUITER']}>
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-2xl font-bold text-slate-900">Company Profile</h1>
        {saved && (
          <div className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            Company profile updated.
          </div>
        )}
        {isLoading ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <Card>
            <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Company Name</label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Industry</label>
                <Input
                  value={form.industry}
                  onChange={(e) => setForm({ ...form, industry: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Website</label>
                <Input
                  value={form.website}
                  onChange={(e) => setForm({ ...form, website: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Headquarters
                </label>
                <Input
                  value={form.headquarters}
                  onChange={(e) => setForm({ ...form, headquarters: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600">Description</label>
                <Textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit">Save Company</Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </PortalShell>
  );
}
