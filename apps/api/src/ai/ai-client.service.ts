import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface AiMatchPayload {
  candidate_skills: string[];
  candidate_experience_years?: number | null;
  candidate_education?: string[];
  candidate_summary?: string | null;
  job_title: string;
  job_description: string;
  job_required_skills: string[];
  job_preferred_skills: string[];
  job_min_experience_years?: number | null;
  job_education_requirement?: string | null;
}

@Injectable()
export class AiClientService {
  private readonly logger = new Logger(AiClientService.name);
  private readonly baseUrl: string;
  private readonly secret: string;

  constructor(private readonly configService: ConfigService) {
    this.baseUrl = this.configService.get<string>('AI_SERVICE_URL') ?? 'http://localhost:8000';
    this.secret =
      this.configService.get<string>('AI_SERVICE_SECRET') ??
      'dev_internal_ai_service_secret_change_me_in_production';
  }

  private async requestWithRetry<T>(path: string, init: RequestInit, retries = 1): Promise<T> {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const res = await fetch(`${this.baseUrl}${path}`, {
          ...init,
          headers: {
            'X-AI-Service-Secret': this.secret,
            ...(init.headers ?? {}),
          },
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (!res.ok) {
          throw new Error(`AI service returned ${res.status}`);
        }
        return (await res.json()) as T;
      } catch (err) {
        clearTimeout(timeout);
        lastErr = err;
        this.logger.warn(`AI request attempt ${attempt + 1} failed for ${path}`);
      }
    }
    throw lastErr;
  }

  async parseResumePdf(buffer: Buffer, fileName: string) {
    const formData = new FormData();
    formData.append('file', new Blob([new Uint8Array(buffer)], { type: 'application/pdf' }), fileName);

    return this.requestWithRetry<{
      name: string | null;
      email: string | null;
      phone: string | null;
      summary: string | null;
      skills: Array<{ name: string; category: string }>;
      technical_skills: string[];
      soft_skills: string[];
      work_experience: Array<Record<string, unknown>>;
      education: Array<Record<string, unknown>>;
      certifications: string[];
      projects: Array<Record<string, unknown>>;
      total_experience_years: number | null;
      needs_manual_review: boolean;
      provider: string;
      raw_text_preview: string;
      embedding: number[];
    }>('/internal/v1/resumes/parse-pdf', {
      method: 'POST',
      body: formData,
    });
  }

  async analyzeJob(payload: {
    title: string;
    description: string;
    responsibilities?: string | null;
    required_skills: string[];
    preferred_skills: string[];
    min_experience_years?: number | null;
    education_requirement?: string | null;
  }) {
    return this.requestWithRetry<{
      required_skills: Array<{ name: string; category: string }>;
      preferred_skills: Array<{ name: string; category: string }>;
      seniority_level: string;
      job_category: string;
      embedding: number[];
      provider: string;
    }>('/internal/v1/jobs/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  }

  async matchCandidateJob(payload: AiMatchPayload) {
    return this.requestWithRetry<{
      match_score: number;
      breakdown: Record<string, number>;
      matched_skills: string[];
      missing_required_skills: string[];
      preferred_skill_matches: string[];
      missing_preferred_skills: string[];
      experience_assessment: string;
      strengths: string[];
      improvement_areas: string[];
      learning_topics: Array<{ skill: string; topics: string[] }>;
      explanation: string;
      provider: string;
      model_version: string;
      scoring_config_version: string;
    }>('/internal/v1/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  }

  async parseResumeText(text: string) {
    return this.requestWithRetry<{
      name: string | null;
      email: string | null;
      phone: string | null;
      summary: string | null;
      skills: Array<{ name: string; category: string }>;
      technical_skills: string[];
      soft_skills: string[];
      work_experience: Array<Record<string, unknown>>;
      education: Array<Record<string, unknown>>;
      certifications: string[];
      projects: Array<Record<string, unknown>>;
      total_experience_years: number | null;
      needs_manual_review: boolean;
      provider: string;
      raw_text_preview: string;
      embedding: number[];
    }>('/internal/v1/resumes/parse-text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
  }

  async generateEmbedding(text: string): Promise<number[]> {
    const res = await this.requestWithRetry<{ embedding: number[] }>('/internal/v1/embeddings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    return res.embedding;
  }
}
