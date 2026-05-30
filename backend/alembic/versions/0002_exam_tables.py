"""add exams questions sessions violations assignments tables

Revision ID: 0002_exam_tables
Revises: REPLACE_WITH_YOUR_REVISION_ID
Create Date: 2025-01-01
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '0002_exam_tables'
down_revision = 'be8dc836e943'
branch_labels = None
depends_on    = None


def upgrade():
    # ── exams ─────────────────────────────────────────────────────────────────
    op.create_table(
        'exams',
        sa.Column('id',            postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('code',          sa.String(), nullable=False, unique=True),
        sa.Column('title',         sa.String(), nullable=False),
        sa.Column('subject',       sa.String(), nullable=False),
        sa.Column('duration_mins', sa.Integer(), nullable=False, server_default='60'),
        sa.Column('passing_score', sa.Integer(), nullable=False, server_default='70'),
        sa.Column('status',        sa.String(), nullable=False, server_default='draft'),
        sa.Column('scheduled_at',  sa.DateTime(timezone=True), nullable=True),
        sa.Column('randomize',     sa.Boolean(), server_default='true'),
        sa.Column('created_by',    postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('created_at',    sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at',    sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index('ix_exams_code', 'exams', ['code'])

    # ── questions ─────────────────────────────────────────────────────────────
    op.create_table(
        'questions',
        sa.Column('id',          postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('exam_id',     postgresql.UUID(as_uuid=True), sa.ForeignKey('exams.id', ondelete='CASCADE'), nullable=False),
        sa.Column('text',        sa.Text(), nullable=False),
        sa.Column('options',     postgresql.JSONB(), nullable=False),
        sa.Column('correct_idx', sa.Integer(), nullable=False),
        sa.Column('order_idx',   sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at',  sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # ── exam_assignments ──────────────────────────────────────────────────────
    op.create_table(
        'exam_assignments',
        sa.Column('id',           postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('exam_id',      postgresql.UUID(as_uuid=True), sa.ForeignKey('exams.id', ondelete='CASCADE'), nullable=False),
        sa.Column('candidate_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('assigned_at',  sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # ── exam_sessions ─────────────────────────────────────────────────────────
    op.create_table(
        'exam_sessions',
        sa.Column('id',              postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('exam_id',         postgresql.UUID(as_uuid=True), sa.ForeignKey('exams.id'), nullable=False),
        sa.Column('candidate_id',    postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('status',          sa.String(), nullable=False, server_default='not_started'),
        sa.Column('started_at',      sa.DateTime(timezone=True), nullable=True),
        sa.Column('submitted_at',    sa.DateTime(timezone=True), nullable=True),
        sa.Column('answers',         postgresql.JSONB(), server_default='{}'),
        sa.Column('question_order',  postgresql.JSONB(), server_default='[]'),
        sa.Column('score',           sa.Float(), nullable=True),
        sa.Column('grade',           sa.String(4), nullable=True),
        sa.Column('violation_count', sa.Integer(), server_default='0'),
        sa.Column('risk_score',      sa.Float(), server_default='0'),
        sa.Column('created_at',      sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at',      sa.DateTime(timezone=True), nullable=True),
    )

    # ── violations ────────────────────────────────────────────────────────────
    op.create_table(
        'violations',
        sa.Column('id',          postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('session_id',  postgresql.UUID(as_uuid=True), sa.ForeignKey('exam_sessions.id', ondelete='CASCADE'), nullable=False),
        sa.Column('type',        sa.String(), nullable=False),
        sa.Column('message',     sa.String(), nullable=False),
        sa.Column('occurred_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )


def downgrade():
    op.drop_table('violations')
    op.drop_table('exam_sessions')
    op.drop_table('exam_assignments')
    op.drop_table('questions')
    op.drop_index('ix_exams_code', table_name='exams')
    op.drop_table('exams')
