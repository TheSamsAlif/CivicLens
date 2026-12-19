from typing import List, Optional

from app.ai.schemas import DetectionBox, SeverityAnalysis
from app.models.entities import SeverityLevel

# Transparent, auditable risk weights per CivicLens category
CATEGORY_RISK_WEIGHTS = {
    "pothole": 0.65,
    "road_damage": 0.60,
    "waterlogging": 0.72,
    "broken_streetlight": 0.55,
    "garbage": 0.45,
    "unknown": 0.35,
}

REPORTER_SEVERITY_BONUS = {
    SeverityLevel.LOW: 0.0,
    SeverityLevel.MEDIUM: 0.08,
    SeverityLevel.HIGH: 0.16,
    SeverityLevel.CRITICAL: 0.24,
}


def estimate_severity(
    predicted_category: str,
    bounding_boxes: List[DetectionBox],
    reporter_severity: Optional[SeverityLevel] = None,
) -> SeverityAnalysis:
    """Compute a transparent heuristic severity estimate.

    YOLO detects object classes and bounding boxes; it does NOT measure physical
    hazard depth, traffic impact, or severity directly. This function exposes
    every numeric factor so administrators can audit and override the suggestion.
    """
    base_weight = CATEGORY_RISK_WEIGHTS.get(predicted_category, 0.35)
    max_area_ratio = max((b.area_ratio for b in bounding_boxes), default=0.0)
    count = len(bounding_boxes)

    # Frame coverage contribution (capped at 0.25)
    coverage_score = min(0.25, max_area_ratio * 0.9)
    # Multiple detections bonus (capped at 0.12)
    count_score = min(0.12, max(0, count - 1) * 0.04)
    # Optional citizen report context bonus
    reporter_bonus = REPORTER_SEVERITY_BONUS.get(reporter_severity, 0.0) if reporter_severity else 0.0

    raw_score = min(1.0, round(base_weight * 0.65 + coverage_score + count_score + reporter_bonus, 3))

    if raw_score >= 0.78:
        suggested = SeverityLevel.CRITICAL
    elif raw_score >= 0.58:
        suggested = SeverityLevel.HIGH
    elif raw_score >= 0.38:
        suggested = SeverityLevel.MEDIUM
    else:
        suggested = SeverityLevel.LOW

    return SeverityAnalysis(
        suggested_severity=suggested,
        score=raw_score,
        factors={
            "category_base_weight": base_weight,
            "weighted_base_contribution": round(base_weight * 0.65, 3),
            "max_box_area_ratio": round(max_area_ratio, 4),
            "coverage_contribution": round(coverage_score, 3),
            "detection_count": count,
            "count_contribution": round(count_score, 3),
            "reporter_severity_input": reporter_severity.value if reporter_severity else None,
            "reporter_bonus": reporter_bonus,
        },
    )
