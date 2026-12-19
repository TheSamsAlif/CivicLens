from typing import Dict, List

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.logging import configure_logging, get_logger
from app.core.security import hash_password
from app.models import IssueCategory, Permission, Role, RolePermission, User

logger = get_logger("seed")

_INSECURE_PASSWORDS = {
    "admin",
    "admin123",
    "password",
    "password123",
    "changeme",
    "change_me",
    "12345678",
}

DEFAULT_PERMISSIONS: List[tuple[str, str]] = [
    ("issues:create", "Submit new civic issues"),
    ("issues:read_own", "View own submitted civic issues"),
    ("issues:read_all", "View all civic issues across zones"),
    ("issues:update_own", "Update own submitted civic issues while editable"),
    ("issues:update_status", "Transition issue workflow status and verify reports"),
    ("issues:delete_any", "Delete or archive any civic issue"),
    ("categories:manage", "Create, update, or deactivate issue categories"),
    ("users:manage", "View and update user accounts and roles"),
    ("ai:review", "Review, confirm, or override AI detection outputs"),
    ("audit:read", "View administrative audit logs"),
]

ROLE_PERMISSION_MAP: Dict[str, List[str]] = {
    "citizen": [
        "issues:create",
        "issues:read_own",
        "issues:update_own",
    ],
    "administrator": [
        "issues:create",
        "issues:read_own",
        "issues:read_all",
        "issues:update_own",
        "issues:update_status",
        "issues:delete_any",
        "categories:manage",
        "users:manage",
        "ai:review",
        "audit:read",
    ],
}

DEFAULT_CATEGORIES = [
    {
        "slug": "pothole",
        "name_en": "Potholes and Road Damage",
        "name_bn": "রাস্তার গর্ত ও ক্ষতি",
        "description": "Cracks, sunken asphalt, open manholes, and hazardous road surfaces.",
        "default_sla_hours": 48,
    },
    {
        "slug": "garbage",
        "name_en": "Garbage Accumulation",
        "name_bn": "আবর্জনা জমে থাকা",
        "description": "Overflowing bins, uncollected waste piles, and illegal dumping spots.",
        "default_sla_hours": 24,
    },
    {
        "slug": "waterlogging",
        "name_en": "Waterlogging",
        "name_bn": "জলাবদ্ধতা",
        "description": "Blocked drains, standing monsoon water, and flooded intersections.",
        "default_sla_hours": 18,
    },
    {
        "slug": "streetlight",
        "name_en": "Broken Streetlights",
        "name_bn": "নষ্ট স্ট্রিটলাইট",
        "description": "Unlit road segments, flickering LED poles, and damaged lamp wiring.",
        "default_sla_hours": 36,
    },
    {
        "slug": "traffic",
        "name_en": "Traffic Obstruction",
        "name_bn": "যান চলাচলে বাধা",
        "description": "Illegal parking bottlenecks, construction debris, and blocked footpaths.",
        "default_sla_hours": 12,
    },
]


def _validate_bootstrap_admin(email: str, password: str, app_env: str) -> None:
    if not email and not password:
        return
    if not email or not password:
        raise ValueError(
            "Both BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD must be provided together."
        )
    if "@" not in email:
        raise ValueError("BOOTSTRAP_ADMIN_EMAIL must be a valid email address.")
    if app_env.lower() == "production":
        if len(password) < 12 or password.strip().lower() in _INSECURE_PASSWORDS:
            raise ValueError(
                "BOOTSTRAP_ADMIN_PASSWORD is too weak for production (min 12 chars, non-default)."
            )


def seed_database(db: Session) -> Dict[str, int]:
    """Idempotently seed roles, permissions, default categories, and optional bootstrap admin.

    - Never duplicates rows.
    - Never overwrites an existing administrator's password.
    - Rejects weak/default bootstrap admin passwords in production.
    """
    summary = {
        "permissions_added": 0,
        "roles_added": 0,
        "role_permissions_added": 0,
        "categories_added": 0,
        "admin_created": 0,
    }

    perm_by_code: Dict[str, Permission] = {}
    for code, desc in DEFAULT_PERMISSIONS:
        perm = db.query(Permission).filter(Permission.code == code).first()
        if not perm:
            perm = Permission(code=code, description=desc)
            db.add(perm)
            db.flush()
            summary["permissions_added"] += 1
        perm_by_code[code] = perm

    role_by_name: Dict[str, Role] = {}
    for role_name, perm_codes in ROLE_PERMISSION_MAP.items():
        role = db.query(Role).filter(Role.name == role_name).first()
        if not role:
            role = Role(
                name=role_name,
                description=f"CivicLens {role_name.capitalize()} role",
            )
            db.add(role)
            db.flush()
            summary["roles_added"] += 1
        role_by_name[role_name] = role

        existing_links = {
            link.permission_id
            for link in db.query(RolePermission).filter(RolePermission.role_id == role.id).all()
        }
        for code in perm_codes:
            perm = perm_by_code[code]
            if perm.id not in existing_links:
                db.add(RolePermission(role_id=role.id, permission_id=perm.id))
                summary["role_permissions_added"] += 1

    for cat_data in DEFAULT_CATEGORIES:
        existing_cat = (
            db.query(IssueCategory).filter(IssueCategory.slug == cat_data["slug"]).first()
        )
        if not existing_cat:
            db.add(IssueCategory(**cat_data))
            summary["categories_added"] += 1

    settings = get_settings()
    admin_email = settings.bootstrap_admin_email.strip().lower()
    admin_password = settings.bootstrap_admin_password
    _validate_bootstrap_admin(admin_email, admin_password, settings.app_env)

    if admin_email and admin_password:
        existing_admin = db.query(User).filter(User.email == admin_email).first()
        if not existing_admin:
            db.add(
                User(
                    full_name="CivicLens Administrator",
                    email=admin_email,
                    password_hash=hash_password(admin_password),
                    role_id=role_by_name["administrator"].id,
                    city_code="DAC",
                    assigned_zone="All Zones",
                    is_active=True,
                )
            )
            summary["admin_created"] = 1

    db.commit()
    logger.info("database_seed_completed", extra={"context": summary})
    return summary


if __name__ == "__main__":
    configure_logging()
    from app.db.session import get_session_factory

    SessionLocal = get_session_factory()
    with SessionLocal() as session:
        result = seed_database(session)
        print(f"CivicLens seed completed: {result}")
