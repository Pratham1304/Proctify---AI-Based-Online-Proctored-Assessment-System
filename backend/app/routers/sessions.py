from fastapi import APIRouter, Depends, HTTPException, status
import logging
logger = logging.getLogger(__name__)
from sqlalchemy.orm import Session as DBSession
from sqlalchemy import func
from datetime import datetime, timezone
from uuid import UUID
import random

from app.database import get_db
from app.core.deps import get_current_user
from app.models.user import User, UserRole
from app.models.exam import (
    Exam, Question, ExamAssignment, ExamSession,
    ExamStatus, SessionStatus
)
from app.schemas.exam import (
    SessionStartResponse, QuestionResponse,
    SessionSaveAnswers, SessionSubmitResponse,
    CandidateExamItem,
)

router = APIRouter()


def _grade(score: float) -> str:
    if score >= 90: return "A+"
    if score >= 85: return "A"
    if score >= 80: return "A-"
    if score >= 75: return "B+"
    if score >= 70: return "B"
    if score >= 65: return "B-"
    if score >= 60: return "C+"
    if score >= 55: return "C"
    if score >= 50: return "C-"
    return "F"


def _fmt_scheduled(dt) -> str:
    if not dt:
        return "Not scheduled"
    now = datetime.now(timezone.utc)
    delta = dt.replace(tzinfo=timezone.utc) - now if dt.tzinfo is None else dt - now
    days = delta.days
    if days == 0:
        return f"Today, {dt.strftime('%I:%M %p')}"
    if days == 1:
        return f"Tomorrow, {dt.strftime('%I:%M %p')}"
    if days < 0:
        return dt.strftime("%b %d, %Y")
    return dt.strftime("%b %d, %Y")


def _elapsed_seconds(started_at) -> int:
    if not started_at:
        return 0
    started = started_at.replace(tzinfo=timezone.utc) if started_at.tzinfo is None else started_at
    return int((datetime.now(timezone.utc) - started).total_seconds())


