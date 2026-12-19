import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class CategoryCreate(BaseModel):
    slug: str = Field(..., min_length=2, max_length=60, pattern="^[a-z0-9_-]+$")
    name_en: str = Field(..., min_length=2, max_length=120)
    name_bn: Optional[str] = Field(default=None, max_length=160)
    description: Optional[str] = Field(default=None, max_length=500)
    default_sla_hours: int = Field(default=48, ge=1, le=720)


class CategoryUpdate(BaseModel):
    name_en: Optional[str] = Field(default=None, min_length=2, max_length=120)
    name_bn: Optional[str] = Field(default=None, max_length=160)
    description: Optional[str] = Field(default=None, max_length=500)
    default_sla_hours: Optional[int] = Field(default=None, ge=1, le=720)
    is_active: Optional[bool] = None


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    name_en: str
    name_bn: Optional[str]
    description: Optional[str]
    default_sla_hours: int
    is_active: bool
    created_at: datetime
