import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.core.dependencies import get_current_user, require_role
from app.db.session import get_db
from app.intelligence.assistant import answer_assistant_query
from app.intelligence.duplicates import detect_duplicate_candidates
from app.intelligence.insights import generate_city_insights
from app.intelligence.priority import compute_priority_score
from app.models import CivicIssue, User
from app.services.issue_service import get_issue_with_relations

router = APIRouter(prefix="/intelligence", tags=["Advanced Intelligence"])


class AssistantChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    language: Optional[str] = Field(default=None, pattern="^(en|bn)$")


@router.get(
    "/issues/{issue_id}/duplicates",
    summary="Find potential duplicate reports for admin review (never auto-merges)",
)
def get_duplicate_candidates(
    issue_id: uuid.UUID,
    radius_meters: float = Query(default=250.0, ge=10.0, le=5000.0),
    time_window_days: int = Query(default=14, ge=1, le=365),
    min_score: float = Query(default=0.45, ge=0.0, le=1.0),
    _admin: User = Depends(require_role("administrator")),
    db: Session = Depends(get_db),
):
    issue = get_issue_with_relations(db, issue_id)
    return detect_duplicate_candidates(
        db=db,
        target_issue=issue,
        radius_meters=radius_meters,
        time_window_days=time_window_days,
        min_score=min_score,
    )


@router.get(
    "/issues/{issue_id}/priority",
    summary="Calculate explainable decision-support priority score for an issue",
)
def get_issue_priority(
    issue_id: uuid.UUID,
    _admin: User = Depends(require_role("administrator")),
    db: Session = Depends(get_db),
):
    issue = get_issue_with_relations(db, issue_id)
    return compute_priority_score(db, issue)


@router.get(
    "/priorities",
    summary="Rank active civic issues by explainable priority score",
)
def list_prioritized_issues(
    limit: int = Query(default=25, ge=1, le=100),
    _admin: User = Depends(require_role("administrator")),
    db: Session = Depends(get_db),
):
    issues = (
        db.query(CivicIssue)
        .options(joinedload(CivicIssue.category))
        .limit(limit)
        .all()
    )
    scored = [compute_priority_score(db, i) for i in issues]
    scored.sort(key=lambda s: s["priority_score"], reverse=True)
    return {
        "items": scored,
        "count": len(scored),
        "disclaimer": (
            "Priority scores are decision-support estimates only, not official emergency assessments."
        ),
    }


@router.post(
    "/assistant/chat",
    summary="Bilingual Bangla & English CivicLens documentation assistant",
)
def assistant_chat(
    payload: AssistantChatRequest,
    _user: User = Depends(get_current_user),
):
    return answer_assistant_query(
        message=payload.message,
        preferred_language=payload.language,
    )


@router.get(
    "/insights",
    summary="Generate real database-backed city insights summary",
)
def city_insights(
    _admin: User = Depends(require_role("administrator")),
    db: Session = Depends(get_db),
):
    return generate_city_insights(db)
