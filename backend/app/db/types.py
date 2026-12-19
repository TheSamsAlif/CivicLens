import json
import uuid
from typing import Any, Optional

from geoalchemy2 import Geometry
from sqlalchemy import String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID as PGUUID
from sqlalchemy.types import TypeDecorator


class GUID(TypeDecorator):
    """Platform-independent UUID type: native PostgreSQL UUID, CHAR(36) on SQLite."""

    impl = String(36)
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect is not None and dialect.name == "postgresql":
            return dialect.type_descriptor(PGUUID(as_uuid=True))
        return dialect.type_descriptor(String(36)) if dialect is not None else String(36)

    def process_bind_param(self, value: Any, dialect):
        if value is None:
            return value
        if not isinstance(value, uuid.UUID):
            value = uuid.UUID(str(value))
        return value if dialect.name == "postgresql" else str(value)

    def process_result_value(self, value: Any, _dialect):
        if value is None:
            return value
        return value if isinstance(value, uuid.UUID) else uuid.UUID(str(value))


class PortableJSON(TypeDecorator):
    """JSONB on PostgreSQL, serialized JSON TEXT on SQLite."""

    impl = Text
    cache_ok = True
    spatial_index = False

    def load_dialect_impl(self, dialect):
        if dialect is not None and dialect.name == "postgresql":
            return dialect.type_descriptor(JSONB)
        return dialect.type_descriptor(Text) if dialect is not None else Text()

    def process_bind_param(self, value: Any, dialect):
        if value is None:
            return value
        return value if dialect.name == "postgresql" else json.dumps(value)

    def process_result_value(self, value: Any, dialect):
        if value is None:
            return value
        if dialect.name == "postgresql":
            return value
        return json.loads(value) if isinstance(value, str) else value


class GeoPoint4326(TypeDecorator):
    """PostGIS Geometry(POINT, srid=4326) on PostgreSQL, WKT TEXT on SQLite.

    Stores WKT strings of the form 'POINT(lng lat)' when accessed in Python so
    spatial inserts work cleanly with both PostGIS and test SQLite databases.
    """

    impl = Text
    cache_ok = True
    spatial_index = False

    def load_dialect_impl(self, dialect):
        if dialect is not None and dialect.name == "postgresql":
            return dialect.type_descriptor(
                Geometry(geometry_type="POINT", srid=4326, spatial_index=False)
            )
        return dialect.type_descriptor(Text) if dialect is not None else Text()

    def process_bind_param(self, value: Optional[str], dialect):
        if value is None:
            return None
        if dialect.name == "postgresql":
            return f"SRID=4326;{value}" if not str(value).startswith("SRID=") else value
        return str(value)

    def process_result_value(self, value: Any, _dialect):
        if value is None:
            return None
        return str(value)
