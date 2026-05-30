from __future__ import annotations
from pydantic import BaseModel, ConfigDict
from typing import Optional, List, Any
from datetime import datetime
from uuid import UUID


# ── QUESTION ──────────────────────────────────────────────────────────────────
class QuestionCreate(BaseModel):
    text:        str
    options:     List[str]
    correct_idx: int
    order_idx:   int = 0


class QuestionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id:         UUID
    text:       str
    options:    List[str]
    order_idx:  int
    # correct_idx intentionally omitted — never sent to candidates


class QuestionWithAnswer(QuestionResponse):
    """Only returned to examiners / after submission."""
    correct_idx: int


# ── EXAM ──────────────────────────────────────────────────────────────────────
class ExamCreate(BaseModel):
    code:          str
    title:         str
    subject:       str
    duration_mins: int = 60
    passing_score: int = 70
    status:        str = "draft"
    scheduled_at:  Optional[datetime] = None
    randomize:     bool = True


class ExamUpdate(BaseModel):
    title:         Optional[str] = None
    subject:       Optional[str] = None
    duration_mins: Optional[int] = None
    passing_score: Optional[int] = None
    status:        Optional[str] = None
    scheduled_at:  Optional[datetime] = None
    randomize:     Optional[bool] = None


class ExamResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id:            UUID
    code:          str
    title:         str
    subject:       str
    duration_mins: int
    passing_score: int
    status:        str
    scheduled_at:  Optional[datetime]
    randomize:     bool
    created_at:    datetime
    question_count: int = 0
    candidate_count: int = 0


class ExamDetailResponse(ExamResponse):
    questions: List[QuestionWithAnswer] = []
    assigned_candidate_ids: List[UUID] = []


# ── CANDIDATE EXAM VIEW ───────────────────────────────────────────────────────
class CandidateExamItem(BaseModel):
    """What a candidate sees in their dashboard."""
    model_config = ConfigDict(from_attributes=True)
    id:           UUID
    code:         str
    title:        str
    subject:      str
    duration:     str         # "90 min"
    questions:    int
    scheduled_at: str         # formatted string
    status:       str         # available | upcoming | completed | missed
    score:        Optional[float] = None
    grade:        Optional[str]   = None
    session_id:   Optional[UUID]  = None


# ── SESSION ───────────────────────────────────────────────────────────────────
class SessionStartResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id:             UUID
    exam_id:        UUID
    status:         str
    started_at:     Optional[datetime]
    time_remaining: int          # seconds
    questions:      List[QuestionResponse]
    exam_code:      str = ""
    exam_title:     str = ""
    exam_duration_mins: int = 0
    saved_answers:  dict = {}    # {question_id: option_idx} for resume


class AnswerSubmit(BaseModel):
    question_id: str
    option_idx:  int


class SessionSaveAnswers(BaseModel):
    answers: dict   # {question_id_str: option_idx}


class SessionSubmitResponse(BaseModel):
    session_id:     UUID
    score:          float
    grade:          str
    answered:       int
    total:          int
    violation_count: int
    passed:         bool


# ── VIOLATION ─────────────────────────────────────────────────────────────────
class ViolationCreate(BaseModel):
    type:    str
    message: str


class ViolationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id:          UUID
    type:        str
    message:     str
    occurred_at: datetime


# ── EXAMINER LIVE VIEW ────────────────────────────────────────────────────────
class LiveCandidateView(BaseModel):
    session_id:   UUID
    candidate_id: UUID
    name:         str
    exam_code:    str
    progress:     int     # % of questions answered
    violation_count: int
    risk_score:   float
    status:       str
    elapsed:      str     # "01:04:22"
    started_at:   Optional[datetime]


# ── RESULT (examiner view) ────────────────────────────────────────────────────
class ResultRow(BaseModel):
    candidate:    str
    candidate_id: UUID
    code:         str
    score:        Optional[float]
    grade:        Optional[str]
    status:       str
    flags:        int
    session_id:   UUID


# ── ASSIGNMENT ────────────────────────────────────────────────────────────────
class AssignCandidates(BaseModel):
    candidate_ids: List[str]
