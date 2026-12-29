import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Attempt, Exam, Question, User
from app.schemas import AttemptCreate, AttemptDetail, AttemptStarted, AttemptUpdate, SubmitResult, VisibleQuestion

router = APIRouter(prefix="/api/attempts", tags=["attempts"])
GUEST_COOKIE = "guest_token"
FREE_QUESTION_LIMIT = 5


def _utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


def _get_owned_attempt(attempt_id: int, request: Request, db: Session) -> Attempt:
    attempt = db.get(Attempt, attempt_id)
    cookie_token = request.cookies.get(GUEST_COOKIE)
    token_hash = hashlib.sha256(cookie_token.encode("utf-8")).hexdigest() if cookie_token else ""
    if attempt is None or not cookie_token or not hmac.compare_digest(attempt.guest_token or "", token_hash):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy lượt làm bài.")
    return attempt


def _question_counts(db: Session, exam_id: int, user_id: int | None = None) -> tuple[int, int]:
    total = db.scalar(select(func.count(Question.id)).where(Question.exam_id == exam_id)) or 0
    user = db.get(User, user_id) if user_id is not None else None
    accessible = total if user is not None and user.is_plus else min(total, FREE_QUESTION_LIMIT)
    return total, accessible


def _is_finished(attempt: Attempt) -> bool:
    return attempt.submitted_at is not None


@router.post("", response_model=AttemptStarted, status_code=status.HTTP_201_CREATED)
def create_attempt(
    payload: AttemptCreate,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AttemptStarted:
    exam = db.get(Exam, payload.exam_id)
    if exam is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy đề thi.")

    total, accessible = _question_counts(db, exam.id)
    started_at = datetime.now(timezone.utc)
    guest_token = secrets.token_urlsafe(32)
    attempt = Attempt(
        user_id=None,
        guest_name=payload.name,
        guest_token=hashlib.sha256(guest_token.encode("utf-8")).hexdigest(),
        exam_id=exam.id,
        answers={},
        marked=[],
        started_at=started_at,
        deadline=started_at + timedelta(minutes=exam.duration_minutes),
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)

    response.set_cookie(
        key=GUEST_COOKIE,
        value=guest_token,
        httponly=True,
        secure=request.url.scheme == "https",
        samesite="lax",
        path=f"/api/attempts/{attempt.id}",
    )
    return AttemptStarted(
        id=attempt.id,
        exam_id=attempt.exam_id,
        guest_name=attempt.guest_name or payload.name,
        total_questions=total,
        accessible_questions=accessible,
        deadline=_utc(attempt.deadline),
    )


@router.get("/{attempt_id}", response_model=AttemptDetail)
def get_attempt(attempt_id: int, request: Request, db: Session = Depends(get_db)) -> AttemptDetail:
    attempt = _get_owned_attempt(attempt_id, request, db)
    total, accessible = _question_counts(db, attempt.exam_id, attempt.user_id)
    questions = db.scalars(
        select(Question)
        .where(Question.exam_id == attempt.exam_id)
        .order_by(Question.position)
        .limit(accessible)
    ).all()
    visible_ids = {question.id for question in questions}
    visible_answers = {
        str(question_id): answer
        for question_id, answer in (attempt.answers or {}).items()
        if str(question_id).isdigit() and int(question_id) in visible_ids
    }
    visible_marked = [question_id for question_id in (attempt.marked or []) if question_id in visible_ids]
    return AttemptDetail(
        id=attempt.id,
        exam_id=attempt.exam_id,
        guest_name=attempt.guest_name,
        total_questions=total,
        accessible_questions=accessible,
        deadline=_utc(attempt.deadline),
        answers=visible_answers,
        marked=visible_marked,
        questions=[
            VisibleQuestion(id=question.id, position=question.position, content=question.content, options=question.options)
            for question in questions
        ],
    )


@router.put("/{attempt_id}", status_code=status.HTTP_204_NO_CONTENT)
def update_attempt(
    attempt_id: int,
    payload: AttemptUpdate,
    request: Request,
    db: Session = Depends(get_db),
) -> Response:
    attempt = _get_owned_attempt(attempt_id, request, db)
    if _is_finished(attempt):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Bài thi đã được nộp.")
    if _utc(attempt.deadline) <= datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Đã hết thời gian làm bài.")

    _, accessible = _question_counts(db, attempt.exam_id, attempt.user_id)
    visible_questions = db.scalars(
        select(Question).where(Question.exam_id == attempt.exam_id).order_by(Question.position).limit(accessible)
    ).all()
    visible_by_id = {question.id: question for question in visible_questions}

    for raw_id, answer_index in payload.answers.items():
        try:
            question_id = int(raw_id)
        except ValueError as error:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Mã câu hỏi không hợp lệ.") from error
        question = visible_by_id.get(question_id)
        if question is None:
            exists = db.scalar(
                select(Question.id).where(Question.id == question_id, Question.exam_id == attempt.exam_id)
            )
            if exists:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Câu hỏi này đang bị khóa.")
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Câu hỏi không thuộc đề thi.")
        if isinstance(answer_index, bool) or answer_index < 0 or answer_index >= len(question.options):
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Lựa chọn trả lời không hợp lệ.")
    marked_ids = set(payload.marked)
    for question_id in marked_ids:
        if question_id not in visible_by_id:
            exists = db.scalar(
                select(Question.id).where(Question.id == question_id, Question.exam_id == attempt.exam_id)
            )
            if exists:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Không thể đánh dấu câu hỏi đang bị khóa.")
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Câu hỏi không thuộc đề thi.")

    attempt.answers = {str(int(question_id)): answer for question_id, answer in payload.answers.items()}
    attempt.marked = sorted(marked_ids, key=lambda item: visible_by_id[item].position)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{attempt_id}/submit", response_model=SubmitResult)
def submit_attempt(attempt_id: int, request: Request, db: Session = Depends(get_db)) -> SubmitResult:
    attempt = _get_owned_attempt(attempt_id, request, db)
    _, accessible = _question_counts(db, attempt.exam_id, attempt.user_id)

    if _is_finished(attempt):
        return SubmitResult(
            correct_count=attempt.correct_count or 0,
            total_accessible=accessible,
            score=attempt.score or 0.0,
        )

    questions = db.scalars(
        select(Question)
        .where(Question.exam_id == attempt.exam_id)
        .order_by(Question.position)
        .limit(accessible)
    ).all()
    answers = attempt.answers or {}
    correct_count = sum(
        1
        for question in questions
        if question.correct_index is not None
        and answers.get(str(question.id), answers.get(question.id)) == question.correct_index
    )
    score = (
        float((Decimal(correct_count * 10) / Decimal(accessible)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
        if accessible
        else 0.0
    )
    attempt.correct_count = correct_count
    attempt.score = score
    attempt.submitted_at = datetime.now(timezone.utc)
    db.commit()
    return SubmitResult(correct_count=correct_count, total_accessible=accessible, score=score)