# ── CANDIDATE: MY EXAMS ───────────────────────────────────────────────────────
@router.get("/my-exams", response_model=list[CandidateExamItem])
def get_my_exams(
    db: DBSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.candidate:
        raise HTTPException(403, detail="Candidate access only")

    assignments = (
        db.query(ExamAssignment)
        .filter(ExamAssignment.candidate_id == current_user.id)
        .all()
    )

    result = []
    now    = datetime.now(timezone.utc)

    for assign in assignments:
        exam = assign.exam

        # Find existing session for this candidate+exam
        session = (
            db.query(ExamSession)
            .filter(
                ExamSession.exam_id      == exam.id,
                ExamSession.candidate_id == current_user.id,
            )
            .order_by(ExamSession.created_at.desc())
            .first()
        )

        # Derive status
        if session and session.status in (SessionStatus.completed, SessionStatus.terminated):
            candidate_status = "completed"
        elif session and session.status == SessionStatus.in_progress:
            candidate_status = "in_progress"
        elif session and session.status == SessionStatus.missed:
            candidate_status = "missed"
        elif exam.status == ExamStatus.active:
            candidate_status = "available"
        elif exam.status == ExamStatus.scheduled:
            sched = exam.scheduled_at
            if sched:
                sched_aware = sched.replace(tzinfo=timezone.utc) if sched.tzinfo is None else sched
                candidate_status = "upcoming" if sched_aware > now else "available"
            else:
                candidate_status = "upcoming"
        elif exam.status == ExamStatus.completed:
            if not session:
                candidate_status = "missed"
            else:
                candidate_status = "completed"
        else:
            candidate_status = "upcoming"

        q_count = db.query(func.count(Question.id)).filter(Question.exam_id == exam.id).scalar()

        result.append(CandidateExamItem(
            id           = exam.id,
            code         = exam.code,
            title        = exam.title,
            subject      = exam.subject,
            duration     = f"{exam.duration_mins} min",
            questions    = q_count,
            scheduled_at = _fmt_scheduled(exam.scheduled_at),
            status       = candidate_status,
            score        = session.score if session else None,
            grade        = session.grade if session else None,
            session_id   = session.id if session else None,
        ))

    return result


# ── CANDIDATE: START / RESUME SESSION ────────────────────────────────────────
@router.post("/{exam_id}/start", response_model=SessionStartResponse)
def start_session(
    exam_id: UUID,
    db: DBSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.candidate:
        raise HTTPException(403, detail="Candidate access only")

    logger.info(f"start_session: exam_id={exam_id}, user={current_user.email}")

    # Verify assignment
    assignment = db.query(ExamAssignment).filter(
        ExamAssignment.exam_id      == exam_id,
        ExamAssignment.candidate_id == current_user.id,
    ).first()
    if not assignment:
        raise HTTPException(403, detail="You are not assigned to this exam")

    exam = db.query(Exam).filter(Exam.id == exam_id).first()
    if not exam:
        raise HTTPException(404, detail="Exam not found")

    # Check for existing session
    existing = db.query(ExamSession).filter(
        ExamSession.exam_id      == exam_id,
        ExamSession.candidate_id == current_user.id,
    ).order_by(ExamSession.created_at.desc()).first()

    if existing:
        if existing.status in (SessionStatus.completed, SessionStatus.terminated):
            raise HTTPException(400, detail="You have already completed this exam")
        if existing.status == SessionStatus.in_progress:
            # Resume
            session = existing
            elapsed = _elapsed_seconds(existing.started_at)
            time_remaining = max(0, exam.duration_mins * 60 - elapsed)
            if time_remaining == 0:
                # Auto-submit on resume if time expired
                _do_submit(session, exam, db)
                raise HTTPException(400, detail="Exam time has expired and was auto-submitted")
        else:
            if exam.status not in (ExamStatus.active, ExamStatus.scheduled):
                raise HTTPException(400, detail=f"Exam is not available (status: {exam.status})")
            session = existing
            session.status     = SessionStatus.in_progress
            session.started_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(session)
            time_remaining = exam.duration_mins * 60
    else:
        if exam.status not in (ExamStatus.active, ExamStatus.scheduled):
            raise HTTPException(400, detail=f"Exam is not available (status: {exam.status})")

        # Build question order
        questions = db.query(Question).filter(Question.exam_id == exam_id).all()
        q_ids = [str(q.id) for q in sorted(questions, key=lambda x: x.order_idx)]
        if exam.randomize:
            random.shuffle(q_ids)

        session = ExamSession(
            exam_id        = exam_id,
            candidate_id   = current_user.id,
            status         = SessionStatus.in_progress,
            started_at     = datetime.now(timezone.utc),
            answers        = {},
            question_order = q_ids,
        )
        db.add(session)
        db.commit()
        db.refresh(session)
        time_remaining = exam.duration_mins * 60

    # Return questions in session order (no correct_idx)
    all_questions = db.query(Question).filter(Question.exam_id == exam_id).all()
    q_map = {str(q.id): q for q in all_questions}

    question_order = session.question_order or []

    # If question_order is empty (shouldn't happen but guard it), use sorted order
    if not question_order:
        question_order = [str(q.id) for q in sorted(all_questions, key=lambda x: x.order_idx)]

    ordered_questions = [
        QuestionResponse(
            id        = UUID(qid),
            text      = q_map[qid].text,
            options   = q_map[qid].options,
            order_idx = i,
        )
        for i, qid in enumerate(question_order)
        if qid in q_map
    ]

    return SessionStartResponse(
        id                  = session.id,
        exam_id             = exam.id,
        status              = session.status.value if hasattr(session.status, 'value') else str(session.status),
        started_at          = session.started_at,
        time_remaining      = time_remaining,
        questions           = ordered_questions,
        exam_code           = exam.code,
        exam_title          = exam.title,
        exam_duration_mins  = exam.duration_mins,
        saved_answers       = session.answers or {},
    )


# ── CANDIDATE: SAVE ANSWERS (autosave) ───────────────────────────────────────
@router.patch("/{session_id}/answers")
def save_answers(
    session_id: UUID,
    payload: SessionSaveAnswers,
    db: DBSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = db.query(ExamSession).filter(
        ExamSession.id           == session_id,
        ExamSession.candidate_id == current_user.id,
        ExamSession.status       == SessionStatus.in_progress,
    ).first()
    if not session:
        raise HTTPException(404, detail="Active session not found")

    session.answers = payload.answers
    db.commit()
    return {"saved": len(payload.answers)}


# ── CANDIDATE: SUBMIT ─────────────────────────────────────────────────────────
@router.post("/{session_id}/submit", response_model=SessionSubmitResponse)
def submit_session(
    session_id: UUID,
    db: DBSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = db.query(ExamSession).filter(
        ExamSession.id           == session_id,
        ExamSession.candidate_id == current_user.id,
    ).first()
    if not session:
        raise HTTPException(404, detail="Session not found")
    if session.status == SessionStatus.completed:
        return SessionSubmitResponse(
            session_id=session.id, score=session.score or 0, grade=session.grade or "F",
            answered=len(session.answers or {}),
            total=len(session.question_order or []),
            violation_count=session.violation_count, passed=(session.score or 0) >= session.exam.passing_score,
        )

    return _do_submit(session, session.exam, db)


def _do_submit(session: ExamSession, exam: Exam, db: DBSession) -> SessionSubmitResponse:
    """Grade and finalize the session."""
    questions = {str(q.id): q for q in db.query(Question).filter(Question.exam_id == exam.id).all()}
    answers   = session.answers or {}
    correct   = sum(1 for qid, idx in answers.items() if qid in questions and questions[qid].correct_idx == idx)
    total     = len(questions)
    score     = round((correct / total) * 100, 1) if total > 0 else 0

    session.score        = score
    session.grade        = _grade(score)
    session.status       = SessionStatus.completed
    session.submitted_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(session)

    return SessionSubmitResponse(
        session_id      = session.id,
        score           = score,
        grade           = session.grade,
        answered        = len(answers),
        total           = total,
        violation_count = session.violation_count,
        passed          = score >= exam.passing_score,
    )


# ── CANDIDATE: GET SESSION STATE (for page reload) ────────────────────────────
@router.get("/{session_id}")
def get_session(
    session_id: UUID,
    db: DBSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = db.query(ExamSession).filter(
        ExamSession.id           == session_id,
        ExamSession.candidate_id == current_user.id,
    ).first()
    if not session:
        raise HTTPException(404, detail="Session not found")

    exam    = session.exam
    elapsed = _elapsed_seconds(session.started_at)

    return {
        "id"            : str(session.id),
        "status"        : session.status,
        "time_remaining": max(0, exam.duration_mins * 60 - elapsed),
        "answers"       : session.answers or {},
        "violation_count": session.violation_count,
    }
