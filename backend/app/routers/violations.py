from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID

from app.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.models.exam import ExamSession, Violation, SessionStatus
from app.schemas.exam import ViolationCreate, ViolationResponse

router = APIRouter()


@router.post("/{session_id}/violations", response_model=ViolationResponse, status_code=201)
def log_violation(
    session_id: UUID,
    payload: ViolationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = db.query(ExamSession).filter(
        ExamSession.id           == session_id,
        ExamSession.candidate_id == current_user.id,
        ExamSession.status       == SessionStatus.in_progress,
    ).first()
    if not session:
        raise HTTPException(404, detail="Active session not found")

    violation = Violation(
        session_id=session_id,
        type=payload.type,
        message=payload.message,
    )
    db.add(violation)

    session.violation_count += 1
    session.risk_score = min(session.violation_count * 15.0, 100.0)

    db.commit()
    db.refresh(violation)
    return violation


@router.get("/{session_id}/violations", response_model=list[ViolationResponse])
def get_violations(
    session_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = db.query(ExamSession).filter(ExamSession.id == session_id).first()
    if not session:
        raise HTTPException(404, detail="Session not found")
    # Allow candidate (own session) or examiner
    if str(session.candidate_id) != str(current_user.id) and current_user.role not in ("examiner", "admin"):
        raise HTTPException(403, detail="Access denied")

    return db.query(Violation).filter(Violation.session_id == session_id).order_by(Violation.occurred_at).all()
