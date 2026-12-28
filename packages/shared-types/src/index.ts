export enum UserRole {
  CANDIDATE = 'CANDIDATE',
  RECRUITER = 'RECRUITER',
  ADMIN = 'ADMIN',
}

export enum EmploymentType {
  FULL_TIME = 'FULL_TIME',
  PART_TIME = 'PART_TIME',
  CONTRACT = 'CONTRACT',
  INTERNSHIP = 'INTERNSHIP',
  FREELANCE = 'FREELANCE',
}

export enum WorkMode {
  REMOTE = 'REMOTE',
  HYBRID = 'HYBRID',
  ONSITE = 'ONSITE',
}

export enum JobStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  PAUSED = 'PAUSED',
  CLOSED = 'CLOSED',
}

export enum ApplicationStatus {
  APPLIED = 'APPLIED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  SHORTLISTED = 'SHORTLISTED',
  INTERVIEW_SCHEDULED = 'INTERVIEW_SCHEDULED',
  OFFERED = 'OFFERED',
  HIRED = 'HIRED',
  REJECTED = 'REJECTED',
  WITHDRAWN = 'WITHDRAWN',
}

export enum ResumeProcessingStatus {
  UPLOADED = 'UPLOADED',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum InterviewType {
  PHONE = 'PHONE',
  VIDEO = 'VIDEO',
  ONSITE = 'ONSITE',
  TECHNICAL = 'TECHNICAL',
  HR = 'HR',
}

export enum InterviewStatus {
  SCHEDULED = 'SCHEDULED',
  RESCHEDULED = 'RESCHEDULED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum SkillCategory {
  PROGRAMMING_LANGUAGES = 'PROGRAMMING_LANGUAGES',
  FRAMEWORKS = 'FRAMEWORKS',
  DATABASES = 'DATABASES',
  CLOUD = 'CLOUD',
  DEVOPS = 'DEVOPS',
  TOOLS = 'TOOLS',
  SOFT_SKILLS = 'SOFT_SKILLS',
  DOMAIN_SKILLS = 'DOMAIN_SKILLS',
}

export enum CompanyRole {
  OWNER = 'OWNER',
  ADMIN = 'ADMIN',
  RECRUITER = 'RECRUITER',
  HIRING_MANAGER = 'HIRING_MANAGER',
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  meta?: PaginationMeta;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AuthUserDto {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  emailVerified: boolean;
  isActive: boolean;
  avatarUrl?: string | null;
  companyId?: string | null;
}

export interface MatchBreakdown {
  requiredSkillsScore: number;
  preferredSkillsScore: number;
  experienceScore: number;
  semanticScore: number;
  educationScore: number;
}

export interface MatchResultDto {
  matchScore: number;
  breakdown: MatchBreakdown;
  matchedSkills: string[];
  missingRequiredSkills: string[];
  preferredSkillMatches: string[];
  missingPreferredSkills: string[];
  experienceAssessment: string;
  strengths: string[];
  improvementAreas: string[];
  learningTopics: Array<{
    skill: string;
    topics: string[];
  }>;
  explanation: string;
  provider: string;
  modelVersion: string;
  scoringConfigVersion: string;
}
