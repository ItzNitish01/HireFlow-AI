from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from app.core.security import verify_internal_secret
from app.matching.engine import compute_match
from app.models.schemas import (
    AnalyzeJobRequest,
    EmbeddingRequest,
    EmbeddingResult,
    JobAnalysisResult,
    MatchRequest,
    MatchResponse,
    ParseResumeTextRequest,
    ResumeExtractionResult,
)
from app.parsers.resume_parser import extract_text_from_pdf_bytes, parse_resume_text
from app.parsers.skill_normalizer import extract_skills_from_text, normalize_skill_list
from app.services.embeddings import generate_embedding

router = APIRouter(prefix="/internal/v1", dependencies=[Depends(verify_internal_secret)])


@router.post("/resumes/parse-pdf", response_model=ResumeExtractionResult)
async def parse_resume_pdf(file: UploadFile = File(...)) -> ResumeExtractionResult:
    if file.content_type not in ("application/pdf", "application/octet-stream"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF files are accepted",
        )
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="PDF file exceeds 10MB limit",
        )
    try:
        raw_text = extract_text_from_pdf_bytes(content)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    return await parse_resume_text(raw_text)


@router.post("/resumes/parse-text", response_model=ResumeExtractionResult)
async def parse_resume_from_text(payload: ParseResumeTextRequest) -> ResumeExtractionResult:
    return await parse_resume_text(payload.text)


@router.post("/jobs/analyze", response_model=JobAnalysisResult)
async def analyze_job(payload: AnalyzeJobRequest) -> JobAnalysisResult:
    combined_text = f"{payload.title}\n{payload.description}\n{payload.responsibilities or ''}"
    extracted = extract_skills_from_text(combined_text)
    req_skills = normalize_skill_list(payload.required_skills) or extracted
    pref_skills = normalize_skill_list(payload.preferred_skills)

    title_lower = payload.title.lower()
    if any(k in title_lower for k in ("staff", "principal", "lead", "architect")):
        seniority = "LEAD"
    elif any(k in title_lower for k in ("senior", "sr.")):
        seniority = "SENIOR"
    elif any(k in title_lower for k in ("junior", "jr.", "intern", "entry")):
        seniority = "JUNIOR"
    else:
        seniority = "MID"

    if any(k in title_lower for k in ("data", "ml", "ai", "machine learning")):
        category = "DATA_AI"
    elif any(k in title_lower for k in ("devops", "sre", "cloud", "platform")):
        category = "INFRASTRUCTURE"
    elif any(k in title_lower for k in ("design", "ux", "ui", "product")):
        category = "PRODUCT_DESIGN"
    else:
        category = "ENGINEERING"

    embedding, provider = await generate_embedding(
        f"{payload.title} {payload.description} {' '.join(s.name for s in req_skills)}"
    )
    return JobAnalysisResult(
        required_skills=req_skills,
        preferred_skills=pref_skills,
        seniority_level=seniority,
        job_category=category,
        embedding=embedding,
        provider=provider,
    )


@router.post("/embeddings", response_model=EmbeddingResult)
async def create_embedding(payload: EmbeddingRequest) -> EmbeddingResult:
    embedding, provider = await generate_embedding(payload.text)
    return EmbeddingResult(embedding=embedding, dimension=len(embedding), provider=provider)


@router.post("/match", response_model=MatchResponse)
async def match_candidate_job(payload: MatchRequest) -> MatchResponse:
    return await compute_match(payload)
