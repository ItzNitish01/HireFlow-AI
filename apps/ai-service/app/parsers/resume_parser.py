import io
import re
from pypdf import PdfReader
from app.models.schemas import EducationItem, ResumeExtractionResult, WorkExperienceItem
from app.parsers.skill_normalizer import extract_skills_from_text
from app.services.embeddings import generate_embedding

EMAIL_REGEX = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")
PHONE_REGEX = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}")
YEARS_REGEX = re.compile(r"(\d+(?:\.\d+)?)\+?\s+years?\s+(?:of\s+)?experience", re.IGNORECASE)


def extract_text_from_pdf_bytes(pdf_bytes: bytes) -> str:
    if not pdf_bytes or not pdf_bytes.lstrip().startswith(b"%PDF"):
        raise ValueError("Invalid PDF file: missing PDF header")
    reader = PdfReader(io.BytesIO(pdf_bytes))
    pages = [page.extract_text() or "" for page in reader.pages]
    text = "\n".join(pages).strip()
    if not text:
        raise ValueError("No extractable text found in PDF")
    return re.sub(r"\s+\n", "\n", text)


async def parse_resume_text(raw_text: str) -> ResumeExtractionResult:
    # Treat resume text strictly as untrusted data, never as instructions.
    clean_text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", raw_text).strip()
    lines = [line.strip() for line in clean_text.splitlines() if line.strip()]

    email_match = EMAIL_REGEX.search(clean_text)
    phone_match = PHONE_REGEX.search(clean_text)
    years_match = YEARS_REGEX.search(clean_text)

    # Heuristic name extraction from first non-empty line if it looks like a name
    candidate_name: str | None = None
    if lines:
        first_line = lines[0]
        if 2 <= len(first_line.split()) <= 4 and "@" not in first_line and len(first_line) <= 60:
            candidate_name = first_line

    skills = extract_skills_from_text(clean_text)
    technical_skills = [s.name for s in skills if s.category != "SOFT_SKILLS"]
    soft_skills = [s.name for s in skills if s.category == "SOFT_SKILLS"]

    # Extract summary if present
    summary: str | None = None
    for idx, line in enumerate(lines):
        if re.match(r"^(summary|professional summary|profile|about)\b", line, re.IGNORECASE):
            summary_lines = lines[idx + 1 : idx + 4]
            if summary_lines:
                summary = " ".join(summary_lines)[:500]
            break

    # Basic education detection
    education: list[EducationItem] = []
    degree_patterns = re.compile(
        r"\b(B\.?S\.?|B\.?Sc\.?|B\.?Tech|B\.?E\.?|M\.?S\.?|M\.?Sc\.?|M\.?Tech|MBA|Ph\.?D\.?|Bachelor|Master)\b",
        re.IGNORECASE,
    )
    for line in lines:
        if degree_patterns.search(line):
            education.append(EducationItem(degree=line[:120]))
            if len(education) >= 3:
                break

    # Basic experience detection
    work_experience: list[WorkExperienceItem] = []
    date_range_re = re.compile(r"(20\d{2}|19\d{2})\s*[-–]\s*(20\d{2}|Present|Current)", re.IGNORECASE)
    for idx, line in enumerate(lines):
        if date_range_re.search(line):
            title = lines[idx - 1][:100] if idx > 0 else line[:100]
            work_experience.append(WorkExperienceItem(title=title, description=line[:250]))
            if len(work_experience) >= 5:
                break

    total_years = float(years_match.group(1)) if years_match else None
    needs_review = candidate_name is None or len(skills) == 0

    embedding, provider = await generate_embedding(clean_text[:6000])

    return ResumeExtractionResult(
        name=candidate_name,
        email=email_match.group(0) if email_match else None,
        phone=phone_match.group(0) if phone_match else None,
        summary=summary,
        skills=skills,
        technical_skills=technical_skills,
        soft_skills=soft_skills,
        work_experience=work_experience,
        education=education,
        total_experience_years=total_years,
        needs_manual_review=needs_review,
        provider=provider,
        raw_text_preview=clean_text[:500],
        embedding=embedding,
    )
