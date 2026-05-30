"""cascade exam session deletes with exams

Revision ID: 0003_cascade_exam_sessions
Revises: 0002_exam_tables
Create Date: 2026-05-14
"""
from alembic import op


revision = "0003_cascade_exam_sessions"
down_revision = "0002_exam_tables"
branch_labels = None
depends_on = None


def upgrade():
    op.drop_constraint("exam_sessions_exam_id_fkey", "exam_sessions", type_="foreignkey")
    op.create_foreign_key(
        "exam_sessions_exam_id_fkey",
        "exam_sessions",
        "exams",
        ["exam_id"],
        ["id"],
        ondelete="CASCADE",
    )


def downgrade():
    op.drop_constraint("exam_sessions_exam_id_fkey", "exam_sessions", type_="foreignkey")
    op.create_foreign_key(
        "exam_sessions_exam_id_fkey",
        "exam_sessions",
        "exams",
        ["exam_id"],
        ["id"],
    )
