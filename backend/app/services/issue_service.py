import math
import uuid
from datetime import datetime, timezone
from typing import List, Optional, Tuple

from fastapi import status
from sqlalchemy import asc, desc, func, or_, text
from sqlalchemy.orm import Session, joinedload

from app.core.errors import AppError
from app.models import (
    AdministrativeAction,
    CivicIssue,
    ComplaintStatus,
    IssueCategory,
    IssueStatusHistory,
    SeverityLevel,
    User,
    VerificationStatus,
)
from app.schemas.issues import (
    ALLOWED_STATUS_TRANSITIONS,
    IssueCreate,
    IssueOwnerUpdate,
    IssueResponse,
    IssueStatusUpdateRequest,
)
from app.services.notification_service import create_notification

SORT_COLUMNS = {
    "created_at": CivicIssue.created_at,
    "updated_at": CivicIssue.updated_at,
    "severity_level": CivicIssue.severity_level,
    "complaint_status": CivicIssue.complaint_status,
}


def make_wkt_point(longitude: float, latitude: float) -> str:
    return f"POINT({longitude} {latitude})"


def _haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    earth_r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * earth_r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _generate_tracking_code(city_code: str) -> str:
    year = datetime.now(timezone.utc).year
    suffix = uuid.uuid4().hex[:6].upper()
    return f"CL-{city_code.upper()}-{year}-{suffix}"


def serialize_issue(issue: CivicIssue) -> IssueResponse:
    return IssueResponse(
        id=issue.id,
        tracking_code=issue.tracking_code,
        reporter_id=issue.reporter_id,
        category_id=issue.category_id,
        category_slug=issue.category.slug if issue.category else None,
        category_name=issue.category.name_en if issue.category else None,
        city_code=issue.city_code,
        zone=issue.zone,
        ward=issue.ward,
        title=issue.title,
        description=issue.description,
        address_text=issue.address_text,
        image_reference=issue.image_reference,
        latitude=issue.latitude,
        longitude=issue.longitude,
        ai_confidence_score=issue.ai_confidence_score,
        ai_predicted_category=issue.ai_predicted_category,
        severity_level=issue.severity_level,
        verification_status=issue.verification_status,
        complaint_status=issue.complaint_status,
        status_reason=issue.status_reason,
        duplicate_of_issue_id=issue.duplicate_of_issue_id,
        created_at=issue.created_at,
        updated_at=issue.updated_at,
        images=issue.images,
        ai_results=issue.ai_results,
        status_history=issue.status_history,
    )


def get_issue_with_relations(db: Session, issue_id: uuid.UUID) -> CivicIssue:
    issue = (
        db.query(CivicIssue)
        .options(
            joinedload(CivicIssue.category),
            joinedload(CivicIssue.images),
            joinedload(CivicIssue.ai_results),
            joinedload(CivicIssue.status_history),
        )
        .filter(CivicIssue.id == issue_id)
        .first()
    )
    if not issue:
        raise AppError(
            message="Civic issue not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            code="ISSUE_NOT_FOUND",
        )
    return issue


def create_issue(db: Session, reporter: User, payload: IssueCreate) -> CivicIssue:
    category = (
        db.query(IssueCategory)
        .filter(
            IssueCategory.slug == payload.category_slug.strip().lower(),
            IssueCategory.is_active.is_(True),
        )
        .first()
    )
    if not category:
        raise AppError(
            message=f"Issue category '{payload.category_slug}' does not exist or is inactive.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_CATEGORY",
        )

    issue = CivicIssue(
        tracking_code=_generate_tracking_code(payload.city_code),
        reporter_id=reporter.id,
        category_id=category.id,
        city_code=payload.city_code.upper(),
        zone=payload.zone,
        ward=payload.ward,
        title=payload.title.strip(),
        description=payload.description.strip(),
        address_text=payload.address_text.strip() if payload.address_text else None,
        latitude=payload.latitude,
        longitude=payload.longitude,
        location=make_wkt_point(payload.longitude, payload.latitude),
        severity_level=payload.severity_level,
        verification_status=VerificationStatus.UNVERIFIED,
        complaint_status=ComplaintStatus.SUBMITTED,
    )
    db.add(issue)
    db.flush()

    db.add(
        IssueStatusHistory(
            issue_id=issue.id,
            changed_by_id=reporter.id,
            from_status=None,
            to_status=ComplaintStatus.SUBMITTED,
            reason="Initial citizen submission.",
        )
    )
    create_notification(
        db=db,
        user_id=reporter.id,
        issue_id=issue.id,
        notification_type="status_update",
        title="Report submitted",
        body=f"Your report {issue.tracking_code} has been submitted and queued for review.",
    )
    db.commit()
    return get_issue_with_relations(db, issue.id)


