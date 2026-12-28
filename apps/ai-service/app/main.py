from fastapi import FastAPI
from app.api.routes import router as internal_router
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    docs_url="/docs" if settings.environment == "development" else None,
    redoc_url=None,
)


@app.get("/health")
async def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "ai-service",
        "provider": "openai" if settings.llm_api_key else "local-fallback",
    }


app.include_router(internal_router)
