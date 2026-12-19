import uuid
from pathlib import Path
from typing import Optional

from sqlalchemy.orm import Session

from app.ai.detector import CivicLensYOLODetector
from app.ai.schemas import AIInferenceOutput, InferenceStatus
from app.core.config import get_settings
from app.db.session import get_session_factory
from app.models import AIDetectionResult, CivicIssue, SeverityLevel, UploadedImage

_detector_instance: Optional[CivicLensYOLODetector] = None


def get_detector() -> CivicLensYOLODetector:
    global _detector_instance
    if _detector_instance is None:
        _detector_instance = CivicLensYOLODetector()
    return _detector_instance


def reset_detector_cache() -> None:
    global _detector_instance
    _detector_instance = None


def run_inference_and_persist(
    db: Session,
    issue_id: uuid.UUID,
    image_id: uuid.UUID,
    detector: Optional[CivicLensYOLODetector] = None,
) -> Optional[AIDetectionResult]:
    """Run AI inference on a stored issue image and persist the structured result."""
    issue = db.query(CivicIssue).filter(CivicIssue.id == issue_id).first()
    image = (
        db.query(UploadedImage)
        .filter(UploadedImage.id == image_id, UploadedImage.issue_id == issue_id)
        .first()
    )
    if not issue or not image:
        return None

    settings = get_settings()
    image_path = (Path(settings.upload_dir).resolve() / image.storage_key).resolve()
    active_detector = detector or get_detector()
    output: AIInferenceOutput = active_detector.predict(
        image_path=image_path,
        reporter_severity=issue.severity_level,
    )

    suggested_sev = (
        output.severity_analysis.suggested_severity
        if output.severity_analysis
        else issue.severity_level or SeverityLevel.MEDIUM
    )
    record = AIDetectionResult(
        issue_id=issue.id,
        image_id=image.id,
        model_name=output.model_name,
        model_version=output.model_version,
        inference_status=output.inference_status.value,
        predicted_category=output.predicted_category,
        confidence_score=output.confidence_score,
        confidence_tier=output.confidence_tier.value,
        suggested_severity=suggested_sev,
        severity_breakdown=(
            output.severity_analysis.model_dump() if output.severity_analysis else None
        ),
        bounding_boxes=[b.model_dump() for b in output.bounding_boxes],
        error_message=output.error_message,
        inference_ms=output.inference_ms,
    )
    db.add(record)

    # Only populate top-level issue AI summary when inference genuinely completed
    if output.inference_status == InferenceStatus.COMPLETED:
        issue.ai_confidence_score = output.confidence_score
        issue.ai_predicted_category = output.predicted_category

    db.commit()
    db.refresh(record)
    return record


def run_ai_analysis_background(issue_id: uuid.UUID, image_id: uuid.UUID) -> None:
    """FastAPI BackgroundTask entrypoint — uses its own DB session, never blocks upload."""
    SessionLocal = get_session_factory()
    with SessionLocal() as db:
        try:
            run_inference_and_persist(db=db, issue_id=issue_id, image_id=image_id)
        except Exception:
            db.rollback()
