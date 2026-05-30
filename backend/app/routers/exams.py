from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from uuid import UUID
import random

from app.database import get_db
from app.core.deps import get_current_user
from app.models.user import User, UserRole
from app.models.exam import Exam, Question, ExamAssignment, ExamSession, ExamStatus
from app.schemas.exam import (
    ExamCreate, ExamUpdate, ExamResponse, ExamDetailResponse,
    QuestionCreate, QuestionWithAnswer, AssignCandidates
)

router = APIRouter()


def require_examiner(current_user: User = Depends(get_current_user)):
    if current_user.role not in (UserRole.examiner, UserRole.admin):
        raise HTTPException(status_code=403, detail="Examiner access required")
    return current_user


# ── EXAMINER: ALL RESULTS ACROSS ALL THEIR EXAMS ─────────────────────────────
@router.get("/results/all")
def get_all_results(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_examiner),
):
    from app.schemas.exam import ResultRow

    exam_ids = [e.id for e in db.query(Exam).filter(Exam.created_by == current_user.id).all()]
    if not exam_ids:
        return []

    sessions = (
        db.query(ExamSession)
        .filter(ExamSession.exam_id.in_(exam_ids))
        .all()
    )
    result = []
    for s in sessions:
        result.append(ResultRow(
            candidate=s.candidate.full_name,
            candidate_id=s.candidate_id,
            code=s.exam.code,
            score=s.score,
            grade=s.grade,
            status=s.status,
            flags=s.violation_count,
            session_id=s.id,
        ))
    return result


# ── CREATE EXAM ───────────────────────────────────────────────────────────────
@router.post("/", response_model=ExamResponse, status_code=201)
def create_exam(
    payload: ExamCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_examiner),
):
    existing = db.query(Exam).filter(Exam.code == payload.code).first()
    if existing:
        raise HTTPException(409, detail=f"Exam code '{payload.code}' already exists")

    exam = Exam(**payload.model_dump(), created_by=current_user.id)
    db.add(exam)
    db.commit()
    db.refresh(exam)

    resp = ExamResponse.model_validate(exam)
    resp.question_count = 0
    resp.candidate_count = 0
    return resp


# ── LIST EXAMS (examiner sees all their exams) ────────────────────────────────
@router.get("/", response_model=List[ExamResponse])
def list_exams(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_examiner),
):
    exams = db.query(Exam).filter(Exam.created_by == current_user.id).order_by(Exam.created_at.desc()).all()
    result = []
    for exam in exams:
        r = ExamResponse.model_validate(exam)
        r.question_count  = db.query(func.count(Question.id)).filter(Question.exam_id == exam.id).scalar()
        r.candidate_count = db.query(func.count(ExamAssignment.id)).filter(ExamAssignment.exam_id == exam.id).scalar()
        result.append(r)
    return result


# ── GET SINGLE EXAM ───────────────────────────────────────────────────────────
@router.get("/{exam_id}", response_model=ExamDetailResponse)
def get_exam(
    exam_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_examiner),
):
    exam = db.query(Exam).filter(Exam.id == exam_id, Exam.created_by == current_user.id).first()
    if not exam:
        raise HTTPException(404, detail="Exam not found")

    r = ExamDetailResponse.model_validate(exam)
    r.question_count  = len(exam.questions)
    r.candidate_count = db.query(func.count(ExamAssignment.id)).filter(ExamAssignment.exam_id == exam.id).scalar()
    r.questions = [QuestionWithAnswer.model_validate(q) for q in sorted(exam.questions, key=lambda x: x.order_idx)]
    r.assigned_candidate_ids = [
        a.candidate_id
        for a in db.query(ExamAssignment.candidate_id).filter(ExamAssignment.exam_id == exam.id).all()
    ]
    return r


# ── UPDATE EXAM ───────────────────────────────────────────────────────────────
@router.patch("/{exam_id}", response_model=ExamResponse)
def update_exam(
    exam_id: UUID,
    payload: ExamUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_examiner),
):
    exam = db.query(Exam).filter(Exam.id == exam_id, Exam.created_by == current_user.id).first()
    if not exam:
        raise HTTPException(404, detail="Exam not found")

    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(exam, field, value)
    db.commit()
    db.refresh(exam)

    r = ExamResponse.model_validate(exam)
    r.question_count  = len(exam.questions)
    r.candidate_count = db.query(func.count(ExamAssignment.id)).filter(ExamAssignment.exam_id == exam.id).scalar()
    return r


