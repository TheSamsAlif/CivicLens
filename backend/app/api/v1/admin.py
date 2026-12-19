import csv
import io
import math
import uuid
from datetime import date, datetime, time, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.api.v1.auth import serialize_user
from app.core.dependencies import require_role
from app.core.errors import AppError
from app.db.session import get_db
from app.models import (
    AIDetectionResult,
    AdministrativeAction,
    CivicIssue,
    ComplaintStatus,
    IssueCategory,
    Role,
    RolePermission,
    SeverityLevel,
    User,
    VerificationStatus,
)
from app.schemas.admin import (
    AIDetectionCreate,
    AIDetectionReviewRequest,
    AdministrativeActionResponse,
)
from app.schemas.auth import UpdateUserRoleRequest, UserResponse
from app.schemas.common import PaginatedResponse
from app.schemas.issues import (
    AIDetectionResponse,
    IssueResponse,
    IssueStatusUpdateRequest,
)
from app.services.issue_service import (
    get_issue_with_relations,
    list_issues,
    serialize_issue,
    transition_issue_status,
)

router = APIRouter(
    prefix="/admin",
    tags=["Administration"],
    dependencies=[Depends(require_role("administrator"))],
)


class AdminAICorrectionRequest(BaseModel):
    corrected_category_slug: Optional[str] = Field(default=None, min_length=2, max_length=60)
    adjusted_severity: Optional[SeverityLevel] = None
    explanation: str = Field(..., min_length=5, max_length=1000)


@router.get(
    "/overview",
    summary="Real database-backed KPI overview for administrators",
)
def admin_overview(
    date_from: Optional[date] = Query(default=None),
    date_to: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
):
    base_q = db.query(CivicIssue)
    if date_from:
        base_q = base_q.filter(
            CivicIssue.created_at >= datetime.combine(date_from, time.min, tzinfo=timezone.utc)
        )
    if date_to:
        base_q = base_q.filter(
            CivicIssue.created_at <= datetime.combine(date_to, time.max, tzinfo=timezone.utc)
        )

    all_issues = base_q.options(joinedload(CivicIssue.category)).all()
    total = len(all_issues)
    counts = {
        "total_submitted": total,
        "pending_verification": sum(
            1
            for i in all_issues
            if i.verification_status in {VerificationStatus.UNVERIFIED, VerificationStatus.PENDING_REVIEW}
        ),
        "verified": sum(1 for i in all_issues if i.complaint_status == ComplaintStatus.VERIFIED),
        "in_progress": sum(1 for i in all_issues if i.complaint_status == ComplaintStatus.IN_PROGRESS),
        "resolved": sum(1 for i in all_issues if i.complaint_status == ComplaintStatus.RESOLVED),
        "rejected": sum(1 for i in all_issues if i.complaint_status == ComplaintStatus.REJECTED),
        "duplicate": sum(1 for i in all_issues if i.complaint_status == ComplaintStatus.DUPLICATE),
        "under_review": sum(1 for i in all_issues if i.complaint_status == ComplaintStatus.UNDER_REVIEW),
    }

    by_category: dict[str, int] = {}
    by_zone: dict[str, int] = {}
    for issue in all_issues:
        cat_label = issue.category.name_en if issue.category else "Unknown"
        by_category[cat_label] = by_category.get(cat_label, 0) + 1
        zone_label = issue.zone or "Unspecified"
        by_zone[zone_label] = by_zone.get(zone_label, 0) + 1

    return {
        "counts": counts,
        "category_distribution": [
            {"category": k, "count": v}
            for k, v in sorted(by_category.items(), key=lambda x: x[1], reverse=True)
        ],
        "zone_distribution": [
            {"zone": k, "count": v}
            for k, v in sorted(by_zone.items(), key=lambda x: x[1], reverse=True)
        ],
        "total_users": db.query(func.count(User.id)).scalar() or 0,
    }


def _csv_safe(value: object) -> str:
    """Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) on CSV export."""
    text = "" if value is None else str(value)
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{text}"
    return text


