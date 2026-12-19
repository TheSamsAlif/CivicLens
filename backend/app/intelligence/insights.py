from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from sqlalchemy.orm import Session, joinedload

from app.models import CivicIssue, ComplaintStatus


def _ensure_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def generate_city_insights(db: Session) -> Dict[str, Any]:
    """Generate analytical summaries strictly from real stored database records.

    Never invents statistics, government decisions, or causal claims.
    """
    issues: List[CivicIssue] = (
        db.query(CivicIssue)
        .options(joinedload(CivicIssue.category), joinedload(CivicIssue.status_history))
        .all()
    )

    total = len(issues)
    now = datetime.now(timezone.utc)
    week_ago = now - timedelta(days=7)
    two_weeks_ago = now - timedelta(days=14)

    category_counts: Dict[str, int] = {}
    zone_counts: Dict[str, int] = {}
    last_7_days = 0
    prior_7_days = 0
    triage_hours_samples: List[float] = []

    for issue in issues:
        cat_name = issue.category.name_en if issue.category else "Unknown"
        category_counts[cat_name] = category_counts.get(cat_name, 0) + 1

        zone_name = issue.zone or "Unspecified"
        zone_counts[zone_name] = zone_counts.get(zone_name, 0) + 1

        created = _ensure_utc(issue.created_at)
        if created >= week_ago:
            last_7_days += 1
        elif created >= two_weeks_ago:
            prior_7_days += 1

        # Calculate real processing time to first admin status transition
        admin_transitions = [
            h
            for h in issue.status_history
            if h.to_status
            in {
                ComplaintStatus.UNDER_REVIEW,
                ComplaintStatus.VERIFIED,
                ComplaintStatus.IN_PROGRESS,
                ComplaintStatus.RESOLVED,
                ComplaintStatus.REJECTED,
                ComplaintStatus.DUPLICATE,
            }
        ]
        if admin_transitions:
            first_ts = min(_ensure_utc(h.created_at) for h in admin_transitions)
            hours = max(0.0, (first_ts - created).total_seconds() / 3600.0)
            triage_hours_samples.append(hours)

    top_categories = [
        {"category": k, "count": v, "share_percent": round((v / total) * 100, 1) if total else 0.0}
        for k, v in sorted(category_counts.items(), key=lambda x: x[1], reverse=True)
    ]
    top_zones = [
        {"zone": k, "count": v, "share_percent": round((v / total) * 100, 1) if total else 0.0}
        for k, v in sorted(zone_counts.items(), key=lambda x: x[1], reverse=True)
    ]

    if prior_7_days > 0:
        volume_change_pct = round(((last_7_days - prior_7_days) / prior_7_days) * 100, 1)
    else:
        volume_change_pct = None

    avg_processing_hours = (
        round(sum(triage_hours_samples) / len(triage_hours_samples), 2)
        if triage_hours_samples
        else None
    )

    return {
        "total_records_analyzed": total,
        "generated_at": now.isoformat(),
        "top_categories": top_categories,
        "geographic_distribution": top_zones,
        "volume_comparison": {
            "last_7_days": last_7_days,
            "prior_7_days": prior_7_days,
            "percent_change": volume_change_pct,
            "note": (
                "Insufficient prior-week baseline to compute percentage change."
                if volume_change_pct is None
                else "Observed reporting volume change between consecutive 7-day windows."
            ),
        },
        "processing_time": {
            "average_hours_to_first_admin_action": avg_processing_hours,
            "sample_size": len(triage_hours_samples),
            "note": (
                "Calculated from actual status history entries."
                if avg_processing_hours is not None
                else "Not enough reviewed issues yet to estimate administrative processing time."
            ),
        },
        "disclaimer": (
            "Insights summarize recorded database submissions only. "
            "Report counts reflect reporting activity and do not prove causation or official city conditions."
        ),
    }
