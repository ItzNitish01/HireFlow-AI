'use client';

import { PortalShell } from '@/components/layout/PortalShell';
import { Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui/primitives';
import { apiFetch, ApiError } from '@/lib/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, RefreshCw, Star, Trash2, Upload } from 'lucide-react';
import React, { useState } from 'react';

interface ResumeItem {
  id: string;
  title: string;
  isDefault: boolean;
  versions: Array<{
    id: string;
    versionNumber: number;
    fileName: string;
    fileSize: number;
    processingStatus: 'UPLOADED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
    processingError?: string | null;
    extraction?: {
      extractedName?: string | null;
      extractedEmail?: string | null;
      totalExperienceYears?: number | null;
      provider: string;
      skillsJson?: Array<{ name: string; category: string }>;
    } | null;
  }>;
}

export default function CandidateResumesPage() {
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: resumes, isLoading } = useQuery({
    queryKey: ['my-resumes'],
    queryFn: () => apiFetch<ResumeItem[]>('/resumes'),
    refetchInterval: 5000,
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      await apiFetch('/resumes/upload', {
        method: 'POST',
        body: formData,
      });
      await queryClient.invalidateQueries({ queryKey: ['my-resumes'] });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDownload = async (id: string) => {
    const res = await apiFetch<{ downloadUrl: string }>(`/resumes/${id}/download`);
    const base = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1').replace(
      '/api/v1',
      '',
    );
    window.open(`${base}${res.downloadUrl}`, '_blank');
  };

  const setDefault = async (id: string) => {
    await apiFetch(`/resumes/${id}/default`, { method: 'PATCH' });
    await queryClient.invalidateQueries({ queryKey: ['my-resumes'] });
  };

  const reprocess = async (id: string) => {
    await apiFetch(`/resumes/${id}/reprocess`, { method: 'POST' });
    await queryClient.invalidateQueries({ queryKey: ['my-resumes'] });
  };

  const removeResume = async (id: string) => {
    await apiFetch(`/resumes/${id}`, { method: 'DELETE' });
    await queryClient.invalidateQueries({ queryKey: ['my-resumes'] });
  };

  return (
    <PortalShell allowedRoles={['CANDIDATE']}>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Resume Management</h1>
            <p className="text-sm text-slate-600">
              Upload PDF resumes to trigger automatic AI parsing and skill extraction.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700">
            <Upload className="h-4 w-4" />
            {uploading ? 'Uploading...' : 'Upload PDF Resume'}
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              disabled={uploading}
              onChange={handleUpload}
            />
          </label>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        {isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : !resumes?.length ? (
          <EmptyState
            icon={<FileText className="h-10 w-10" />}
            title="No resumes uploaded"
            description="Upload a PDF resume (max 10MB) to extract skills and power AI job matching."
          />
        ) : (
          <div className="space-y-4">
            {resumes.map((resume) => {
              const latest = resume.versions[0];
              const statusVariant =
                latest?.processingStatus === 'COMPLETED'
                  ? 'emerald'
                  : latest?.processingStatus === 'FAILED'
                    ? 'rose'
                    : 'amber';
              return (
                <Card key={resume.id}>
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-semibold text-slate-900">{resume.title}</h3>
                        {resume.isDefault && <Badge variant="indigo">Default</Badge>}
                        {latest && <Badge variant={statusVariant}>{latest.processingStatus}</Badge>}
                      </div>
                      {latest && (
                        <p className="mt-1 text-xs text-slate-500">
                          v{latest.versionNumber} • {latest.fileName} •{' '}
                          {(latest.fileSize / 1024).toFixed(1)} KB
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => void handleDownload(resume.id)}>
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </Button>
                      {!resume.isDefault && (
                        <Button variant="outline" size="sm" onClick={() => void setDefault(resume.id)}>
                          <Star className="h-3.5 w-3.5" />
                          Set Default
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={() => void reprocess(resume.id)}>
                        <RefreshCw className="h-3.5 w-3.5" />
                        Re-analyze
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => void removeResume(resume.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  </div>

                  {latest?.extraction && (
                    <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="font-semibold text-slate-900">AI Extracted Summary</span>
                        <span className="text-xs text-slate-500">
                          Provider: {latest.extraction.provider}
                        </span>
                      </div>
                      <div className="grid gap-2 text-xs text-slate-700 sm:grid-cols-3">
                        <div>
                          <span className="text-slate-500">Name: </span>
                          {latest.extraction.extractedName || 'Not detected'}
                        </div>
                        <div>
                          <span className="text-slate-500">Email: </span>
                          {latest.extraction.extractedEmail || 'Not detected'}
                        </div>
                        <div>
                          <span className="text-slate-500">Experience: </span>
                          {latest.extraction.totalExperienceYears ?? 'Not detected'} yrs
                        </div>
                      </div>
                      {latest.extraction.skillsJson && latest.extraction.skillsJson.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {latest.extraction.skillsJson.map((s) => (
                            <Badge key={s.name} variant="default">
                              {s.name}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </PortalShell>
  );
}
