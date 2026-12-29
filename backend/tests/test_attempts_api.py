from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.engine import URL
from sqlalchemy.orm import Session
from sqlalchemy import create_engine

from app.database import get_db
from app.main import app
from app.models import Attempt, Base, Exam, Question


@pytest.fixture
def test_engine(tmp_path):
    engine = create_engine(
        URL.create("sqlite+pysqlite", database=str(tmp_path / "api-test.sqlite3")),
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        exam = Exam(title="Đề kiểm thử", duration_minutes=30)
        db.add(exam)
        db.flush()
        db.add_all(
            [
                Question(
                    exam_id=exam.id,
                    position=position,
                    content=f"Câu kiểm thử {position}",
                    options=["A", "B", "C", "D"],
                    correct_index=(position - 1) % 4,
                )
                for position in range(1, 9)
            ]
        )
        db.commit()
    yield engine
    engine.dispose()


@pytest.fixture
def client(test_engine):
    def override_get_db():
        with Session(test_engine) as db:
            yield db

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def start_attempt(client: TestClient) -> dict:
    response = client.post("/api/attempts", json={"exam_id": 1, "name": "Người làm thử"})
    assert response.status_code == 201
    assert response.cookies.get("guest_token")
    return response.json()


def test_list_exams_includes_question_count(client: TestClient):
    response = client.get("/api/exams")

    assert response.status_code == 200
    assert response.json() == [
        {"id": 1, "title": "Đề kiểm thử", "duration_minutes": 30, "total_questions": 8}
    ]


def test_create_attempt_sets_httponly_cookie_and_guest_details(client: TestClient):
    response = client.post("/api/attempts", json={"exam_id": 1, "name": "  Lan  "})

    assert response.status_code == 201
    assert response.json()["guest_name"] == "Lan"
    assert response.json()["total_questions"] == 8
    assert response.json()["accessible_questions"] == 5
    assert "guest_token" not in response.json()
    assert "httponly" in response.headers["set-cookie"].lower()


def test_attempt_is_private_and_free_user_only_receives_first_five(client: TestClient):
    attempt = start_attempt(client)
    response = client.get(f"/api/attempts/{attempt['id']}")

    assert response.status_code == 200
    body = response.json()
    assert body["total_questions"] == 8
    assert body["accessible_questions"] == 5
    assert [question["position"] for question in body["questions"]] == [1, 2, 3, 4, 5]
    assert all("correct_index" not in question for question in body["questions"])

    other_client = TestClient(app)
    forbidden = other_client.get(f"/api/attempts/{attempt['id']}")
    assert forbidden.status_code == 404


def test_get_does_not_return_stale_locked_answers(client: TestClient, test_engine):
    attempt = start_attempt(client)
    with Session(test_engine) as db:
        row = db.get(Attempt, attempt["id"])
        locked_id = db.scalar(select(Question.id).where(Question.position == 6))
        row.answers = {str(locked_id): 2}
        row.marked = [locked_id]
        db.commit()

    detail = client.get(f"/api/attempts/{attempt['id']}").json()
    assert detail["answers"] == {}
    assert detail["marked"] == []


def test_update_saves_answers_and_marks_but_rejects_locked_question(client: TestClient, test_engine):
    attempt = start_attempt(client)
    visible = client.get(f"/api/attempts/{attempt['id']}").json()["questions"]
    allowed_id = visible[0]["id"]
    with Session(test_engine) as db:
        locked_id = db.scalar(select(Question.id).where(Question.position == 6))

    rejected = client.put(
        f"/api/attempts/{attempt['id']}",
        json={"answers": {str(locked_id): 1}, "marked": []},
    )
    assert rejected.status_code == 403

    saved = client.put(
        f"/api/attempts/{attempt['id']}",
        json={"answers": {str(allowed_id): 2}, "marked": [allowed_id]},
    )
    assert saved.status_code == 204
    detail = client.get(f"/api/attempts/{attempt['id']}").json()
    assert detail["answers"] == {str(allowed_id): 2}
    assert detail["marked"] == [allowed_id]


def test_update_rejects_expired_attempt(client: TestClient, test_engine):
    attempt = start_attempt(client)
    with Session(test_engine) as db:
        row = db.get(Attempt, attempt["id"])
        row.deadline = datetime.now(timezone.utc) - timedelta(seconds=1)
        db.commit()

    response = client.put(f"/api/attempts/{attempt['id']}", json={"answers": {}, "marked": []})
    assert response.status_code == 409


def test_submit_scores_only_accessible_questions_and_is_idempotent(client: TestClient, test_engine):
    attempt = start_attempt(client)
    visible = client.get(f"/api/attempts/{attempt['id']}").json()["questions"]
    answers = {str(question["id"]): (question["position"] - 1) % 4 for question in visible}
    saved = client.put(f"/api/attempts/{attempt['id']}", json={"answers": answers, "marked": []})
    assert saved.status_code == 204

    first = client.post(f"/api/attempts/{attempt['id']}/submit")
    assert first.status_code == 200
    assert first.json() == {"correct_count": 5, "total_accessible": 5, "score": 10.0}

    with Session(test_engine) as db:
        question = db.scalar(select(Question).where(Question.position == 1))
        question.correct_index = 3
        db.commit()

    second = client.post(f"/api/attempts/{attempt['id']}/submit")
    assert second.status_code == 200
    assert second.json() == first.json()

    update_after_submit = client.put(f"/api/attempts/{attempt['id']}", json={"answers": {}, "marked": []})
    assert update_after_submit.status_code == 409


def test_submit_rounds_score_to_two_decimal_places(client: TestClient, test_engine):
    with Session(test_engine) as db:
        exam = Exam(title="Đề ba câu", duration_minutes=10)
        db.add(exam)
        db.flush()
        db.add_all(
            [
                Question(
                    exam_id=exam.id,
                    position=position,
                    content=f"Câu tính điểm {position}",
                    options=["A", "B"],
                    correct_index=0,
                )
                for position in range(1, 4)
            ]
        )
        db.commit()
        exam_id = exam.id

    start = client.post("/api/attempts", json={"exam_id": exam_id, "name": "Người làm thử"})
    assert start.status_code == 201
    attempt_id = start.json()["id"]
    questions = client.get(f"/api/attempts/{attempt_id}").json()["questions"]
    answers = {str(question["id"]): 0 for question in questions[:2]}
    assert client.put(f"/api/attempts/{attempt_id}", json={"answers": answers, "marked": []}).status_code == 204

    result = client.post(f"/api/attempts/{attempt_id}/submit")
    assert result.status_code == 200
    assert result.json() == {"correct_count": 2, "total_accessible": 3, "score": 6.67}


def test_attempt_routes_require_owner_cookie(client: TestClient):
    attempt = start_attempt(client)
    client.cookies.clear()

    assert client.get(f"/api/attempts/{attempt['id']}").status_code == 404
    assert client.put(f"/api/attempts/{attempt['id']}", json={"answers": {}, "marked": []}).status_code == 404
    assert client.post(f"/api/attempts/{attempt['id']}/submit").status_code == 404
