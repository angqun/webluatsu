from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Exam, Question
from app.schemas import ExamSummary

router = APIRouter(prefix="/api/exams", tags=["exams"])


@router.get("", response_model=list[ExamSummary])
def list_exams(db: Session = Depends(get_db)) -> list[ExamSummary]:
    rows = db.execute(
        select(Exam, func.count(Question.id))
        .outerjoin(Question, Question.exam_id == Exam.id)
        .group_by(Exam.id)
        .order_by(Exam.id)
    ).all()
    return [
        ExamSummary(
            id=exam.id,
            title=exam.title,
            duration_minutes=exam.duration_minutes,
            total_questions=question_count,
        )
        for exam, question_count in rows
    ]
