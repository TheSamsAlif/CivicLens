from datetime import date, datetime, time, timezone
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.db.session import get_db
from app.models import (
    CivicIssue,
    ComplaintStatus,
    IssueCategory,
    SeverityLevel,
    VerificationStatus,
)

router = APIRouter(prefix="/geo", tags=["Geospatial & Heatmap"])


def _apply_common_filters(
    query,
    category: Optional[str],
    status_filter: Optional[ComplaintStatus],
    severity: Optional[SeverityLevel],
    zone: Optional[str],
    date_from: Optional[date],
    date_to: Optional[date],
):
    if category:
        query = query.join(IssueCategory).filter(IssueCategory.slug == category.strip().lower())
    if status_filter:
        query = query.filter(CivicIssue.complaint_status == status_filter)
    if severity:
        query = query.filter(CivicIssue.severity_level == severity)
    if zone and zone.strip():
        query = query.filter(CivicIssue.zone.ilike(f"%{zone.strip()}%"))
    if date_from:
        start_dt = datetime.combine(date_from, time.min, tzinfo=timezone.utc)
        query = query.filter(CivicIssue.created_at >= start_dt)
    if date_to:
        end_dt = datetime.combine(date_to, time.max, tzinfo=timezone.utc)
        query = query.filter(CivicIssue.created_at <= end_dt)
    return query


@router.get("/markers", summary="Fetch sanitized civic issue markers for the city map")
def get_map_markers(
    category: Optional[str] = Query(default=None),
    status_filter: Optional[ComplaintStatus] = Query(default=None, alias="status"),
    severity: Optional[SeverityLevel] = Query(default=None),
    zone: Optional[str] = Query(default=None),
    date_from: Optional[date] = Query(default=None),
    date_to: Optional[date] = Query(default=None),
    limit: int = Query(default=500, ge=1, le=2000),
    db: Session = Depends(get_db),
):
    """Returns public-safe map markers from real database records.

    - Never exposes reporter email, phone, or private residential identity.
    - Rounds coordinates to 4 decimals (~11m) for public privacy protection.
    - Distinguishes records with missing/invalid coordinates.
    """
    query = db.query(CivicIssue).options(joinedload(CivicIssue.category))
    query = _apply_common_filters(
        query, category, status_filter, severity, zone, date_from, date_to
    )
    rows = query.order_by(CivicIssue.created_at.desc()).limit(limit).all()

    markers = []
    missing_gps_count = 0
    for issue in rows:
        has_valid_gps = (
            issue.latitude is not None
            and issue.longitude is not None
            and -90.0 <= issue.latitude <= 90.0
            and -180.0 <= issue.longitude <= 180.0
            and not (issue.latitude == 0.0 and issue.longitude == 0.0)
        )
        if not has_valid_gps:
            missing_gps_count += 1
            continue
        markers.append(
            {
                "id": str(issue.id),
                "tracking_code": issue.tracking_code,
                "title": issue.title,
                "category_slug": issue.category.slug if issue.category else "unknown",
                "category_name": issue.category.name_en if issue.category else "Unknown",
                "complaint_status": issue.complaint_status.value,
                "verification_status": issue.verification_status.value,
                "severity_level": issue.severity_level.value,
                "zone": issue.zone or "Unspecified",
                "ward": issue.ward,
                "latitude": round(float(issue.latitude), 4),
                "longitude": round(float(issue.longitude), 4),
                "created_at": issue.created_at.isoformat(),
            }
        )

    return {
        "markers": markers,
        "count": len(markers),
        "missing_gps_count": missing_gps_count,
        "attribution": "© OpenStreetMap contributors © CARTO",
        "privacy_note": "Public coordinates are rounded to ~11m precision; reporter identities are omitted.",
    }


@router.get("/heatmap", summary="Aggregate reported vs verified civic issue density")
def get_heatmap_data(
    mode: str = Query(default="reported", pattern="^(reported|verified)$"),
    category: Optional[str] = Query(default=None),
    zone: Optional[str] = Query(default=None),
    date_from: Optional[date] = Query(default=None),
    date_to: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(CivicIssue).options(joinedload(CivicIssue.category))
    query = _apply_common_filters(
        query, category, None, None, zone, date_from, date_to
    )
    if mode == "verified":
        query = query.filter(CivicIssue.verification_status == VerificationStatus.VERIFIED)

    rows = query.all()
    severity_weight = {
        SeverityLevel.LOW: 0.4,
        SeverityLevel.MEDIUM: 0.65,
        SeverityLevel.HIGH: 0.85,
        SeverityLevel.CRITICAL: 1.0,
    }

    points = []
    area_counts: Dict[str, int] = {}
    for issue in rows:
        if issue.latitude == 0.0 and issue.longitude == 0.0:
            continue
        area_key = issue.zone or "Unspecified"
        area_counts[area_key] = area_counts.get(area_key, 0) + 1
        points.append(
            {
                "latitude": round(float(issue.latitude), 4),
                "longitude": round(float(issue.longitude), 4),
                "weight": severity_weight.get(issue.severity_level, 0.6),
                "category_slug": issue.category.slug if issue.category else "unknown",
                "verification_status": issue.verification_status.value,
            }
        )

    area_summary = [
        {"zone": area, "count": cnt}
        for area, cnt in sorted(area_counts.items(), key=lambda item: item[1], reverse=True)
    ]

    return {
        "mode": mode,
        "points": points,
        "total_points": len(points),
        "area_summary": area_summary,
        "disclaimer": (
            "Density reflects submission volume only and does not prove an area is dangerous."
        ),
    }


@router.get("/zones", summary="List Dhaka zone counts present in the database")
def get_zone_summary(db: Session = Depends(get_db)):
    rows = (
        db.query(CivicIssue.zone, func.count(CivicIssue.id))
        .group_by(CivicIssue.zone)
        .all()
    )
    return [
        {"zone": zone or "Unspecified", "issue_count": count}
        for zone, count in sorted(rows, key=lambda r: r[1], reverse=True)
    ]
