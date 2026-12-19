from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field

from app.models.entities import SeverityLevel

# Canonical CivicLens detection categories required by product spec
SUPPORTED_CIVIC_CATEGORIES: Dict[str, str] = {
    "pothole": "pothole",
    "potholes": "pothole",
    "garbage": "garbage",
    "garbage_accumulation": "garbage",
    "trash": "garbage",
    "waste": "garbage",
    "road_damage": "road_damage",
    "road_crack": "road_damage",
    "crack": "road_damage",
    "waterlogging": "waterlogging",
    "flooding": "waterlogging",
    "standing_water": "waterlogging",
    "broken_streetlight": "broken_streetlight",
    "streetlight_broken": "broken_streetlight",
    "unlit_streetlight": "broken_streetlight",
}


class InferenceStatus(str, Enum):
    COMPLETED = "completed"
    MODEL_UNAVAILABLE = "model_unavailable"
    UNSUPPORTED_CLASSES = "unsupported_classes"
    INVALID_IMAGE = "invalid_image"
    ERROR = "error"


class ConfidenceTier(str, Enum):
    HIGH = "strong_prediction"
    MEDIUM = "verification_requested"
    LOW = "uncertain"


def classify_confidence_tier(
    confidence: float,
    high_threshold: float = 0.75,
    medium_threshold: float = 0.45,
) -> ConfidenceTier:
    """Map model confidence score to human-review guidance tier.

    Note: Confidence scores reflect model calibration on its training distribution
    and are NOT guaranteed real-world accuracy.
    """
    if confidence >= high_threshold:
        return ConfidenceTier.HIGH
    if confidence >= medium_threshold:
        return ConfidenceTier.MEDIUM
    return ConfidenceTier.LOW


class DetectionBox(BaseModel):
    label: str
    civic_category: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    x1: float
    y1: float
    x2: float
    y2: float
    area_ratio: float = Field(..., ge=0.0, le=1.0, description="Box area / image area")


class SeverityAnalysis(BaseModel):
    """Transparent heuristic severity estimate.

    IMPORTANT: Severity is NOT measured directly by YOLO. This estimate combines
    category risk weight, detected frame coverage, detection count, and optional
    citizen-reported severity for triage ordering. Admins may always override it.
    """

    suggested_severity: SeverityLevel
    score: float = Field(..., ge=0.0, le=1.0)
    method: str = "heuristic_v1"
    disclaimer: str = (
        "Estimated heuristically from category weight, bounding-box coverage, and report context — "
        "not directly measured by YOLO."
    )
    factors: Dict[str, Any] = Field(default_factory=dict)


class AIInferenceOutput(BaseModel):
    inference_status: InferenceStatus
    predicted_category: str = "unknown"
    confidence_score: float = Field(default=0.0, ge=0.0, le=1.0)
    confidence_tier: ConfidenceTier = ConfidenceTier.LOW
    bounding_boxes: List[DetectionBox] = Field(default_factory=list)
    model_name: str
    model_version: str
    supported_classes_verified: List[str] = Field(default_factory=list)
    processed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    inference_ms: int = 0
    severity_analysis: Optional[SeverityAnalysis] = None
    error_message: Optional[str] = None
