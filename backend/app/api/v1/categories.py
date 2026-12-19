import uuid
from typing import List

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import require_role
from app.core.errors import AppError
from app.db.session import get_db
from app.models import AdministrativeAction, IssueCategory, User
from app.schemas.categories import CategoryCreate, CategoryResponse, CategoryUpdate

router = APIRouter(prefix="/categories", tags=["Issue Categories"])


@router.get("", response_model=List[CategoryResponse], summary="List issue categories")
def list_categories(
    include_inactive: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    query = db.query(IssueCategory)
    if not include_inactive:
        query = query.filter(IssueCategory.is_active.is_(True))
    return query.order_by(IssueCategory.name_en.asc()).all()


@router.post(
    "",
    response_model=CategoryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new issue category (Administrator only)",
)
def create_category(
    payload: CategoryCreate,
    admin: User = Depends(require_role("administrator")),
    db: Session = Depends(get_db),
):
    existing = db.query(IssueCategory).filter(IssueCategory.slug == payload.slug).first()
    if existing:
        raise AppError(
            message=f"Category with slug '{payload.slug}' already exists.",
            status_code=status.HTTP_409_CONFLICT,
            code="CATEGORY_EXISTS",
        )
    category = IssueCategory(**payload.model_dump())
    db.add(category)
    db.flush()
    db.add(
        AdministrativeAction(
            admin_id=admin.id,
            action_type="category_created",
            target_type="issue_category",
            target_id=category.id,
            notes=f"Created category '{category.slug}'",
        )
    )
    db.commit()
    db.refresh(category)
    return category


@router.patch(
    "/{category_id}",
    response_model=CategoryResponse,
    summary="Update an issue category (Administrator only)",
)
def update_category(
    category_id: uuid.UUID,
    payload: CategoryUpdate,
    admin: User = Depends(require_role("administrator")),
    db: Session = Depends(get_db),
):
    category = db.query(IssueCategory).filter(IssueCategory.id == category_id).first()
    if not category:
        raise AppError(
            message="Issue category not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            code="CATEGORY_NOT_FOUND",
        )
    updates = payload.model_dump(exclude_unset=True)
    for key, value in updates.items():
        setattr(category, key, value)
    db.add(
        AdministrativeAction(
            admin_id=admin.id,
            action_type="category_updated",
            target_type="issue_category",
            target_id=category.id,
            action_metadata=updates,
        )
    )
    db.commit()
    db.refresh(category)
    return category
