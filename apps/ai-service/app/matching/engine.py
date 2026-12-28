from app.models.schemas import (
    LearningTopicRecommendation,
    MatchBreakdown,
    MatchRequest,
    MatchResponse,
)
from app.parsers.skill_normalizer import normalize_skill_list
from app.services.embeddings import cosine_similarity, generate_embedding

DEFAULT_WEIGHTS = {
    "required_skills": 0.40,
    "preferred_skills": 0.15,
    "experience": 0.20,
    "semantic": 0.20,
    "education": 0.05,
}

LEARNING_TOPICS_MAP: dict[str, list[str]] = {
    "AWS": [
        "AWS IAM, VPC, and core networking fundamentals",
        "Deploying containerized services on ECS/Fargate and S3",
        "CloudWatch logging, monitoring, and cost optimization",
    ],
    "Docker": [
        "Containerization fundamentals and multi-stage Dockerfiles",
        "Docker Compose for multi-service local development",
        "Container security and image optimization",
    ],
    "Kubernetes": [
        "Kubernetes architecture: Pods, Deployments, and Services",
        "ConfigMaps, Secrets, and horizontal pod autoscaling",
        "Helm charts and production cluster observability",
    ],
    "Redis": [
        "Redis data structures and in-memory caching strategies",
        "Distributed locks, rate limiting, and pub/sub patterns",
        "Queue-backed background processing with BullMQ",
    ],
    "PostgreSQL": [
        "Relational schema design, normalization, and indexing",
        "Query optimization with EXPLAIN ANALYZE",
        "Transactions, isolation levels, and pgvector similarity search",
    ],
    "TypeScript": [
        "TypeScript strict mode, generics, and utility types",
        "Discriminated unions and type-safe API contracts",
        "Schema validation integration with Zod",
    ],
    "React": [
        "React component composition, hooks, and state management",
        "Performance optimization and accessible UI patterns",
        "Data fetching and caching with TanStack Query",
    ],
    "Next.js": [
        "Next.js App Router, Server vs Client Components",
        "Streaming, caching, and metadata optimization",
        "Secure authentication patterns with HttpOnly cookies",
    ],
    "Python": [
        "Python type hints, async/await, and Pydantic validation",
        "Building high-throughput REST APIs with FastAPI",
        "Automated testing with pytest",
    ],
}


def _topics_for_skill(skill: str) -> list[str]:
    if skill in LEARNING_TOPICS_MAP:
        return LEARNING_TOPICS_MAP[skill]
    return [
        f"{skill} core concepts and architecture fundamentals",
        f"Hands-on project patterns and best practices with {skill}",
        f"Testing, debugging, and production workflows for {skill}",
    ]