@router.get(
    "/reports/export",
    summary="Export filtered civic issues to CSV",
)
def export_issues_csv(
    category_slug: Optional[str] = Query(default=None, alias="category"),
    complaint_status: Optional[ComplaintStatus] = Query(default=None, alias="status"),
    severity_level: Optional[SeverityLevel] = Query(default=None, alias="severity"),
    zone: Optional[str] = Query(default=None),
    date_from: Optional[date] = Query(default=None),
    date_to: Optional[date] = Query(default=None),
    admin: User = Depends(require_role("administrator")),
    db: Session = Depends(get_db),
):
    query = db.query(CivicIssue).options(joinedload(CivicIssue.category))
    if category_slug:
        query = query.join(IssueCategory).filter(IssueCategory.slug == category_slug.lower())
    if complaint_status:
        query = query.filter(CivicIssue.complaint_status == complaint_status)
    if severity_level:
        query = query.filter(CivicIssue.severity_level == severity_level)
    if zone and zone.strip():
        query = query.filter(CivicIssue.zone.ilike(f"%{zone.strip()}%"))
    if date_from:
        query = query.filter(
            CivicIssue.created_at >= datetime.combine(date_from, time.min, tzinfo=timezone.utc)
        )
    if date_to:
        query = query.filter(
            CivicIssue.created_at <= datetime.combine(date_to, time.max, tzinfo=timezone.utc)
        )

    rows = query.order_by(CivicIssue.created_at.desc()).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "tracking_code",
        "title",
        "category",
        "zone",
        "ward",
        "address",
        "latitude",
        "longitude",
        "severity_level",
        "verification_status",
        "complaint_status",
        "ai_predicted_category",
        "ai_confidence_score",
        "created_at",
        "updated_at",
    ])
    for i in rows:
        writer.writerow([
            _csv_safe(i.tracking_code),
            _csv_safe(i.title),
            _csv_safe(i.category.name_en if i.category else ""),
            _csv_safe(i.zone or ""),
            _csv_safe(i.ward or ""),
            _csv_safe(i.address_text or ""),
            i.latitude,
            i.longitude,
            i.severity_level.value,
            i.verification_status.value,
            i.complaint_status.value,
            _csv_safe(i.ai_predicted_category or ""),
            i.ai_confidence_score if i.ai_confidence_score is not None else "",
            i.created_at.isoformat(),
            i.updated_at.isoformat(),
        ])

    db.add(
        AdministrativeAction(
            admin_id=admin.id,
            action_type="issues_csv_exported",
            target_type="report_export",
            target_id=admin.id,
            notes=f"Exported {len(rows)} filtered issues to CSV.",
            action_metadata={
                "category": category_slug,
                "status": complaint_status.value if complaint_status else None,
                "zone": zone,
                "row_count": len(rows),
            },
        )
    )
    db.commit()

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=civiclens-issues-report.csv"},
    )


@router.patch(
    "/issues/{issue_id}/ai-correction",
    response_model=IssueResponse,
    summary="Correct an issue's AI-predicted category or adjust severity with explanation",
)
def admin_correct_issue_prediction(
    issue_id: uuid.UUID,
    payload: AdminAICorrectionRequest,
    admin: User = Depends(require_role("administrator")),
    db: Session = Depends(get_db),
):
    issue = get_issue_with_relations(db, issue_id)
    changes: dict[str, object] = {}

    if payload.corrected_category_slug:
        cat = (
            db.query(IssueCategory)
            .filter(IssueCategory.slug == payload.corrected_category_slug.strip().lower())
            .first()
        )
        if not cat:
            raise AppError(
                message=f"Category '{payload.corrected_category_slug}' not found.",
                status_code=status.HTTP_400_BAD_REQUEST,
                code="INVALID_CATEGORY",
            )
        changes["old_category_id"] = str(issue.category_id)
        changes["new_category_slug"] = cat.slug
        issue.category_id = cat.id
        issue.ai_predicted_category = cat.slug

    if payload.adjusted_severity:
        changes["old_severity"] = issue.severity_level.value
        changes["new_severity"] = payload.adjusted_severity.value
        issue.severity_level = payload.adjusted_severity

    if not changes:
        raise AppError(
            message="Provide at least a corrected category or an adjusted severity.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="NO_CHANGES_PROVIDED",
        )

    issue.status_reason = payload.explanation.strip()
    db.add(
        AdministrativeAction(
            admin_id=admin.id,
            action_type="ai_prediction_corrected",
            target_type="civic_issue",
            target_id=issue.id,
            notes=payload.explanation.strip(),
            action_metadata=changes,
        )
    )
    db.commit()
    return serialize_issue(get_issue_with_relations(db, issue.id))


