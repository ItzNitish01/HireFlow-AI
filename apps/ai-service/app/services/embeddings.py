import hashlib
import math
import re
import httpx
from app.core.config import get_settings


def _deterministic_embedding(text: str, dimension: int) -> list[float]:
    """
    Deterministic feature-hashing embedding for local development when no LLM_API_KEY
    is configured. Produces a unit-normalized vector capturing token & bigram semantics.
    """
    vector = [0.0] * dimension
    tokens = re.findall(r"[a-z0-9\+\.#]+", text.lower())
    if not tokens:
        return vector

    features = list(tokens)
    for i in range(len(tokens) - 1):
        features.append(f"{tokens[i]}_{tokens[i + 1]}")

    for feat in features:
        digest = hashlib.sha256(feat.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:4], "little") % dimension
        sign = 1.0 if (digest[4] % 2 == 0) else -1.0
        vector[idx] += sign

    norm = math.sqrt(sum(v * v for v in vector))
    if norm > 0:
        vector = [round(v / norm, 6) for v in vector]
    return vector


async def generate_embedding(text: str) -> tuple[list[float], str]:
    settings = get_settings()
    if not settings.llm_api_key:
        return _deterministic_embedding(text, settings.embedding_dimension), "local-fallback"

    try:
        async with httpx.AsyncClient(timeout=settings.request_timeout_seconds) as client:
            resp = await client.post(
                "https://api.openai.com/v1/embeddings",
                headers={"Authorization": f"Bearer {settings.llm_api_key}"},
                json={
                    "model": settings.embedding_model,
                    "input": text[:8000],
                    "dimensions": settings.embedding_dimension,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            return data["data"][0]["embedding"], f"openai:{settings.embedding_model}"
    except Exception:
        # Safe fallback on transient provider failure
        return _deterministic_embedding(text, settings.embedding_dimension), "local-fallback"


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    sim = dot / (norm_a * norm_b)
    return max(0.0, min(1.0, sim))
