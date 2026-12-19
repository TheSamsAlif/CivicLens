import contextvars
import json
import logging
import sys
from datetime import datetime, timezone
from typing import Any, Dict

request_id_ctx: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")

_REDACTED_KEYS = {
    "password",
    "password_hash",
    "token",
    "access_token",
    "refresh_token",
    "authorization",
    "cookie",
    "set-cookie",
    "secret",
    "secret_key",
    "api_key",
    "access_key",
    "s3_access_key_id",
    "s3_secret_access_key",
    "email",
    "phone",
}


def redact_mapping(data: Dict[str, Any]) -> Dict[str, Any]:
    """Recursively mask sensitive keys before emitting structured logs."""
    cleaned: Dict[str, Any] = {}
    for key, value in data.items():
        if str(key).lower() in _REDACTED_KEYS:
            cleaned[key] = "[REDACTED]"
        elif isinstance(value, dict):
            cleaned[key] = redact_mapping(value)
        else:
            cleaned[key] = value
    return cleaned


class StructuredJSONFormatter(logging.Formatter):
    """Emit single-line JSON logs with timestamp, severity, request_id, and safe context."""

    def format(self, record: logging.LogRecord) -> str:
        payload: Dict[str, Any] = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "request_id": request_id_ctx.get(),
            "message": record.getMessage(),
        }
        extra_context = getattr(record, "context", None)
        if isinstance(extra_context, dict):
            payload["context"] = redact_mapping(extra_context)
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, default=str)


def configure_logging(level: str = "INFO") -> None:
    root = logging.getLogger("civiclens")
    root.setLevel(getattr(logging, level.upper(), logging.INFO))
    if not any(isinstance(h.formatter, StructuredJSONFormatter) for h in root.handlers):
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(StructuredJSONFormatter())
        root.handlers.clear()
        root.addHandler(handler)
    root.propagate = False


def get_logger(name: str = "civiclens") -> logging.Logger:
    return logging.getLogger(name if name.startswith("civiclens") else f"civiclens.{name}")
