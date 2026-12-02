"""API contracts for course enrolment, curriculum management and class reports."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class StrictInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class CreateCourseRequest(StrictInput):
    code: str = Field(min_length=1, max_length=50)
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)


class CourseResponse(BaseModel):
    id: int
    code: str
    title: str
    description: str | None
    instructor_id: int
    is_active: bool
    is_enrolled: bool | None = None


class EnrollmentResponse(BaseModel):
    id: int
    course_id: int
    student_id: int
    status: str
    enrolled_at: datetime


class CreateOutcomeRequest(StrictInput):
    code: str = Field(min_length=1, max_length=50)
    title: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10000)
    order_index: int = Field(default=0, ge=0, le=2_147_483_647)


class OutcomeResponse(BaseModel):
    id: int
    course_id: int
    code: str
    title: str
    description: str | None
    order_index: int


class CreatePrerequisiteRequest(StrictInput):
    prerequisite_outcome_id: int = Field(ge=1, le=2_147_483_647)
    dependent_outcome_id: int = Field(ge=1, le=2_147_483_647)


class PrerequisiteResponse(BaseModel):
    id: int
    course_id: int
    prerequisite_outcome_id: int
    dependent_outcome_id: int


class StudentExamSummary(BaseModel):
    attempt_id: int
    assessment_type: str
    score: float
    completed_at: datetime


class StudentOutcomeSummary(BaseModel):
    learning_outcome_id: int
    code: str
    title: str
    mastery_score: float | None  # None means never assessed, not 0%.


class StudentClassReport(BaseModel):
    student_id: int
    first_name: str
    last_name: str
    email: str
    completed_attempt_count: int
    average_exam_score: float | None
    exams: list[StudentExamSummary]
    outcomes: list[StudentOutcomeSummary]


class ClassOutcomeSummary(BaseModel):
    learning_outcome_id: int
    code: str
    title: str
    assessed_student_count: int
    average_mastery_score: float | None


class ClassReportResponse(BaseModel):
    course_id: int
    course_code: str
    course_title: str
    student_count: int
    completed_attempt_count: int
    class_average_exam_score: float | None
    outcomes: list[ClassOutcomeSummary]
    students: list[StudentClassReport]
