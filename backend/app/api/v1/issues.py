import math
import uuid
from typing import List, Optional

from pathlib import Path
from fastapi import APIRouter, BackgroundTasks, Depends, File, Query, UploadFile, status
from fastapi.responses import RedirectResponse, Response
from sqlalchemy.orm import Session

from app.ai.service import run_ai_analysis_background
from app.core.config import get_settings

from app.core.dependencies import get_current_user, require_role
from app.core.errors import AppError
from app.db.session import get_db
from app.models import (
    AdministrativeAction,
    ComplaintStatus,
    SeverityLevel,
    UploadedImage,
    User,
)
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.issues import (
    IssueCreate,
    IssueOwnerUpdate,
    IssueResponse,
    UploadedImageResponse,
)
from app.services.issue_service import (
    create_issue,
    find_nearby_issues,
    get_issue_with_relations,
    list_issues,
    serialize_issue,
    update_issue_by_owner,
)
from app.services.storage_service import (
    delete_stored_image,
    get_signed_image_url,
    read_image_bytes,
    validate_and_store_image,
)

router = APIRouter(prefix="/issues", tags=["Civic Issues"])


@router.post(
    "",
    response_model=IssueResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit a new civic issue report",
)
def submit_issue(
    payload: IssueCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    issue = create_issue(db, current_user, payload)
    return serialize_issue(issue)


@router.get(
    "/my",
    response_model=PaginatedResponse[IssueResponse],
    summary="List civic issues submitted by the authenticated user",
)
def list_my_issues(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    complaint_status: Optional[ComplaintStatus] = Query(default=None, alias="status"),
    category_slug: Optional[str] = Query(default=None, alias="category"),
    severity_level: Optional[SeverityLevel] = Query(default=None, alias="severity"),
    search: Optional[str] = Query(default=None, max_length=120),
    sort_by: str = Query(default="created_at", pattern="^(created_at|updated_at|severity_level|complaint_status)$"),
    sort_order: str = Query(default="desc", pattern="^(asc|desc)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items, total = list_issues(
        db,
        page=page,
        page_size=page_size,
        reporter_id=current_user.id,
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


@router.get(
    "/nearby",
    response_model=List[IssueResponse],
    summary="Find nearby civic issues using PostGIS ST_DWithin",
)
def nearby_issues(
    latitude: float = Query(..., ge=-90.0, le=90.0),
    longitude: float = Query(..., ge=-180.0, le=180.0),
    radius_meters: float = Query(default=500.0, ge=10.0, le=10_000.0),
    limit: int = Query(default=50, ge=1, le=200),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    issues = find_nearby_issues(
        db,
        latitude=latitude,
        longitude=longitude,
        radius_meters=radius_meters,
        limit=limit,
    )
    return [serialize_issue(i) for i in issues]


@router.get(
    "/{issue_id}",
    response_model=IssueResponse,
    summary="Retrieve a civic issue by ID (reporter or administrator)",
)
def get_issue_detail(
    issue_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    issue = get_issue_with_relations(db, issue_id)
    role_name = current_user.role.name.lower() if current_user.role else ""
    if issue.reporter_id != current_user.id and role_name != "administrator":
        raise AppError(
            message="You do not have permission to view this issue report.",
            status_code=status.HTTP_403_FORBIDDEN,
            code="FORBIDDEN_NOT_OWNER",
        )
    return serialize_issue(issue)


@router.patch(
    "/{issue_id}",
    response_model=IssueResponse,
    summary="Update own civic issue while editable (or administrator)",
)
def edit_issue(
    issue_id: uuid.UUID,
    payload: IssueOwnerUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    issue = update_issue_by_owner(db, issue_id, current_user, payload)
    return serialize_issue(issue)


@router.post(
    "/{issue_id}/images",
    response_model=UploadedImageResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a validated photo attachment for an issue",
)
async def upload_issue_image(
    issue_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    issue = get_issue_with_relations(db, issue_id)
    role_name = current_user.role.name.lower() if current_user.role else ""
    if issue.reporter_id != current_user.id and role_name != "administrator":
        raise AppError(
            message="You cannot upload images to another user's issue report.",
            status_code=status.HTTP_403_FORBIDDEN,
            code="FORBIDDEN_NOT_OWNER",
        )

    (
        original_filename,
        storage_key,
        mime_type,
        file_size_bytes,
        sha256_hex,
        width_px,
        height_px,
    ) = await validate_and_store_image(file, issue.id)

    uploaded = UploadedImage(
        issue_id=issue.id,
        uploader_id=current_user.id,
        original_filename=original_filename,
        storage_key=storage_key,
        mime_type=mime_type,
        file_size_bytes=file_size_bytes,
        sha256_hash=sha256_hex,
        width_px=width_px,
        height_px=height_px,
    )
    db.add(uploaded)
    if not issue.image_reference:
        issue.image_reference = storage_key
    db.commit()
    db.refresh(uploaded)

    # Queue AI image detection asynchronously so upload returns immediately
    if get_settings().ai_auto_run_on_upload:
        background_tasks.add_task(run_ai_analysis_background, issue.id, uploaded.id)

    return uploaded


@router.get(
    "/{issue_id}/images/{image_id}",
    summary="Download an uploaded issue image (reporter or administrator only)",
)
def get_issue_image(
    issue_id: uuid.UUID,
    image_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    issue = get_issue_with_relations(db, issue_id)
    role_name = current_user.role.name.lower() if current_user.role else ""
    if issue.reporter_id != current_user.id and role_name != "administrator":
        raise AppError(
            message="You do not have permission to view this image.",
            status_code=status.HTTP_403_FORBIDDEN,
            code="FORBIDDEN_NOT_OWNER",
        )
    image = (
        db.query(UploadedImage)
        .filter(UploadedImage.id == image_id, UploadedImage.issue_id == issue.id)
        .first()
    )
    if not image:
        raise AppError(
            message="Image attachment not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            code="IMAGE_NOT_FOUND",
        )
    signed_url = get_signed_image_url(image.storage_key)
    if signed_url:
        return RedirectResponse(url=signed_url, status_code=status.HTTP_307_TEMPORARY_REDIRECT)
    data = read_image_bytes(image.storage_key)
    return Response(content=data, media_type=image.mime_type)


@router.delete(
    "/{issue_id}",
    response_model=MessageResponse,
    summary="Delete a civic issue (Administrator only)",
)
def delete_issue(
    issue_id: uuid.UUID,
    admin: User = Depends(require_role("administrator")),
    db: Session = Depends(get_db),
):
    issue = get_issue_with_relations(db, issue_id)
    tracking_code = issue.tracking_code
    storage_keys = [img.storage_key for img in issue.images]
    db.add(
        AdministrativeAction(
            admin_id=admin.id,
            action_type="issue_deleted",
            target_type="civic_issue",
            target_id=issue.id,
            notes=f"Deleted issue {tracking_code}",
        )
    )
    db.delete(issue)
    db.commit()
    for key in storage_keys:
        delete_stored_image(key)
    return MessageResponse(message=f"Issue {tracking_code} deleted.")