@router.get(
    "/issues",
    response_model=PaginatedResponse[IssueResponse],
    summary="List all civic issues with pagination, filtering, and sorting",
)
def admin_list_issues(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    city_code: Optional[str] = Query(default=None, max_length=10),
    category_slug: Optional[str] = Query(default=None, alias="category"),
    complaint_status: Optional[ComplaintStatus] = Query(default=None, alias="status"),
    severity_level: Optional[SeverityLevel] = Query(default=None, alias="severity"),
    search: Optional[str] = Query(default=None, max_length=120),
    sort_by: str = Query(
        default="created_at",
        pattern="^(created_at|updated_at|severity_level|complaint_status)$",
    ),
    sort_order: str = Query(default="desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
):
    items, total = list_issues(
        db,
        page=page,
        page_size=page_size,
        city_code=city_code,
        category_slug=category_slug,
        complaint_status=complaint_status,
        severity_level=severity_level,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
    )
    return PaginatedResponse(
        items=[serialize_issue(i) for i in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=max(math.ceil(total / page_size), 1),
    )


@router.patch(
    "/issues/{issue_id}/status",
    response_model=IssueResponse,
    summary="Transition an issue's status with audit log and citizen notification",
)
def admin_update_issue_status(
    issue_id: uuid.UUID,
    payload: IssueStatusUpdateRequest,
    admin: User = Depends(require_role("administrator")),
    db: Session = Depends(get_db),
):
    issue = transition_issue_status(db, issue_id, admin, payload)
    return serialize_issue(issue)


@router.post(
    "/issues/{issue_id}/ai-results",
    response_model=AIDetectionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Record an AI detection result for an issue",
)
def record_ai_detection(
    issue_id: uuid.UUID,
    payload: AIDetectionCreate,
    admin: User = Depends(require_role("administrator")),
    db: Session = Depends(get_db),
):
    issue = get_issue_with_relations(db, issue_id)
    result = AIDetectionResult(
        issue_id=issue.id,
        image_id=payload.image_id,
        model_version=payload.model_version,
        predicted_category=payload.predicted_category,
        confidence_score=payload.confidence_score,
        suggested_severity=payload.suggested_severity,
        bounding_boxes=payload.bounding_boxes,
        inference_ms=payload.inference_ms,
    )
    db.add(result)
    issue.ai_confidence_score = payload.confidence_score
    issue.ai_predicted_category = payload.predicted_category
    db.add(
        AdministrativeAction(
            admin_id=admin.id,
            action_type="ai_result_recorded",
            target_type="civic_issue",
            target_id=issue.id,
            notes=f"Model {payload.model_version} predicted {payload.predicted_category} ({payload.confidence_score:.2f})",
        )
    )
    db.commit()
    db.refresh(result)
    return result


@router.patch(
    "/ai-results/{result_id}/review",
    response_model=AIDetectionResponse,
    summary="Review, confirm, or override an AI detection result",
)
def review_ai_detection(
    result_id: uuid.UUID,
    payload: AIDetectionReviewRequest,
    admin: User = Depends(require_role("administrator")),
    db: Session = Depends(get_db),
):
    result = db.query(AIDetectionResult).filter(AIDetectionResult.id == result_id).first()
    if not result:
        raise AppError(
            message="AI detection result not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            code="AI_RESULT_NOT_FOUND",
        )
    result.reviewed_by_id = admin.id
    result.review_decision = payload.decision
    db.add(
        AdministrativeAction(
            admin_id=admin.id,
            action_type="ai_result_reviewed",
            target_type="ai_detection_result",
            target_id=result.id,
            notes=payload.notes,
            action_metadata={"decision": payload.decision},
        )
    )
    db.commit()
    db.refresh(result)
    return result


@router.get(
    "/users",
    response_model=List[UserResponse],
    summary="List platform users (Administrator only)",
)
def admin_list_users(db: Session = Depends(get_db)):
    users = (
        db.query(User)
        .options(
            joinedload(User.role)
            .joinedload(Role.permissions)
            .joinedload(RolePermission.permission)
        )
        .order_by(User.created_at.desc())
        .all()
    )
    return [serialize_user(u) for u in users]


@router.patch(
    "/users/{user_id}",
    response_model=UserResponse,
    summary="Update a user's role or active status",
)
def admin_update_user(
    user_id: uuid.UUID,
    payload: UpdateUserRoleRequest,
    admin: User = Depends(require_role("administrator")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise AppError(
            message="User not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            code="USER_NOT_FOUND",
        )
    role = db.query(Role).filter(Role.name == payload.role).first()
    if not role:
        raise AppError(
            message=f"Role '{payload.role}' not found.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="ROLE_NOT_FOUND",
        )

    user.role_id = role.id
    if payload.is_active is not None:
        user.is_active = payload.is_active
    if payload.assigned_zone is not None:
        user.assigned_zone = payload.assigned_zone

    db.add(
        AdministrativeAction(
            admin_id=admin.id,
            action_type="user_updated",
            target_type="user",
            target_id=user.id,
            action_metadata=payload.model_dump(exclude_unset=True),
        )
    )
    db.commit()

    hydrated = (
        db.query(User)
        .options(
            joinedload(User.role)
            .joinedload(Role.permissions)
            .joinedload(RolePermission.permission)
        )
        .filter(User.id == user_id)
        .first()
    )
    assert hydrated is not None
    return serialize_user(hydrated)


@router.get(
    "/audit-logs",
    response_model=List[AdministrativeActionResponse],
    summary="View recent administrative audit log entries",
)
def admin_audit_logs(
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    return (
        db.query(AdministrativeAction)
        .order_by(AdministrativeAction.created_at.desc())
        .limit(limit)
        .all()
    )
