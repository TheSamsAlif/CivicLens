import uuid
from typing import Callable, Optional

from fastapi import Depends, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models import Role, RolePermission, User

bearer_scheme = HTTPBearer(auto_error=False)


def _extract_token(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials],
) -> Optional[str]:
    if credentials and credentials.scheme.lower() == "bearer":
        return credentials.credentials
    settings = get_settings()
    return request.cookies.get(settings.access_cookie_name)


def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    token = _extract_token(request, credentials)
    if not token:
        raise AppError(
            message="Authentication credentials were not provided.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="UNAUTHORIZED",
        )
    try:
        payload = decode_access_token(token)
        user_id = uuid.UUID(str(payload["sub"]))
    except (JWTError, ValueError, KeyError):
        raise AppError(
            message="Invalid or expired access token.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_TOKEN",
        )

    user = (
        db.query(User)
        .options(
            joinedload(User.role)
            .joinedload(Role.permissions)
            .joinedload(RolePermission.permission)
        )
        .filter(User.id == user_id)
        .first()
    )
    if not user or not user.is_active:
        raise AppError(
            message="User account not found or inactive.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INACTIVE_USER",
        )
    return user


def require_role(*allowed_roles: str) -> Callable[[User], User]:
    normalized = {r.lower() for r in allowed_roles}

    def _checker(current_user: User = Depends(get_current_user)) -> User:
        role_name = current_user.role.name.lower() if current_user.role else ""
        if role_name not in normalized:
            raise AppError(
                message="You do not have permission to perform this action.",
                status_code=status.HTTP_403_FORBIDDEN,
                code="FORBIDDEN",
            )
        return current_user

    return _checker


def require_permission(permission_code: str) -> Callable[[User], User]:
    def _checker(current_user: User = Depends(get_current_user)) -> User:
        codes = {
            link.permission.code
            for link in (current_user.role.permissions if current_user.role else [])
            if link.permission
        }
        if permission_code not in codes:
            raise AppError(
                message=f"Missing required permission: {permission_code}",
                status_code=status.HTTP_403_FORBIDDEN,
                code="FORBIDDEN",
            )
        return current_user

    return _checker
