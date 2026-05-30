from sqlalchemy import (
    Column, String, Boolean, DateTime, Integer, Text,
    ForeignKey, Enum as SAEnum, Float, JSON
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
import uuid
import enum

from app.database import Base


class ExamStatus(str, enum.Enum):
    draft     = "draft"
    scheduled = "scheduled"
    active    = "active"
    completed = "completed"


class SessionStatus(str, enum.Enum):
    not_started = "not_started"
    in_progress = "in_progress"
    completed   = "completed"
    terminated  = "terminated"
    missed      = "missed"


class Exam(Base):
    __tablename__ = "exams"

    id              = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code            = Column(String, unique=True, nullable=False, index=True)
    title           = Column(String, nullable=False)
    subject         = Column(String, nullable=False)
    duration_mins   = Column(Integer, nullable=False, default=60)
    passing_score   = Column(Integer, nullable=False, default=70)
    status          = Column(SAEnum(ExamStatus), nullable=False, default=ExamStatus.draft)
    scheduled_at    = Column(DateTime(timezone=True), nullable=True)
    randomize       = Column(Boolean, default=True)
    created_by      = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    created_at      = Column(DateTime(timezone=True), server_default=func.now())
    updated_at      = Column(DateTime(timezone=True), onupdate=func.now())

    # relationships
    questions       = relationship("Question", back_populates="exam", cascade="all, delete-orphan")
    sessions        = relationship("ExamSession", back_populates="exam", cascade="all, delete-orphan")
    assignments     = relationship("ExamAssignment", back_populates="exam", cascade="all, delete-orphan")
    creator         = relationship("User", foreign_keys=[created_by])


class Question(Base):
    __tablename__ = "questions"

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    exam_id     = Column(UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False)
    text        = Column(Text, nullable=False)
    options     = Column(JSON, nullable=False)          # list of strings
    correct_idx = Column(Integer, nullable=False)       # 0-based index
    order_idx   = Column(Integer, nullable=False, default=0)
    created_at  = Column(DateTime(timezone=True), server_default=func.now())

    exam        = relationship("Exam", back_populates="questions")


class ExamAssignment(Base):
    """Links a candidate (user) to an exam they are allowed to take."""
    __tablename__ = "exam_assignments"

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    exam_id      = Column(UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False)
    candidate_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    assigned_at  = Column(DateTime(timezone=True), server_default=func.now())

    exam         = relationship("Exam", back_populates="assignments")
    candidate    = relationship("User", foreign_keys=[candidate_id])


class ExamSession(Base):
    """One attempt by a candidate at an exam."""
    __tablename__ = "exam_sessions"

    id              = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    exam_id         = Column(UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False)
    candidate_id    = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    status          = Column(SAEnum(SessionStatus), nullable=False, default=SessionStatus.not_started)
    started_at      = Column(DateTime(timezone=True), nullable=True)
    submitted_at    = Column(DateTime(timezone=True), nullable=True)
    # answers: {question_id: selected_option_idx}
    answers         = Column(JSON, default=dict)
    # question_order: list of question IDs in the order shown to this candidate
    question_order  = Column(JSON, default=list)
    score           = Column(Float, nullable=True)       # percentage 0-100
    grade           = Column(String(4), nullable=True)   # A, B+, etc.
    violation_count = Column(Integer, default=0)
    risk_score      = Column(Float, default=0.0)         # 0-100
    created_at      = Column(DateTime(timezone=True), server_default=func.now())
    updated_at      = Column(DateTime(timezone=True), onupdate=func.now())

    exam            = relationship("Exam", back_populates="sessions")
    candidate       = relationship("User", foreign_keys=[candidate_id])
    violations      = relationship("Violation", back_populates="session", cascade="all, delete-orphan")


class Violation(Base):
    __tablename__ = "violations"

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id  = Column(UUID(as_uuid=True), ForeignKey("exam_sessions.id", ondelete="CASCADE"), nullable=False)
    type        = Column(String, nullable=False)     # face_absent, tab_switch, etc.
    message     = Column(String, nullable=False)
    occurred_at = Column(DateTime(timezone=True), server_default=func.now())

    session     = relationship("ExamSession", back_populates="violations")
