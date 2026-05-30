from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from uuid import UUID

from app.database import get_db
from app.core.deps import get_current_user
from app.models.user import User, UserRole
from app.models.exam import Exam, ExamSession, ExamAssignment, Question, Violation, SessionStatus

router = APIRouter()


def require_admin(current_user: User = Depends(get_current_user)):
    if current_user.role != UserRole.admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user


@router.get("/stats")
def admin_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    total_users = db.query(func.count(User.id)).scalar() or 0
    total_exams = db.query(func.count(Exam.id)).scalar() or 0
    live_sessions = db.query(func.count(ExamSession.id)).filter(
        ExamSession.status == SessionStatus.in_progress
    ).scalar() or 0
    completed_sessions = db.query(func.count(ExamSession.id)).filter(
        ExamSession.status == SessionStatus.completed
    ).scalar() or 0
    total_violations = db.query(func.count(Violation.id)).scalar() or 0
    high_risk_sessions = db.query(func.count(ExamSession.id)).filter(
        ExamSession.risk_score >= 75
    ).scalar() or 0

    role_counts = dict(
        db.query(User.role, func.count(User.id))
        .group_by(User.role)
        .all()
    )

    completed_scores = db.query(ExamSession.score).filter(
        ExamSession.status == SessionStatus.completed,
        ExamSession.score.isnot(None),
    ).all()
    avg_score = round(
        sum(row.score for row in completed_scores) / len(completed_scores), 1
    ) if completed_scores else 0

    return {
        "total_users": total_users,
        "candidates": role_counts.get(UserRole.candidate, 0),
        "examiners": role_counts.get(UserRole.examiner, 0),
        "admins": role_counts.get(UserRole.admin, 0),
        "total_exams": total_exams,
        "live_sessions": live_sessions,
        "completed_sessions": completed_sessions,
        "total_violations": total_violations,
        "high_risk_sessions": high_risk_sessions,
        "avg_score": avg_score,
    }


@router.get("/users")
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    session_counts = dict(
        db.query(ExamSession.candidate_id, func.count(ExamSession.id))
        .group_by(ExamSession.candidate_id)
        .all()
    )
    exam_counts = dict(
        db.query(Exam.created_by, func.count(Exam.id))
        .group_by(Exam.created_by)
        .all()
    )

    return [
        {
            "id": str(user.id),
            "name": user.full_name,
            "email": user.email,
            "role": user.role.value if hasattr(user.role, "value") else str(user.role),
            "is_active": user.is_active,
            "created_at": user.created_at,
            "sessions": session_counts.get(user.id, 0),
            "exams_created": exam_counts.get(user.id, 0),
        }
        for user in users
    ]


@router.patch("/users/{user_id}/active")
def set_user_active(
    user_id: UUID,
    payload: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, detail="User not found")
    if user.id == current_user.id and payload.get("is_active") is False:
        raise HTTPException(400, detail="You cannot deactivate your own admin account")

    user.is_active = bool(payload.get("is_active"))
    db.commit()
    db.refresh(user)
    return {
        "id": str(user.id),
        "is_active": user.is_active,
    }


@router.get("/exams")
def list_all_exams(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    exams = db.query(Exam).order_by(Exam.created_at.desc()).all()
    result = []
    for exam in exams:
        session_rows = db.query(ExamSession).filter(ExamSession.exam_id == exam.id).all()
        completed = [s for s in session_rows if s.status == SessionStatus.completed]
        avg_score = round(
            sum(s.score for s in completed if s.score is not None) / len([s for s in completed if s.score is not None]),
            1,
        ) if any(s.score is not None for s in completed) else None

        result.append({
            "id": str(exam.id),
            "code": exam.code,
            "title": exam.title,
            "subject": exam.subject,
            "status": exam.status.value if hasattr(exam.status, "value") else str(exam.status),
            "duration_mins": exam.duration_mins,
            "passing_score": exam.passing_score,
            "examiner": exam.creator.full_name if exam.creator else "Unknown",
            "examiner_email": exam.creator.email if exam.creator else "",
            "question_count": db.query(func.count(Question.id)).filter(Question.exam_id == exam.id).scalar() or 0,
            "candidate_count": db.query(func.count(ExamAssignment.id)).filter(ExamAssignment.exam_id == exam.id).scalar() or 0,
            "session_count": len(session_rows),
            "completed_count": len(completed),
            "violation_count": sum(s.violation_count or 0 for s in session_rows),
            "avg_score": avg_score,
            "created_at": exam.created_at,
        })
    return result


@router.get("/reports")
def admin_reports(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    sessions = db.query(ExamSession).order_by(ExamSession.created_at.desc()).limit(100).all()
    return [
        {
            "session_id": str(session.id),
            "candidate": session.candidate.full_name if session.candidate else "Unknown",
            "candidate_email": session.candidate.email if session.candidate else "",
            "exam": session.exam.title if session.exam else "Unknown",
            "code": session.exam.code if session.exam else "",
            "examiner": session.exam.creator.full_name if session.exam and session.exam.creator else "Unknown",
            "status": session.status.value if hasattr(session.status, "value") else str(session.status),
            "score": session.score,
            "grade": session.grade,
            "answered": len(session.answers or {}),
            "total_questions": len(session.question_order or []),
            "violations": session.violation_count or 0,
            "risk_score": session.risk_score or 0,
            "started_at": session.started_at,
            "submitted_at": session.submitted_at,
        }
        for session in sessions
    ]
