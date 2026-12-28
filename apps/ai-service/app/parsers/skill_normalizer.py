import re
from app.models.schemas import NormalizedSkill

SKILL_CATALOG: dict[str, tuple[str, str]] = {
    # Programming Languages
    "javascript": ("JavaScript", "PROGRAMMING_LANGUAGES"),
    "js": ("JavaScript", "PROGRAMMING_LANGUAGES"),
    "ecmascript": ("JavaScript", "PROGRAMMING_LANGUAGES"),
    "typescript": ("TypeScript", "PROGRAMMING_LANGUAGES"),
    "ts": ("TypeScript", "PROGRAMMING_LANGUAGES"),
    "python": ("Python", "PROGRAMMING_LANGUAGES"),
    "py": ("Python", "PROGRAMMING_LANGUAGES"),
    "java": ("Java", "PROGRAMMING_LANGUAGES"),
    "go": ("Go", "PROGRAMMING_LANGUAGES"),
    "golang": ("Go", "PROGRAMMING_LANGUAGES"),
    "rust": ("Rust", "PROGRAMMING_LANGUAGES"),
    "c++": ("C++", "PROGRAMMING_LANGUAGES"),
    "c#": ("C#", "PROGRAMMING_LANGUAGES"),
    "sql": ("SQL", "PROGRAMMING_LANGUAGES"),
    # Frameworks
    "react": ("React", "FRAMEWORKS"),
    "reactjs": ("React", "FRAMEWORKS"),
    "react.js": ("React", "FRAMEWORKS"),
    "next.js": ("Next.js", "FRAMEWORKS"),
    "nextjs": ("Next.js", "FRAMEWORKS"),
    "node.js": ("Node.js", "FRAMEWORKS"),
    "nodejs": ("Node.js", "FRAMEWORKS"),
    "node": ("Node.js", "FRAMEWORKS"),
    "nestjs": ("NestJS", "FRAMEWORKS"),
    "nest.js": ("NestJS", "FRAMEWORKS"),
    "express": ("Express.js", "FRAMEWORKS"),
    "expressjs": ("Express.js", "FRAMEWORKS"),
    "fastapi": ("FastAPI", "FRAMEWORKS"),
    "django": ("Django", "FRAMEWORKS"),
    "flask": ("Flask", "FRAMEWORKS"),
    "spring boot": ("Spring Boot", "FRAMEWORKS"),
    "tailwind": ("Tailwind CSS", "FRAMEWORKS"),
    "tailwindcss": ("Tailwind CSS", "FRAMEWORKS"),
    # Databases
    "postgresql": ("PostgreSQL", "DATABASES"),
    "postgres": ("PostgreSQL", "DATABASES"),
    "psql": ("PostgreSQL", "DATABASES"),
    "mysql": ("MySQL", "DATABASES"),
    "mongodb": ("MongoDB", "DATABASES"),
    "mongo": ("MongoDB", "DATABASES"),
    "redis": ("Redis", "DATABASES"),
    "elasticsearch": ("Elasticsearch", "DATABASES"),
    "pgvector": ("pgvector", "DATABASES"),
    "prisma": ("Prisma", "DATABASES"),
    # Cloud & DevOps
    "aws": ("AWS", "CLOUD"),
    "amazon web services": ("AWS", "CLOUD"),
    "gcp": ("Google Cloud", "CLOUD"),
    "google cloud": ("Google Cloud", "CLOUD"),
    "azure": ("Microsoft Azure", "CLOUD"),
    "docker": ("Docker", "DEVOPS"),
    "kubernetes": ("Kubernetes", "DEVOPS"),
    "k8s": ("Kubernetes", "DEVOPS"),
    "terraform": ("Terraform", "DEVOPS"),
    "ci/cd": ("CI/CD", "DEVOPS"),
    "github actions": ("GitHub Actions", "DEVOPS"),
    # Tools & Domain
    "git": ("Git", "TOOLS"),
    "graphql": ("GraphQL", "TOOLS"),
    "rest api": ("REST API", "DOMAIN_SKILLS"),
    "microservices": ("Microservices", "DOMAIN_SKILLS"),
    "machine learning": ("Machine Learning", "DOMAIN_SKILLS"),
    "nlp": ("NLP", "DOMAIN_SKILLS"),
    "llm": ("LLM Integration", "DOMAIN_SKILLS"),
    # Soft Skills
    "leadership": ("Leadership", "SOFT_SKILLS"),
    "communication": ("Communication", "SOFT_SKILLS"),
    "problem solving": ("Problem Solving", "SOFT_SKILLS"),
    "agile": ("Agile", "SOFT_SKILLS"),
    "mentoring": ("Mentoring", "SOFT_SKILLS"),
}


def normalize_skill(raw: str) -> NormalizedSkill:
    cleaned = raw.strip()
    key = cleaned.lower()
    if key in SKILL_CATALOG:
        canonical, category = SKILL_CATALOG[key]
        return NormalizedSkill(name=canonical, category=category)
    return NormalizedSkill(name=cleaned, category="DOMAIN_SKILLS")


def extract_skills_from_text(text: str) -> list[NormalizedSkill]:
    lowered = text.lower()
    found: dict[str, NormalizedSkill] = {}
    for alias, (canonical, category) in SKILL_CATALOG.items():
        # Word-boundary aware match for short aliases like "js", "ts", "go", "py"
        pattern = r"(?<![a-z0-9_])" + re.escape(alias) + r"(?![a-z0-9_])"
        if re.search(pattern, lowered):
            found[canonical] = NormalizedSkill(name=canonical, category=category)
    return list(found.values())


def normalize_skill_list(skills: list[str]) -> list[NormalizedSkill]:
    deduped: dict[str, NormalizedSkill] = {}
    for s in skills:
        if not s or not s.strip():
            continue
        norm = normalize_skill(s)
        deduped[norm.name.lower()] = norm
    return list(deduped.values())
