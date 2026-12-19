import uuid
from typing import List

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.dependencies import get_current_user
from app.core.errors import AppError
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models import Notification, Role, RolePermission, User
from app.schemas.admin import NotificationResponse
from app.schemas.auth import (
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UpdateProfileRequest,
    UserResponse,
)
from app.schemas.common import MessageResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])


def serialize_user(user: User) -> UserResponse:
    permissions = sorted(
        {
            link.permission.code
            for link in (user.role.permissions if user.role else [])
            if link.permission
        }
    )
    return UserResponse(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        role=user.role.name if user.role else "citizen",
        permissions=permissions,
        city_code=user.city_code,
        assigned_zone=user.assigned_zone,
        is_active=user.is_active,
        created_at=user.created_at,
    )


def _load_user_by_email(db: Session, email: str) -> User | None:
    return (
        db.query(User)
        .options(
            joinedload(User.role)
            .joinedload(Role.permissions)
            .joinedload(RolePermission.permission)
        )
        .filter(User.email == email)
        .first()
    )


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new citizen account",
)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise AppError(
            message="An account with this email already exists.",
            status_code=status.HTTP_409_CONFLICT,
            code="EMAIL_ALREADY_EXISTS",
        )

    citizen_role = db.query(Role).filter(Role.name == "citizen").first()
    if not citizen_role:
        raise AppError(
            message="Default 'citizen' role is not seeded in the database.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            code="ROLE_NOT_SEEDED",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email,
        phone=payload.phone.strip() if payload.phone else None,
        password_hash=hash_password(payload.password),
        role_id=citizen_role.id,
        city_code=payload.city_code.upper(),
        assigned_zone=payload.assigned_zone,
        is_active=True,
    )
    db.add(user)
    db.commit()

    hydrated = _load_user_by_email(db, user.email)
    assert hydrated is not None
    settings = get_settings()
    token = create_access_token(
        subject=str(hydrated.id),
        role=hydrated.role.name,
    )
    response.set_cookie(
        key=settings.access_cookie_name,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=settings.access_token_expire_minutes * 60,
    )
    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.access_token_expire_minutes,
        user=serialize_user(hydrated),
    )


@router.post("/login", response_model=TokenResponse, summary="Authenticate and obtain JWT")
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    user = _load_user_by_email(db, payload.email)
    if not user or not verify_password(payload.password, user.password_hash):
        raise AppError(
            message="Invalid email or password.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_CREDENTIALS",
        )
    if not user.is_active:
        raise AppError(
            message="This account has been deactivated.",
            status_code=status.HTTP_403_FORBIDDEN,
            code="ACCOUNT_DISABLED",
        )

    settings = get_settings()
    token = create_access_token(subject=str(user.id), role=user.role.name)
    response.set_cookie(
        key=settings.access_cookie_name,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=settings.access_token_expire_minutes * 60,
    )
    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.access_token_expire_minutes,
        user=serialize_user(user),
    )


@router.post("/logout", response_model=MessageResponse, summary="Clear authentication cookie")
def logout(response: Response):
    settings = get_settings()
    response.delete_cookie(key=settings.access_cookie_name)
    return MessageResponse(message="Logged out successfully.")


@router.get("/me", response_model=UserResponse, summary="Get current authenticated user")
def get_me(current_user: User = Depends(get_current_user)):
    return serialize_user(current_user)


@router.patch("/me", response_model=UserResponse, summary="Update current user profile")
def update_me(
    payload: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    updates = payload.model_dump(exclude_unset=True)
    if "full_name" in updates and updates["full_name"] is not None:
        current_user.full_name = updates["full_name"].strip()
    if "phone" in updates:
        current_user.phone = updates["phone"].strip() if updates["phone"] else None
    if "city_code" in updates and updates["city_code"] is not None:
        current_user.city_code = updates["city_code"].upper()
    if "assigned_zone" in updates:
        current_user.assigned_zone = (
            updates["assigned_zone"].strip() if updates["assigned_zone"] else None
        )
    db.commit()
    db.refresh(current_user)
    return serialize_user(current_user)


@router.get(
    "/notifications",
    response_model=List[NotificationResponse],
    summary="List notifications for the current user",
)
def list_my_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(100)
        .all()
    )


@router.patch(
    "/notifications/{notification_id}/read",
    response_model=NotificationResponse,
    summary="Mark one of the current user's notifications as read",
)
def mark_notification_read(
    notification_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = (
        db.query(Notification)
        .filter(Notification.id == notification_id)
        .first()
    )
    if not notif:
        raise AppError(
            message="Notification not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            code="NOTIFICATION_NOT_FOUND",
        )
    if notif.user_id != current_user.id:
        raise AppError(
            message="You cannot modify another user's notification.",
            status_code=status.HTTP_403_FORBIDDEN,
            code="FORBIDDEN",
        )
    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return notif
