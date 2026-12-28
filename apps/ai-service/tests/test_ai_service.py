from fastapi.testclient import TestClient
from app.core.config import get_settings
from app.main import app
from app.parsers.skill_normalizer import normalize_skill

client = TestClient(app)
SECRET = get_settings().ai_service_secret


def test_health_check():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_internal_auth_required():
    res = client.post("/internal/v1/embeddings", json={"text": "hello"})
    assert res.status_code == 401


def test_skill_normalization():
    assert normalize_skill("JS").name == "JavaScript"
    assert normalize_skill("ts").name == "TypeScript"
    assert normalize_skill("ReactJS").name == "React"
    assert normalize_skill("Node").name == "Node.js"


def test_resume_text_parsing():
    sample = (
        "Jane Doe\njane.doe@example.com | +1 555-234-5678\n"
        "Senior Full-Stack Engineer with 5+ years of experience in React, TypeScript, "
        "Node.js, PostgreSQL, and Docker.\n"
        "B.S. in Computer Science\n"
    )
    res = client.post(
        "/internal/v1/resumes/parse-text",
        headers={"X-AI-Service-Secret": SECRET},
        json={"text": sample},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["name"] == "Jane Doe"
    assert data["email"] == "jane.doe@example.com"
    assert "React" in data["technical_skills"]
    assert "TypeScript" in data["technical_skills"]
    assert data["total_experience_years"] == 5.0
    assert len(data["embedding"]) == get_settings().embedding_dimension


def test_invalid_pdf_rejected():
    res = client.post(
        "/internal/v1/resumes/parse-pdf",
        headers={"X-AI-Service-Secret": SECRET},
        files={"file": ("bad.pdf", b"not-a-pdf", "application/pdf")},
    )
    assert res.status_code == 422


def test_explainable_match_engine():
    res = client.post(
        "/internal/v1/match",
        headers={"X-AI-Service-Secret": SECRET},
        json={
            "candidate_skills": ["React", "TypeScript", "Node.js", "PostgreSQL"],
            "candidate_experience_years": 4,
            "job_title": "Senior Full Stack Engineer",
            "job_description": "Build scalable web apps with React, Node.js, PostgreSQL, and AWS.",
            "job_required_skills": ["React", "Node.js", "PostgreSQL", "AWS"],
            "job_preferred_skills": ["Docker", "TypeScript"],
            "job_min_experience_years": 3,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert 60 <= data["match_score"] <= 95
    assert "AWS" in data["missing_required_skills"]
    assert "React" in data["matched_skills"]
    assert len(data["learning_topics"]) >= 1
    assert data["provider"] == "local-fallback"