async def compute_match(req: MatchRequest) -> MatchResponse:
    weights = {**DEFAULT_WEIGHTS, **(req.weights or {})}

    cand_skills_norm = normalize_skill_list(req.candidate_skills)
    req_skills_norm = normalize_skill_list(req.job_required_skills)
    pref_skills_norm = normalize_skill_list(req.job_preferred_skills)

    cand_set = {s.name.lower(): s.name for s in cand_skills_norm}

    matched_skills = [s.name for s in req_skills_norm if s.name.lower() in cand_set]
    missing_required = [s.name for s in req_skills_norm if s.name.lower() not in cand_set]

    preferred_matches = [s.name for s in pref_skills_norm if s.name.lower() in cand_set]
    missing_preferred = [s.name for s in pref_skills_norm if s.name.lower() not in cand_set]

    # 1. Required skills score (0-1)
    if req_skills_norm:
        req_score = len(matched_skills) / len(req_skills_norm)
    else:
        req_score = 1.0 if cand_skills_norm else 0.5

    # 2. Preferred skills score (0-1)
    if pref_skills_norm:
        pref_score = len(preferred_matches) / len(pref_skills_norm)
    else:
        pref_score = 1.0

    # 3. Experience score (0-1) — missing info is neutral (0.5), not punitive 0
    if req.job_min_experience_years is None or req.job_min_experience_years <= 0:
        exp_score = 1.0
        exp_assessment = "No minimum years of experience specified."
    elif req.candidate_experience_years is None:
        exp_score = 0.5
        exp_assessment = (
            f"Candidate years of experience not evidenced in profile/resume; "
            f"role specifies {req.job_min_experience_years:g}+ years (requires verification)."
        )
    elif req.candidate_experience_years >= req.job_min_experience_years:
        exp_score = 1.0
        exp_assessment = (
            f"Meets experience requirement ({req.candidate_experience_years:g} yrs vs "
            f"{req.job_min_experience_years:g}+ yrs)."
        )
    else:
        ratio = req.candidate_experience_years / req.job_min_experience_years
        exp_score = max(0.25, min(0.95, ratio))
        exp_assessment = (
            f"Has {req.candidate_experience_years:g} yrs evidenced vs "
            f"{req.job_min_experience_years:g}+ yrs requested."
        )

    # 4. Semantic similarity score (0-1)
    provider = "local-fallback"
    cand_emb = req.candidate_embedding
    job_emb = req.job_embedding
    if not cand_emb:
        cand_text = " ".join(
            filter(None, [req.candidate_summary or "", " ".join(s.name for s in cand_skills_norm)])
        )
        cand_emb, provider = await generate_embedding(cand_text or "candidate")
    if not job_emb:
        job_text = f"{req.job_title} {req.job_description} {' '.join(req.job_required_skills)}"
        job_emb, provider = await generate_embedding(job_text)

    semantic_raw = cosine_similarity(cand_emb, job_emb)
    # Normalize cosine similarity into a practical 0..1 range
    semantic_score = max(0.0, min(1.0, (semantic_raw + 0.15) / 1.15)) if semantic_raw > 0 else 0.35

    # 5. Education score (0-1)
    if not req.job_education_requirement:
        edu_score = 1.0
    elif not req.candidate_education:
        edu_score = 0.5  # Neutral when not specified
    else:
        edu_text = " ".join(req.candidate_education).lower()
        req_edu = req.job_education_requirement.lower()
        edu_score = 1.0 if any(k in edu_text for k in req_edu.split() if len(k) > 2) else 0.65

    weighted = (
        req_score * weights["required_skills"]
        + pref_score * weights["preferred_skills"]
        + exp_score * weights["experience"]
        + semantic_score * weights["semantic"]
        + edu_score * weights["education"]
    )
    overall_score = max(0, min(100, round(weighted * 100)))

    strengths: list[str] = []
    if matched_skills:
        strengths.append(f"Evidenced required skills: {', '.join(matched_skills[:6])}")
    if preferred_matches:
        strengths.append(f"Matches preferred skills: {', '.join(preferred_matches[:4])}")
    if exp_score >= 0.9:
        strengths.append("Experience level aligns with role expectations")

    improvement_areas: list[str] = []
    if missing_required:
        improvement_areas.append(
            f"Required skills not found in uploaded resume: {', '.join(missing_required[:6])}"
        )
    if req.candidate_experience_years is None and req.job_min_experience_years:
        improvement_areas.append("Total years of experience could not be verified automatically")

    learning_topics = [
        LearningTopicRecommendation(skill=skill, topics=_topics_for_skill(skill))
        for skill in missing_required[:5]
    ]

    explanation = (
        f"Score {overall_score}/100 based on {len(matched_skills)}/{len(req_skills_norm) or 1} "
        f"required skills, {len(preferred_matches)}/{len(pref_skills_norm) or 0} preferred skills, "
        f"experience alignment, and semantic similarity. Missing items reflect skills not evidenced "
        f"in the uploaded resume and should be verified during screening."
    )

    return MatchResponse(
        match_score=overall_score,
        breakdown=MatchBreakdown(
            required_skills_score=round(req_score * 100, 1),
            preferred_skills_score=round(pref_score * 100, 1),
            experience_score=round(exp_score * 100, 1),
            semantic_score=round(semantic_score * 100, 1),
            education_score=round(edu_score * 100, 1),
        ),
        matched_skills=matched_skills,
        missing_required_skills=missing_required,
        preferred_skill_matches=preferred_matches,
        missing_preferred_skills=missing_preferred,
        experience_assessment=exp_assessment,
        strengths=strengths or ["Profile submitted for human review"],
        improvement_areas=improvement_areas,
        learning_topics=learning_topics,
        explanation=explanation,
        provider=provider,
        model_version="deterministic-v1" if provider == "local-fallback" else provider,
        scoring_config_version="weights-v1",
    )