# ── DELETE EXAM ───────────────────────────────────────────────────────────────
@router.delete("/{exam_id}", status_code=204)
def delete_exam(
    exam_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_examiner),
):
    exam = db.query(Exam).filter(Exam.id == exam_id, Exam.created_by == current_user.id).first()
    if not exam:
        raise HTTPException(404, detail="Exam not found")
    db.delete(exam)
    db.commit()


# ── ADD QUESTIONS ─────────────────────────────────────────────────────────────
@router.post("/{exam_id}/questions", status_code=201)
def add_questions(
    exam_id: UUID,
    questions: List[QuestionCreate],
    db: Session = Depends(get_db),
    current_user: User = Depends(require_examiner),
):
    exam = db.query(Exam).filter(Exam.id == exam_id, Exam.created_by == current_user.id).first()
    if not exam:
        raise HTTPException(404, detail="Exam not found")

    # Remove existing questions and replace
    db.query(Question).filter(Question.exam_id == exam_id).delete()
    for i, q in enumerate(questions):
        db.add(Question(exam_id=exam_id, order_idx=i, **q.model_dump(exclude={"order_idx"})))
    db.commit()
    return {"message": f"{len(questions)} questions saved"}


# ── ASSIGN CANDIDATES ─────────────────────────────────────────────────────────
@router.post("/{exam_id}/assign", status_code=201)
def assign_candidates(
    exam_id: UUID,
    payload: AssignCandidates,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_examiner),
):
    exam = db.query(Exam).filter(Exam.id == exam_id, Exam.created_by == current_user.id).first()
    if not exam:
        raise HTTPException(404, detail="Exam not found")

    selected_ids = {str(cid) for cid in payload.candidate_ids}
    existing_assignments = db.query(ExamAssignment).filter(ExamAssignment.exam_id == exam_id).all()
    existing_ids = {str(a.candidate_id) for a in existing_assignments}

    for assignment in existing_assignments:
        if str(assignment.candidate_id) not in selected_ids:
            db.delete(assignment)

    for cid in selected_ids - existing_ids:
        db.add(ExamAssignment(exam_id=exam_id, candidate_id=cid))

    db.commit()
    return {"message": f"{len(selected_ids)} candidates assigned"}


# ── EXAMINER: LIVE SESSION LIST ───────────────────────────────────────────────
@router.get("/{exam_id}/live-sessions")
def get_live_sessions(
    exam_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_examiner),
):
    from app.schemas.exam import LiveCandidateView
    from datetime import datetime, timezone

    exam = db.query(Exam).filter(Exam.id == exam_id, Exam.created_by == current_user.id).first()
    if not exam:
        raise HTTPException(404, detail="Exam not found")

    sessions = (
        db.query(ExamSession)
        .filter(ExamSession.exam_id == exam_id, ExamSession.status == "in_progress")
        .all()
    )

    result = []
    for s in sessions:
        elapsed = ""
        if s.started_at:
            delta = datetime.now(timezone.utc) - s.started_at
            secs  = int(delta.total_seconds())
            elapsed = f"{secs//3600:02d}:{(secs%3600)//60:02d}:{secs%60:02d}"

        total_q   = db.query(func.count(Question.id)).filter(Question.exam_id == exam_id).scalar() or 1
        answered  = len(s.answers or {})
        progress  = round((answered / total_q) * 100)

        result.append(LiveCandidateView(
            session_id=s.id,
            candidate_id=s.candidate_id,
            name=s.candidate.full_name,
            exam_code=exam.code,
            progress=progress,
            violation_count=s.violation_count,
            risk_score=s.risk_score,
            status=s.status,
            elapsed=elapsed,
            started_at=s.started_at,
        ))
    return result


# ── EXAMINER: RESULTS LIST ────────────────────────────────────────────────────
@router.get("/{exam_id}/results")
def get_exam_results(
    exam_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_examiner),
):
    from app.schemas.exam import ResultRow

    exam = db.query(Exam).filter(Exam.id == exam_id, Exam.created_by == current_user.id).first()
    if not exam:
        raise HTTPException(404, detail="Exam not found")

    sessions = db.query(ExamSession).filter(ExamSession.exam_id == exam_id).all()
    return [
        ResultRow(
            candidate=s.candidate.full_name,
            candidate_id=s.candidate_id,
            code=exam.code,
            score=s.score,
            grade=s.grade,
            status=s.status,
            flags=s.violation_count,
            session_id=s.id,
        )
        for s in sessions
    ]
