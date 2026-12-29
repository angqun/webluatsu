from datetime import datetime

from pydantic import BaseModel, Field, field_validator


class ExamSummary(BaseModel):
    id: int
    title: str
    duration_minutes: int
    total_questions: int


class AttemptCreate(BaseModel):
    exam_id: int
    name: str = Field(min_length=1, max_length=255)

    @field_validator("name")
    @classmethod
    def name_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Tên không được để trống.")
        return value


class AttemptStarted(BaseModel):
    id: int
    exam_id: int
    guest_name: str
    total_questions: int
    accessible_questions: int
    deadline: datetime


class VisibleQuestion(BaseModel):
    id: int
    position: int
    content: str
    options: list


class AttemptDetail(BaseModel):
    id: int
    exam_id: int
    guest_name: str | None
    total_questions: int
    accessible_questions: int
    deadline: datetime
    answers: dict[str, int]
    marked: list[int]
    questions: list[VisibleQuestion]


class AttemptUpdate(BaseModel):
    answers: dict[str, int]
    marked: list[int]


class SubmitResult(BaseModel):
    correct_count: int
    total_accessible: int
    score: float


