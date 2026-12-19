import uuid
from datetime import datetime
from typing import Any, List, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.models.entities import SeverityLevel


class AIDetectionCreate(BaseModel):
    image_id: Optional[uuid.UUID] = None
    model_version: str = Field(..., min_length=2, max_length=80)
    predicted_category: str = Field(..., min_length=2, max_length=80)
    confidence_score: float = Field(..., ge=0.0, le=1.0)
    suggested_severity: SeverityLevel
    bounding_boxes: Optional[List[Any]] = None
    inference_ms: Optional[int] = Field(default=None, ge=0)


class AIDetectionReviewRequest(BaseModel):
    decision: str = Field(..., pattern="^(confirmed|overridden|flagged)$")
    notes: Optional[str] = Field(default=None, max_length=500)


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    issue_id: Optional[uuid.UUID]
    notification_type: str
    title: str
    body: str
    is_read: bool
    created_at: datetime


class AdministrativeActionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    admin_id: uuid.UUID
    action_type: str
    target_type: str
    target_id: uuid.UUID
    notes: Optional[str]
    action_metadata: Optional[dict]
    created_at: datetime
