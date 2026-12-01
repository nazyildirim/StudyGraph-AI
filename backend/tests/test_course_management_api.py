"""FastAPI HTTP tests using an isolated SQLite DB (no real credentials needed).

The existing graph repo's PostgreSQL advisory lock is disabled only in these
SQLite tests, because SQLite has no pg_advisory_xact_lock. Production code uses
its original lock/cycle validation unchanged.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.dependencies.auth import get_current_user
from app.database import get_db
from app.main import app
from app.models.base import Base
from app.models.user import User
from app.models.course import Course
from app.models.course_enrollment import CourseEnrollment
from app.models.learning_outcome_record import LearningOutcomeRecord
from app.models.prerequisite import Prerequisite
from app.models.assessment import Assessment
from app.models.student_assessment import StudentAssessment
from app.models.mastery_record import MasteryRecord
from app.repositories.learning_outcome_repository import SqlAlchemyLearningOutcomeRepository


@pytest.fixture()
def env(monkeypatch):
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(
        bind=engine,
        tables=[
            User.__table__, Course.__table__, CourseEnrollment.__table__,
            LearningOutcomeRecord.__table__, Prerequisite.__table__,
            Assessment.__table__, StudentAssessment.__table__, MasteryRecord.__table__,
        ],
    )
    monkeypatch.setattr(
        SqlAlchemyLearningOutcomeRepository,
        "_acquire_course_graph_lock", lambda self, course_id: None,
    )

    def session():
        with Session(engine, expire_on_commit=False) as db:
            yield db

    users = {}
    with Session(engine, expire_on_commit=False) as db:
        for name, role in [
            ("instructor", "instructor"), ("other", "instructor"),
            ("student", "student"), ("student2", "student"), ("admin", "admin")
        ]:
            u = User(
                email=f"{name}@example.com", hashed_password="hash", first_name=name,
                last_name="Test", role=role, is_active=True,
            )
            db.add(u)
            db.flush()
            users[name] = u.id
        db.commit()

    principal = {"id": users["instructor"]}

    def current_user():
        with Session(engine) as db:
            return db.get(User, principal["id"])

    app.dependency_overrides[get_current_user] = current_user
    app.dependency_overrides[get_db] = session
    yield TestClient(app), principal, users, engine
    app.dependency_overrides.clear()
    engine.dispose()


def as_user(principal, users, role):
    principal["id"] = users[role]


def test_course_creation_and_student_self_enrollment(env):
    client, principal, users, _ = env
    r = client.post("/api/v1/courses", json={"code": "CSE101", "title": "Algoritmalar"})
    assert r.status_code == 201, r.text
    course_id = r.json()["id"]
    assert r.json()["instructor_id"] == users["instructor"]
    assert client.get("/api/v1/courses").json()[0]["code"] == "CSE101"
    as_user(principal, users, "student")
    assert client.get("/api/v1/courses/mine").json() == []
    r = client.post(f"/api/v1/courses/{course_id}/enroll")
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "active"
    assert client.post(f"/api/v1/courses/{course_id}/enroll").status_code == 200
    assert client.get("/api/v1/courses/mine").json()[0]["is_enrolled"] is True
    assert client.post("/api/v1/courses", json={"code": "XX", "title": "No"}).status_code == 403
    assert client.post("/api/v1/courses/999/enroll").status_code == 404


def test_outcomes_prerequisites_cycles_and_ownership(env):
    client, principal, users, _ = env
    course = client.post("/api/v1/courses", json={"code": "TEST200", "title": "Test"}).json()
    cid = course["id"]
    first = client.post(f"/api/v1/courses/{cid}/outcomes", json={"code":"K1","title":"Temeller"})
    second = client.post(f"/api/v1/courses/{cid}/outcomes", json={"code":"K2","title":"Donguler"})
    assert first.status_code == 201, first.text
    assert second.status_code == 201, second.text
    assert client.post(f"/api/v1/courses/{cid}/outcomes", json={"code":"K1","title":"dup"}).status_code == 409
    a, b = first.json()["id"], second.json()["id"]
    r = client.post(f"/api/v1/courses/{cid}/prerequisites", json={
        "prerequisite_outcome_id":a, "dependent_outcome_id":b,
    })
    assert r.status_code == 201, r.text
    assert client.post(f"/api/v1/courses/{cid}/prerequisites", json={
        "prerequisite_outcome_id":b, "dependent_outcome_id":a,
    }).status_code == 409
    as_user(principal, users, "other")
    assert client.post(f"/api/v1/courses/{cid}/outcomes", json={"code":"K3","title":"no"}).status_code == 404
    assert client.get(f"/api/v1/courses/{cid}/class-report").status_code == 404
    as_user(principal, users, "student")
    assert client.get(f"/api/v1/courses/{cid}/class-report").status_code == 403


def test_class_report_real_database_rows(env):
    client, principal, users, engine = env
    cid = client.post("/api/v1/courses", json={"code":"REPORT", "title":"Analiz"}).json()["id"]
    oid = client.post(f"/api/v1/courses/{cid}/outcomes", json={"code":"K1", "title":"Kazanım"}).json()["id"]
    as_user(principal, users, "student")
    client.post(f"/api/v1/courses/{cid}/enroll")
    as_user(principal, users, "student2")
    client.post(f"/api/v1/courses/{cid}/enroll")
    with Session(engine) as db:
        exam = Assessment(course_id=cid, title="Sinav", assessment_type="diagnostic", created_by=users["instructor"])
        db.add(exam); db.flush()
        from datetime import datetime, timezone
        a = StudentAssessment(
            student_id=users["student"], assessment_id=exam.id, status="completed",
            score=80, completed_at=datetime.now(timezone.utc),
        )
        db.add(a)
        db.add(MasteryRecord(student_id=users["student"], learning_outcome_id=oid,
                            mastery_score=90, total_attempts=1))
        db.commit()
    as_user(principal, users, "instructor")
    r = client.get(f"/api/v1/courses/{cid}/class-report")
    assert r.status_code == 200, r.text
    report = r.json()
    assert report["student_count"] == 2
    assert report["completed_attempt_count"] == 1
    assert report["class_average_exam_score"] == 80
    assert report["outcomes"][0]["average_mastery_score"] == 90
    assert report["outcomes"][0]["assessed_student_count"] == 1
    unassessed = next(s for s in report["students"] if s["student_id"] == users["student2"])
    assert unassessed["average_exam_score"] is None
    assert unassessed["outcomes"][0]["mastery_score"] is None
