import enum
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Enum as SAEnum,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.types import GUID, GeoPoint4326, PortableJSON


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ComplaintStatus(str, enum.Enum):
    SUBMITTED = "submitted"
    UNDER_REVIEW = "under_review"
    VERIFIED = "verified"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    REJECTED = "rejected"
    DUPLICATE = "duplicate"


class VerificationStatus(str, enum.Enum):
    UNVERIFIED = "unverified"
    PENDING_REVIEW = "pending_review"
    VERIFIED = "verified"
    REJECTED = "rejected"


class SeverityLevel(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


# ---------------------------------------------------------------------------
# 2. Roles and Permissions
# ---------------------------------------------------------------------------
class Role(Base):
    __tablename__ = "roles"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    description: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    permissions: Mapped[List["RolePermission"]] = relationship(
        back_populates="role", cascade="all, delete-orphan"
    )
    users: Mapped[List["User"]] = relationship(back_populates="role")


class Permission(Base):
    __tablename__ = "permissions"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    description: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    role_links: Mapped[List["RolePermission"]] = relationship(
        back_populates="permission", cascade="all, delete-orphan"
    )


class RolePermission(Base):
    __tablename__ = "role_permissions"
    __table_args__ = (
        UniqueConstraint("role_id", "permission_id", name="uq_role_permission"),
    )

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    role_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("roles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    permission_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("permissions.id", ondelete="CASCADE"), nullable=False, index=True
    )

    role: Mapped["Role"] = relationship(back_populates="permissions")
    permission: Mapped["Permission"] = relationship(back_populates="role_links")


# ---------------------------------------------------------------------------
# 1. Users
# ---------------------------------------------------------------------------
class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    phone: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("roles.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    city_code: Mapped[str] = mapped_column(String(10), default="DAC", nullable=False, index=True)
    assigned_zone: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    role: Mapped["Role"] = relationship(back_populates="users")
    reported_issues: Mapped[List["CivicIssue"]] = relationship(
        back_populates="reporter", foreign_keys="CivicIssue.reporter_id"
    )
    notifications: Mapped[List["Notification"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


# ---------------------------------------------------------------------------
# 4. Issue Categories
# ---------------------------------------------------------------------------
class IssueCategory(Base):
    __tablename__ = "issue_categories"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(String(60), unique=True, nullable=False, index=True)
    name_en: Mapped[str] = mapped_column(String(120), nullable=False)
    name_bn: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    default_sla_hours: Mapped[int] = mapped_column(Integer, default=48, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    issues: Mapped[List["CivicIssue"]] = relationship(back_populates="category")


# ---------------------------------------------------------------------------
# 3. Civic Issues
# ---------------------------------------------------------------------------
class CivicIssue(Base):
    __tablename__ = "civic_issues"
    __table_args__ = (
        CheckConstraint("latitude >= -90 AND latitude <= 90", name="ck_issue_latitude_range"),
        CheckConstraint("longitude >= -180 AND longitude <= 180", name="ck_issue_longitude_range"),
        CheckConstraint(
            "ai_confidence_score IS NULL OR (ai_confidence_score >= 0 AND ai_confidence_score <= 1)",
            name="ck_issue_ai_confidence_range",
        ),
        Index("ix_civic_issues_city_status_cat_created", "city_code", "complaint_status", "category_id", "created_at"),
        Index("ix_civic_issues_lat_lng", "latitude", "longitude"),
    )

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    tracking_code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    reporter_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    category_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("issue_categories.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    city_code: Mapped[str] = mapped_column(String(10), default="DAC", nullable=False, index=True)
    zone: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    ward: Mapped[Optional[str]] = mapped_column(String(60), nullable=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    address_text: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    image_reference: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)

    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    # PostGIS Geometry(POINT, 4326) on PostgreSQL; WKT TEXT fallback on SQLite tests
    location: Mapped[Optional[str]] = mapped_column(GeoPoint4326(), nullable=True)

    ai_confidence_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    ai_predicted_category: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)

    severity_level: Mapped[SeverityLevel] = mapped_column(
        SAEnum(SeverityLevel, name="severity_level_enum", native_enum=False),
        default=SeverityLevel.MEDIUM,
        nullable=False,
        index=True,
    )
    verification_status: Mapped[VerificationStatus] = mapped_column(
        SAEnum(VerificationStatus, name="verification_status_enum", native_enum=False),
        default=VerificationStatus.UNVERIFIED,
        nullable=False,
        index=True,
    )
    complaint_status: Mapped[ComplaintStatus] = mapped_column(
        SAEnum(ComplaintStatus, name="complaint_status_enum", native_enum=False),
        default=ComplaintStatus.SUBMITTED,
        nullable=False,
        index=True,
    )
    status_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    duplicate_of_issue_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("civic_issues.id", ondelete="SET NULL"), nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    reporter: Mapped["User"] = relationship(back_populates="reported_issues", foreign_keys=[reporter_id])
    category: Mapped["IssueCategory"] = relationship(back_populates="issues")
    images: Mapped[List["UploadedImage"]] = relationship(
        back_populates="issue", cascade="all, delete-orphan"
    )
    ai_results: Mapped[List["AIDetectionResult"]] = relationship(
        back_populates="issue", cascade="all, delete-orphan"
    )
    status_history: Mapped[List["IssueStatusHistory"]] = relationship(
        back_populates="issue", cascade="all, delete-orphan", order_by="IssueStatusHistory.created_at"
    )


# ---------------------------------------------------------------------------
# 5. Uploaded Images
# ---------------------------------------------------------------------------
class UploadedImage(Base):
    __tablename__ = "uploaded_images"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    issue_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("civic_issues.id", ondelete="CASCADE"), nullable=False, index=True
    )
    uploader_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_key: Mapped[str] = mapped_column(String(512), unique=True, nullable=False)
    mime_type: Mapped[str] = mapped_column(String(64), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    sha256_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    width_px: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    height_px: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    issue: Mapped["CivicIssue"] = relationship(back_populates="images")


# ---------------------------------------------------------------------------
# 6. AI Detection Results
# ---------------------------------------------------------------------------
class AIDetectionResult(Base):
    __tablename__ = "ai_detection_results"
    __table_args__ = (
        CheckConstraint("confidence_score >= 0 AND confidence_score <= 1", name="ck_ai_confidence_range"),
    )

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    issue_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("civic_issues.id", ondelete="CASCADE"), nullable=False, index=True
    )
    image_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("uploaded_images.id", ondelete="SET NULL"), nullable=True
    )
    model_name: Mapped[str] = mapped_column(String(80), default="unconfigured", nullable=False)
    model_version: Mapped[str] = mapped_column(String(80), nullable=False)
    inference_status: Mapped[str] = mapped_column(String(40), default="completed", nullable=False, index=True)
    predicted_category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    confidence_score: Mapped[float] = mapped_column(Float, nullable=False)
    confidence_tier: Mapped[str] = mapped_column(String(24), default="uncertain", nullable=False)
    suggested_severity: Mapped[SeverityLevel] = mapped_column(
        SAEnum(SeverityLevel, name="ai_severity_enum", native_enum=False),
        nullable=False,
    )
    severity_breakdown: Mapped[Optional[dict]] = mapped_column(PortableJSON(), nullable=True)
    bounding_boxes: Mapped[Optional[list]] = mapped_column(PortableJSON(), nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    inference_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    reviewed_by_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    review_decision: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    issue: Mapped["CivicIssue"] = relationship(back_populates="ai_results")


# ---------------------------------------------------------------------------
# 7. Issue Status History
# ---------------------------------------------------------------------------
class IssueStatusHistory(Base):
    __tablename__ = "issue_status_history"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    issue_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("civic_issues.id", ondelete="CASCADE"), nullable=False, index=True
    )
    changed_by_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    from_status: Mapped[Optional[ComplaintStatus]] = mapped_column(
        SAEnum(ComplaintStatus, name="hist_from_status_enum", native_enum=False),
        nullable=True,
    )
    to_status: Mapped[ComplaintStatus] = mapped_column(
        SAEnum(ComplaintStatus, name="hist_to_status_enum", native_enum=False),
        nullable=False,
    )
    reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    issue: Mapped["CivicIssue"] = relationship(back_populates="status_history")


# ---------------------------------------------------------------------------
# 8. Notifications
# ---------------------------------------------------------------------------
class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (
        Index("ix_notifications_user_read_created", "user_id", "is_read", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    issue_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID(), ForeignKey("civic_issues.id", ondelete="SET NULL"), nullable=True
    )
    notification_type: Mapped[str] = mapped_column(String(40), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="notifications")


# ---------------------------------------------------------------------------
# 9. Administrative Actions (Audit Log)
# ---------------------------------------------------------------------------
class AdministrativeAction(Base):
    __tablename__ = "administrative_actions"
    __table_args__ = (
        Index("ix_admin_actions_target", "target_type", "target_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    admin_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    action_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    target_type: Mapped[str] = mapped_column(String(60), nullable=False)
    target_id: Mapped[uuid.UUID] = mapped_column(GUID(), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    action_metadata: Mapped[Optional[dict]] = mapped_column(PortableJSON(), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
