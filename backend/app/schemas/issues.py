import uuid
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.entities import ComplaintStatus, SeverityLevel, VerificationStatus

# Allowed state transitions for the CivicLens issue workflow
ALLOWED_STATUS_TRANSITIONS: dict[ComplaintStatus, set[ComplaintStatus]] = {
    ComplaintStatus.SUBMITTED: {
        ComplaintStatus.UNDER_REVIEW,
        ComplaintStatus.VERIFIED,
        ComplaintStatus.REJECTED,
        ComplaintStatus.DUPLICATE,
    },
    ComplaintStatus.UNDER_REVIEW: {
        ComplaintStatus.VERIFIED,
        ComplaintStatus.REJECTED,
        ComplaintStatus.DUPLICATE,
    },
    ComplaintStatus.VERIFIED: {
        ComplaintStatus.IN_PROGRESS,
        ComplaintStatus.REJECTED,
        ComplaintStatus.DUPLICATE,
    },
    ComplaintStatus.IN_PROGRESS: {
        ComplaintStatus.RESOLVED,
        ComplaintStatus.REJECTED,
    },
    ComplaintStatus.RESOLVED: set(),
    ComplaintStatus.REJECTED: {ComplaintStatus.UNDER_REVIEW},
    ComplaintStatus.DUPLICATE: {ComplaintStatus.UNDER_REVIEW},
}


class IssueCreate(BaseModel):
    title: str = Field(..., min_length=5, max_length=200)
    description: str = Field(..., min_length=10, max_length=4000)
    category_slug: str = Field(..., min_length=2, max_length=60)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    address_text: Optional[str] = Field(default=None, max_length=255)
    city_code: str = Field(default="DAC", min_length=2, max_length=10)
    zone: Optional[str] = Field(default=None, max_length=120)
    ward: Optional[str] = Field(default=None, max_length=60)
    severity_level: SeverityLevel = SeverityLevel.MEDIUM


class IssueOwnerUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=5, max_length=200)
    description: Optional[str] = Field(default=None, min_length=10, max_length=4000)
    address_text: Optional[str] = Field(default=None, max_length=255)
    latitude: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    severity_level: Optional[SeverityLevel] = None


class IssueStatusUpdateRequest(BaseModel):
    new_status: ComplaintStatus
    reason: Optional[str] = Field(default=None, max_length=1000)
    verification_status: Optional[VerificationStatus] = None
    severity_level: Optional[SeverityLevel] = None
    duplicate_of_issue_id: Optional[uuid.UUID] = None

    @model_validator(mode="after")
    def validate_reason_for_terminal_states(self):
        if self.new_status in {ComplaintStatus.REJECTED, ComplaintStatus.DUPLICATE}:
            if not self.reason or len(self.reason.strip()) < 5:
                raise ValueError(
                    f"A reason (at least 5 characters) is required when marking an issue as '{self.new_status.value}'."
                )
        if self.new_status == ComplaintStatus.DUPLICATE and not self.duplicate_of_issue_id:
            raise ValueError(
                "duplicate_of_issue_id is required when marking an issue as 'duplicate'."
            )
        return self


class UploadedImageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    original_filename: str
    storage_key: str
    mime_type: str
    file_size_bytes: int
    width_px: Optional[int]
    height_px: Optional[int]
    created_at: datetime


class AIDetectionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    issue_id: uuid.UUID
    image_id: Optional[uuid.UUID]
    model_name: str = "unconfigured"
    model_version: str
    inference_status: str = "completed"
    predicted_category: str
    confidence_score: float
    confidence_tier: str = "uncertain"
    suggested_severity: SeverityLevel
    severity_breakdown: Optional[dict] = None
    bounding_boxes: Optional[list]
    error_message: Optional[str] = None
    inference_ms: Optional[int]
    review_decision: Optional[str]
    created_at: datetime


class StatusHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    from_status: Optional[ComplaintStatus]
    to_status: ComplaintStatus
    reason: Optional[str]
    changed_by_id: uuid.UUID
    created_at: datetime


class IssueResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tracking_code: str
    reporter_id: uuid.UUID
    category_id: uuid.UUID
    category_slug: Optional[str] = None
    category_name: Optional[str] = None
    city_code: str
    zone: Optional[str]
    ward: Optional[str]
    title: str
    description: str
    address_text: Optional[str]
    image_reference: Optional[str]
    latitude: float
    longitude: float
    ai_confidence_score: Optional[float]
    ai_predicted_category: Optional[str]
    severity_level: SeverityLevel
    verification_status: VerificationStatus
    complaint_status: ComplaintStatus
    status_reason: Optional[str]
    duplicate_of_issue_id: Optional[uuid.UUID]
    created_at: datetime
    updated_at: datetime
    images: List[UploadedImageResponse] = []
    ai_results: List[AIDetectionResponse] = []
    status_history: List[StatusHistoryResponse] = []
