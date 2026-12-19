"""Add structured AI inference metadata fields to ai_detection_results.

Revision ID: 0002_ai_inference_fields
Revises: 0001_initial_schema
Create Date: 2026-12-19
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from app.db.types import PortableJSON

revision: str = "0002_ai_inference_fields"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_TABLE_NAME = "ai_detection_results"
_INDEX_NAME = "ix_ai_detection_results_inference_status"

_NEW_COLUMNS = (
    ("model_name", sa.Column("model_name", sa.String(length=80), nullable=False, server_default="unconfigured")),
    ("inference_status", sa.Column("inference_status", sa.String(length=40), nullable=False, server_default="completed")),
    ("confidence_tier", sa.Column("confidence_tier", sa.String(length=24), nullable=False, server_default="uncertain")),
    ("severity_breakdown", sa.Column("severity_breakdown", PortableJSON(), nullable=True)),
    ("error_message", sa.Column("error_message", sa.Text(), nullable=True)),
)


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_columns = {col["name"] for col in inspector.get_columns(_TABLE_NAME)}
    existing_indexes = {idx["name"] for idx in inspector.get_indexes(_TABLE_NAME)}

    for col_name, column in _NEW_COLUMNS:
        if col_name not in existing_columns:
            op.add_column(_TABLE_NAME, column)

    if _INDEX_NAME not in existing_indexes:
        op.create_index(_INDEX_NAME, _TABLE_NAME, ["inference_status"])


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_columns = {col["name"] for col in inspector.get_columns(_TABLE_NAME)}
    existing_indexes = {idx["name"] for idx in inspector.get_indexes(_TABLE_NAME)}

    if _INDEX_NAME in existing_indexes:
        op.drop_index(_INDEX_NAME, table_name=_TABLE_NAME)

    for col_name, _column in reversed(_NEW_COLUMNS):
        if col_name in existing_columns:
            op.drop_column(_TABLE_NAME, col_name)
