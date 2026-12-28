from pydantic import BaseModel, Field


class NormalizedSkill(BaseModel):
    name: str
    category: str


class WorkExperienceItem(BaseModel):
    company: str | None = None
    title: str | None = None
    start_date: str | None = None
    end_date: str | None = None
    is_current: bool = False
    description: str | None = None


class EducationItem(BaseModel):
    institution: str | None = None
    degree: str | None = None
    field_of_study: str | None = None
    start_year: int | None = None
    end_year: int | None = None


class ProjectItem(BaseModel):
    name: str
    description: str | None = None
    technologies: list[str] = Field(default_factory=list)


class ResumeExtractionResult(BaseModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    summary: str | None = None
    skills: list[NormalizedSkill] = Field(default_factory=list)
    technical_skills: list[str] = Field(default_factory=list)
    soft_skills: list[str] = Field(default_factory=list)
    work_experience: list[WorkExperienceItem] = Field(default_factory=list)
    education: list[EducationItem] = Field(default_factory=list)
    certifications: list[str] = Field(default_factory=list)
    projects: list[ProjectItem] = Field(default_factory=list)
    total_experience_years: float | None = None
    needs_manual_review: bool = False
    provider: str = "local-fallback"
    raw_text_preview: str = ""
    embedding: list[float] = Field(default_factory=list)


class ParseResumeTextRequest(BaseModel):
    text: str = Field(..., min_length=10, max_length=200000)


class AnalyzeJobRequest(BaseModel):
    title: str
    description: str
    responsibilities: str | None = None
    required_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)
    min_experience_years: float | None = None
    education_requirement: str | None = None


class JobAnalysisResult(BaseModel):
    required_skills: list[NormalizedSkill] = Field(default_factory=list)
    preferred_skills: list[NormalizedSkill] = Field(default_factory=list)
    seniority_level: str
    job_category: str
    embedding: list[float] = Field(default_factory=list)
    provider: str = "local-fallback"


class EmbeddingRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=50000)


class EmbeddingResult(BaseModel):
    embedding: list[float]
    dimension: int
    provider: str


class MatchRequest(BaseModel):
    candidate_skills: list[str] = Field(default_factory=list)
    candidate_experience_years: float | None = None
    candidate_education: list[str] = Field(default_factory=list)
    candidate_summary: str | None = None
    candidate_embedding: list[float] | None = None
    job_title: str
    job_description: str
    job_required_skills: list[str] = Field(default_factory=list)
    job_preferred_skills: list[str] = Field(default_factory=list)
    job_min_experience_years: float | None = None
    job_education_requirement: str | None = None
    job_embedding: list[float] | None = None
    weights: dict[str, float] | None = None


class LearningTopicRecommendation(BaseModel):
    skill: str
    topics: list[str]


class MatchBreakdown(BaseModel):
    required_skills_score: float
    preferred_skills_score: float
    experience_score: float
    semantic_score: float
    education_score: float


class MatchResponse(BaseModel):
    match_score: int
    breakdown: MatchBreakdown
    matched_skills: list[str]
    missing_required_skills: list[str]
    preferred_skill_matches: list[str]
    missing_preferred_skills: list[str]
    experience_assessment: str
    strengths: list[str]
    improvement_areas: list[str]
    learning_topics: list[LearningTopicRecommendation]
    explanation: str
    provider: str
    model_version: str
    scoring_config_version: str