def update_issue_by_owner(
    db: Session,
    issue_id: uuid.UUID,
    current_user: User,
    payload: IssueOwnerUpdate,
) -> CivicIssue:
    issue = get_issue_with_relations(db, issue_id)
    role_name = current_user.role.name.lower() if current_user.role else ""

    if issue.reporter_id != current_user.id and role_name != "administrator":
        raise AppError(
            message="You cannot modify another user's civic issue report.",
            status_code=status.HTTP_403_FORBIDDEN,
            code="FORBIDDEN_NOT_OWNER",
        )

    if (
        issue.complaint_status not in {ComplaintStatus.SUBMITTED, ComplaintStatus.UNDER_REVIEW}
        and role_name != "administrator"
    ):
        raise AppError(
            message="Only issues in 'submitted' or 'under_review' status can be edited by the reporter.",
            status_code=status.HTTP_409_CONFLICT,
            code="ISSUE_NOT_EDITABLE",
        )

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(issue, field, value)

    if "latitude" in updates or "longitude" in updates:
        issue.location = make_wkt_point(issue.longitude, issue.latitude)

    db.commit()
    return get_issue_with_relations(db, issue.id)


def transition_issue_status(
    db: Session,
    issue_id: uuid.UUID,
    admin_user: User,
    payload: IssueStatusUpdateRequest,
) -> CivicIssue:
    issue = get_issue_with_relations(db, issue_id)
    previous_status = issue.complaint_status
    new_status = payload.new_status

    if new_status != previous_status:
        allowed = ALLOWED_STATUS_TRANSITIONS.get(previous_status, set())
        if new_status not in allowed:
            raise AppError(
                message=f"Invalid status transition from '{previous_status.value}' to '{new_status.value}'.",
                status_code=status.HTTP_409_CONFLICT,
                code="INVALID_STATUS_TRANSITION",
                details={"allowed_next": sorted(s.value for s in allowed)},
            )

    if new_status == ComplaintStatus.DUPLICATE:
        if payload.duplicate_of_issue_id == issue.id:
            raise AppError(
                message="An issue cannot be marked as a duplicate of itself.",
                status_code=status.HTTP_400_BAD_REQUEST,
                code="SELF_DUPLICATE",
            )
        target = (
            db.query(CivicIssue)
            .filter(CivicIssue.id == payload.duplicate_of_issue_id)
            .first()
        )
        if not target:
            raise AppError(
                message="Referenced primary issue for duplicate link was not found.",
                status_code=status.HTTP_404_NOT_FOUND,
                code="DUPLICATE_TARGET_NOT_FOUND",
            )
        issue.duplicate_of_issue_id = target.id

    issue.complaint_status = new_status
    if payload.reason:
        issue.status_reason = payload.reason.strip()
    if payload.severity_level:
        issue.severity_level = payload.severity_level

    if payload.verification_status:
        issue.verification_status = payload.verification_status
    elif new_status == ComplaintStatus.VERIFIED:
        issue.verification_status = VerificationStatus.VERIFIED
    elif new_status == ComplaintStatus.REJECTED:
        issue.verification_status = VerificationStatus.REJECTED
    elif new_status == ComplaintStatus.UNDER_REVIEW:
        issue.verification_status = VerificationStatus.PENDING_REVIEW

    db.add(
        IssueStatusHistory(
            issue_id=issue.id,
            changed_by_id=admin_user.id,
            from_status=previous_status,
            to_status=new_status,
            reason=payload.reason.strip() if payload.reason else None,
        )
    )
    db.add(
        AdministrativeAction(
            admin_id=admin_user.id,
            action_type="issue_status_transition",
            target_type="civic_issue",
            target_id=issue.id,
            notes=payload.reason,
            action_metadata={
                "from_status": previous_status.value,
                "to_status": new_status.value,
            },
        )
    )
    create_notification(
        db=db,
        user_id=issue.reporter_id,
        issue_id=issue.id,
        notification_type="status_update",
        title=f"Issue {issue.tracking_code} updated",
        body=f"Status changed from {previous_status.value} to {new_status.value}."
        + (f" Reason: {payload.reason.strip()}" if payload.reason else ""),
    )

    db.commit()
    return get_issue_with_relations(db, issue.id)


