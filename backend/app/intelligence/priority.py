from datetime import datetime, timezone
from typing import Any, Dict

from sqlalchemy.orm import Session

from app.intelligence.duplicates import _haversine_meters
from app.models import CivicIssue, ComplaintStatus, SeverityLevel

# Transparent, documented Priority Score formula (max = 100 points):
#   Priority = CategoryWeight (0-25)
#            + SeverityScore  (0-30)
#            + RelatedReports (0-20)
#            + AgeUnresolved  (0-15)
#            + GeoContext     (0-10)
CATEGORY_WEIGHTS = {
    "waterlogging": 24,
    "pothole": 22,
    "traffic": 20,
    "broken_streetlight": 18,
    "streetlight": 18,
    "garbage": 16,
}

SEVERITY_SCORES = {
    SeverityLevel.LOW: 8,
    SeverityLevel.MEDIUM: 16,
    SeverityLevel.HIGH: 24,
    SeverityLevel.CRITICAL: 30,
}

# Known high-footfall Dhaka hub zones (illustrative geographic context weight)
HIGH_FOOTFALL_KEYWORDS = ("mirpur 10", "farmgate", "motijheel", "dhanmondi 27", "gulshan", "uttara")


def compute_priority_score(
    db: Session,
    issue: CivicIssue,
    related_radius_meters: float = 300.0,
) -> Dict[str, Any]:
    """Compute an explainable 0-100 decision-support priority score."""
    cat_slug = issue.category.slug if issue.category else "unknown"
    cat_pts = CATEGORY_WEIGHTS.get(cat_slug, 15)
    sev_pts = SEVERITY_SCORES.get(issue.severity_level, 16)

    # Count nearby reports in same category (excluding self)
    others = db.query(CivicIssue).filter(CivicIssue.id != issue.id).all()
    related_count = 0
    for other in others:
        dist = _haversine_meters(issue.latitude, issue.longitude, other.latitude, other.longitude)
        if dist <= related_radius_meters:
            related_count += 1
    related_pts = min(20, related_count * 5)

    # Age of unresolved report (capped at 15 pts over 15+ days)
    created = issue.created_at
    if created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)
    if issue.complaint_status == ComplaintStatus.RESOLVED:
        age_days = 0.0
        age_pts = 0
    else:
        age_days = max(0.0, (datetime.now(timezone.utc) - created).total_seconds() / 86400.0)
        age_pts = min(15, round(age_days, 1))

    # Geographic context bonus based on zone/address keywords
    context_text = f"{issue.zone or ''} {issue.address_text or ''}".lower()
    is_major_corridor = any(kw in context_text for kw in HIGH_FOOTFALL_KEYWORDS)
    geo_pts = 10 if is_major_corridor else 4

    total = min(100.0, round(cat_pts + sev_pts + related_pts + age_pts + geo_pts, 1))
    band = "critical" if total >= 80 else "high" if total >= 60 else "medium" if total >= 40 else "low"

    return {
        "issue_id": str(issue.id),
        "tracking_code": issue.tracking_code,
        "priority_score": total,
        "priority_band": band,
        "formula": (
            "CategoryWeight (0-25) + SeverityScore (0-30) + "
            "RelatedReportsBonus (0-20) + AgeUnresolved (0-15) + GeoContext (0-10)"
        ),
        "breakdown": {
            "category_weight": {"value": cat_pts, "max": 25, "category": cat_slug},
            "severity_score": {"value": sev_pts, "max": 30, "severity": issue.severity_level.value},
            "related_reports_bonus": {
                "value": related_pts,
                "max": 20,
                "nearby_count_within_300m": related_count,
            },
            "age_unresolved_score": {"value": age_pts, "max": 15, "age_days": round(age_days, 2)},
            "geo_context_bonus": {
                "value": geo_pts,
                "max": 10,
                "major_corridor_match": is_major_corridor,
            },
        },
        "disclaimer": (
            "Decision-support estimate only — NOT an official emergency assessment. "
            "Final dispatch priority rests with authorized city officers."
        ),
    }
