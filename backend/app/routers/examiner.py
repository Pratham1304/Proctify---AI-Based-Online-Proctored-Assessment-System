from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func

from app.database import get_db
from app.core.deps import get_current_user
from app.models.user import User, UserRole
from app.models.exam import Exam, ExamSession, Violation, ExamAssignment, Question, SessionStatus

router = APIRouter()


@router.get("/stats")
def examiner_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Overview stats for the examiner dashboard header cards."""
    # Single query for all exam IDs belonging to this examiner
    exam_ids = [
        e.id for e in db.query(Exam.id).filter(Exam.created_by == current_user.id).all()
    ]

    if not exam_ids:
        return {
            "total_exams": 0, "active_exams": 0,
            "live_sessions": 0, "active_flags": 0, "avg_pass_rate": 0,
        }

    total_exams   = len(exam_ids)
    active_exams  = db.query(func.count(Exam.id)).filter(
        Exam.created_by == current_user.id, Exam.status == "active"
    ).scalar() or 0

    live_sessions = db.query(func.count(ExamSession.id)).filter(
        ExamSession.exam_id.in_(exam_ids),
        ExamSession.status == SessionStatus.in_progress,
    ).scalar() or 0

    active_flags = db.query(func.count(Violation.id)).join(
        ExamSession, Violation.session_id == ExamSession.id
    ).filter(ExamSession.exam_id.in_(exam_ids)).scalar() or 0

    # Pass rate — use aggregated query instead of loading all sessions
    completed_sessions = db.query(
        ExamSession.exam_id, ExamSession.score
    ).filter(
        ExamSession.exam_id.in_(exam_ids),
        ExamSession.status == SessionStatus.completed,
        ExamSession.score.isnot(None),
    ).all()

    exams_passing = {
        e.id: e.passing_score
        for e in db.query(Exam.id, Exam.passing_score).filter(Exam.id.in_(exam_ids)).all()
    }

    pass_rates = []
    from collections import defaultdict
    by_exam = defaultdict(list)
    for s in completed_sessions:
        by_exam[s.exam_id].append(s.score)

    for exam_id, scores in by_exam.items():
        passing = exams_passing.get(exam_id, 70)
        passed  = sum(1 for sc in scores if sc >= passing)
        pass_rates.append(passed / len(scores) * 100)

    avg_pass_rate = round(sum(pass_rates) / len(pass_rates)) if pass_rates else 0

    return {
        "total_exams"   : total_exams,
        "active_exams"  : active_exams,
        "live_sessions" : live_sessions,
        "active_flags"  : active_flags,
        "avg_pass_rate" : avg_pass_rate,
    }


@router.get("/candidates")
def list_candidates(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """All candidates assigned to this examiner's exams."""
    exam_ids = [
        e.id for e in db.query(Exam.id).filter(Exam.created_by == current_user.id).all()
    ]
    if not exam_ids:
        return []

    # Eager load candidate in single query
    assignments = (
        db.query(ExamAssignment)
        .options(joinedload(ExamAssignment.candidate))
        .filter(ExamAssignment.exam_id.in_(exam_ids))
        .all()
    )

    # Deduplicate by candidate id
    seen = {}
    for a in assignments:
        cid = str(a.candidate_id)
        if cid not in seen:
            seen[cid] = a.candidate

    if not seen:
        return []

    candidate_ids = list(seen.keys())

    # Batch load all sessions for these candidates
    sessions = db.query(
        ExamSession.candidate_id,
        ExamSession.status,
        ExamSession.score,
        ExamSession.violation_count,
    ).filter(
        ExamSession.candidate_id.in_([a.candidate_id for a in assignments]),
        ExamSession.exam_id.in_(exam_ids),
    ).all()

    from collections import defaultdict
    sess_by_candidate = defaultdict(list)
    for s in sessions:
        sess_by_candidate[str(s.candidate_id)].append(s)

    result = []
    for cid, candidate in seen.items():
        cand_sessions = sess_by_candidate.get(cid, [])
        completed = [s for s in cand_sessions if s.status == SessionStatus.completed and s.score is not None]
        avg = round(sum(s.score for s in completed) / len(completed), 1) if completed else None
        total_flags = sum(s.violation_count for s in cand_sessions)

        result.append({
            "id"       : cid,
            "name"     : candidate.full_name,
            "email"    : candidate.email,
            "exams"    : len(cand_sessions),
            "avg_score": avg,
            "flags"    : total_flags,
        })
    return result


@router.get("/candidate-options")
def list_candidate_options(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """All registered candidates available for exam assignment."""
    if current_user.role not in (UserRole.examiner, UserRole.admin):
        return []

    candidates = (
        db.query(User)
        .filter(User.role == UserRole.candidate, User.is_active == True)
        .order_by(User.full_name.asc())
        .all()
    )
    return [
        {
            "id": str(candidate.id),
            "name": candidate.full_name,
            "email": candidate.email,
        }
        for candidate in candidates
    ]


@router.get("/flags")
def get_active_flags(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Recent violations across all live sessions — returns [] when no active sessions."""
    exam_ids = [
        e.id for e in db.query(Exam.id).filter(Exam.created_by == current_user.id).all()
    ]
    if not exam_ids:
        return []

    # Find in-progress sessions — use scalar subquery, not Python list comprehension
    live_sessions_q = db.query(ExamSession.id).filter(
        ExamSession.exam_id.in_(exam_ids),
        ExamSession.status == SessionStatus.in_progress,
    ).subquery()

    # Check count first to avoid unnecessary join
    live_count = db.query(func.count()).select_from(live_sessions_q).scalar() or 0
    if live_count == 0:
        return []

    # Single query: violations + session + candidate + exam via joins
    rows = (
        db.query(Violation, ExamSession, Exam)
        .join(ExamSession, Violation.session_id == ExamSession.id)
        .join(Exam, ExamSession.exam_id == Exam.id)
        .options(joinedload(ExamSession.candidate))   # eager load candidate
        .filter(ExamSession.id.in_(live_sessions_q))
        .order_by(Violation.occurred_at.desc())
        .limit(20)
        .all()
    )

    result = []
    for violation, session, exam in rows:
        severity = (
            "high"   if session.violation_count >= 5 else
            "medium" if session.violation_count >= 3 else
            "low"
        )
        result.append({
            "id"       : str(violation.id),
            "candidate": session.candidate.full_name,
            "exam"     : exam.code,
            "reason"   : violation.message,
            "time"     : violation.occurred_at.strftime("%H:%M:%S"),
            "severity" : severity,
        })
    return result