def list_issues(
    db: Session,
    *,
    page: int = 1,
    page_size: int = 20,
    reporter_id: Optional[uuid.UUID] = None,
    city_code: Optional[str] = None,
    category_slug: Optional[str] = None,
    complaint_status: Optional[ComplaintStatus] = None,
    severity_level: Optional[SeverityLevel] = None,
    search: Optional[str] = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
) -> Tuple[List[CivicIssue], int]:
    query = db.query(CivicIssue).options(
        joinedload(CivicIssue.category),
        joinedload(CivicIssue.images),
        joinedload(CivicIssue.ai_results),
        joinedload(CivicIssue.status_history),
    )

    if reporter_id:
        query = query.filter(CivicIssue.reporter_id == reporter_id)
    if city_code:
        query = query.filter(CivicIssue.city_code == city_code.upper())
    if category_slug:
        query = query.join(IssueCategory).filter(
            IssueCategory.slug == category_slug.strip().lower()
        )
    if complaint_status:
        query = query.filter(CivicIssue.complaint_status == complaint_status)
    if severity_level:
        query = query.filter(CivicIssue.severity_level == severity_level)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                CivicIssue.title.ilike(term),
                CivicIssue.tracking_code.ilike(term),
                CivicIssue.description.ilike(term),
                CivicIssue.address_text.ilike(term),
            )
        )

    total = query.count()
    col = SORT_COLUMNS.get(sort_by, CivicIssue.created_at)
    order_expr = asc(col) if sort_order.lower() == "asc" else desc(col)

    items = (
        query.order_by(order_expr)
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return items, total


def find_nearby_issues(
    db: Session,
    latitude: float,
    longitude: float,
    radius_meters: float = 500.0,
    limit: int = 50,
) -> List[CivicIssue]:
    """Use PostGIS ST_DWithin on PostgreSQL; accurate Haversine fallback on SQLite."""
    dialect_name = db.get_bind().dialect.name
    if dialect_name == "postgresql":
        ids_sql = text(
            """
            SELECT id FROM civic_issues
            WHERE location IS NOT NULL
              AND ST_DWithin(
                location::geography,
                ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography,
                :radius
              )
            ORDER BY ST_Distance(
                location::geography,
                ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography
            ) ASC
            LIMIT :limit
            """
        )
        rows = db.execute(
            ids_sql,
            {"lng": longitude, "lat": latitude, "radius": radius_meters, "limit": limit},
        ).fetchall()
        id_list = [r[0] for r in rows]
        if not id_list:
            return []
        issues = (
            db.query(CivicIssue)
            .options(joinedload(CivicIssue.category))
            .filter(CivicIssue.id.in_(id_list))
            .all()
        )
        order_map = {issue_id: idx for idx, issue_id in enumerate(id_list)}
        return sorted(issues, key=lambda i: order_map.get(i.id, 999999))

    # SQLite fallback for local automated testing without Postgres
    lat_delta = radius_meters / 111_000.0
    lng_delta = radius_meters / (111_000.0 * max(math.cos(math.radians(latitude)), 0.01))
    candidates = (
        db.query(CivicIssue)
        .options(joinedload(CivicIssue.category))
        .filter(
            CivicIssue.latitude.between(latitude - lat_delta, latitude + lat_delta),
            CivicIssue.longitude.between(longitude - lng_delta, longitude + lng_delta),
        )
        .all()
    )
    matched = [
        (issue, _haversine_meters(latitude, longitude, issue.latitude, issue.longitude))
        for issue in candidates
    ]
    matched = [(i, d) for i, d in matched if d <= radius_meters]
    matched.sort(key=lambda pair: pair[1])
    return [i for i, _ in matched[:limit]]
