import secrets
from fastapi import Header, HTTPException, status
from app.core.config import get_settings


async def verify_internal_secret(
    x_ai_service_secret: str | None = Header(default=None, alias="X-AI-Service-Secret"),
) -> None:
    settings = get_settings()
    if not x_ai_service_secret or not secrets.compare_digest(
        x_ai_service_secret, settings.ai_service_secret
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing internal AI service secret",
        )
