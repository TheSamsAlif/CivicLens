from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.ai.schemas import SUPPORTED_CIVIC_CATEGORIES
from app.ai.service import get_detector, run_inference_and_persist
from app.core.dependencies import get_current_user
from app.core.errors import AppError
from app.db.session import get_db
from app.models import UploadedImage, User
from app.schemas.issues import AIDetectionResponse
from app.services.issue_service import get_issue_with_relations
import uuid

router = APIRouter(prefix="/ai", tags=["AI Image Detection"])


@router.get("/status", summary="Inspect AI model readiness and verified classes")
def ai_model_status():
    info = get_detector().get_status()
    return {
        **info,
        "target_categories": sorted(set(SUPPORTED_CIVIC_CATEGORIES.values())),
        "production_ready": bool(info["ready"]),
    }


@router.post(
    "/issues/{issue_id}/analyze",
    response_model=AIDetectionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Trigger AI image detection on an issue's latest uploaded photo",
)
def trigger_issue_analysis(
    issue_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    issue = get_issue_with_relations(db, issue_id)
    role_name = current_user.role.name.lower() if current_user.role else ""
    if issue.reporter_id != current_user.id and role_name != "administrator":
        raise AppError(
            message="You do not have permission to analyze another user's issue.",
            status_code=status.HTTP_403_FORBIDDEN,
            code="FORBIDDEN_NOT_OWNER",
        )
    latest_image = (
        db.query(UploadedImage)
        .filter(UploadedImage.issue_id == issue.id)
        .order_by(UploadedImage.created_at.desc())
        .first()
    )
    if not latest_image:
        raise AppError(
            message="No uploaded photograph found for this issue.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="NO_IMAGE_ATTACHED",
        )
    record = run_inference_and_persist(
        db=db,
        issue_id=issue.id,
        image_id=latest_image.id,
    )
    if not record:
        raise AppError(
            message="Failed to execute AI analysis.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            code="AI_ANALYSIS_FAILED",
        )
    return record
