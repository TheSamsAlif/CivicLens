import uuid
from typing import Optional

from sqlalchemy.orm import Session

from app.models import Notification


def create_notification(
    db: Session,
    user_id: uuid.UUID,
    notification_type: str,
    title: str,
    body: str,
    issue_id: Optional[uuid.UUID] = None,
) -> Notification:
    notif = Notification(
        user_id=user_id,
        issue_id=issue_id,
        notification_type=notification_type,
        title=title[:160],
        body=body,
        is_read=False,
    )
    db.add(notif)
    return notif
