import json
from pathlib import Path
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.database import engine
from app.models import Base, Exam, Question

DATA_FILE = BACKEND_DIR / "data" / "de1.json"

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")


def seed_de1() -> None:
    with DATA_FILE.open("r", encoding="utf-8") as file:
        seed_data = json.load(file)

    Base.metadata.create_all(engine)

    with Session(engine) as session, session.begin():
        exam = session.scalar(select(Exam).where(Exam.title == seed_data["title"]))
        if exam is None:
            exam = Exam(title=seed_data["title"], duration_minutes=seed_data["duration_minutes"])
            session.add(exam)
            session.flush()
        else:
            exam.duration_minutes = seed_data["duration_minutes"]

        for question_data in seed_data["questions"]:
            question = session.scalar(
                select(Question).where(
                    Question.exam_id == exam.id,
                    Question.position == question_data["position"],
                )
            )
            if question is None:
                question = Question(exam_id=exam.id, position=question_data["position"])
                session.add(question)

            question.content = question_data["content"]
            question.options = question_data["options"]
            question.correct_index = question_data["correct_index"]

    print(f"Đã seed đề '{seed_data['title']}' với {len(seed_data['questions'])} câu (có thể chạy lại).")


if __name__ == "__main__":
    seed_de1()
