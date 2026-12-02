"""Course administration and student enrolment, using existing persistence models.

Ownership is checked before viewing private class-level information or changing
curriculum. The existing graph repository performs PostgreSQL advisory locking
and cycle detection; this module deliberately does not reimplement the graph.
"""

from __future__ import annotations

from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.authorization.course_access_policy import CourseAccessPolicy
from app.authorization.ownership import (
    RESOURCE_NOT_FOUND_MESSAGE,
    ResourceNotFoundError,
    RoleAuthorizationError,
    parse_user_role,
)
from app.authorization.roles import Role
from app.models.assessment import Assessment
from app.models.course import Course
from app.models.course_enrollment import CourseEnrollment, EnrollmentStatus
from app.models.learning_outcome_record import LearningOutcomeRecord
from app.models.mastery_record import MasteryRecord
from app.models.student_assessment import StudentAssessment, StudentAssessmentStatus
from app.models.user import User
from app.repositories.course_enrollment_repository import SqlAlchemyCourseEnrollmentRepository
from app.repositories.course_repository import SqlAlchemyCourseRepository
from app.repositories.learning_outcome_repository import SqlAlchemyLearningOutcomeRepository
from app.repositories.errors import CourseCodeAlreadyExistsError, LearningOutcomeCodeAlreadyExistsError
from app.schemas.course_management import (
    ClassOutcomeSummary,
    ClassReportResponse,
    CourseResponse,
    CreateCourseRequest,
    CreateOutcomeRequest,
    CreatePrerequisiteRequest,
    EnrollmentResponse,
    OutcomeResponse,
    PrerequisiteResponse,
    StudentClassReport,
    StudentExamSummary,
    StudentOutcomeSummary,
)


class CourseManagementService:
    """Business layer for the four missing course-management features."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.courses = SqlAlchemyCourseRepository(db)
        self.enrollments = SqlAlchemyCourseEnrollmentRepository(db)
        self.outcomes = SqlAlchemyLearningOutcomeRepository(db)
        self.access = CourseAccessPolicy(
            course_repository=self.courses,
            enrollment_repository=self.enrollments,
        )

    @staticmethod
    def _role(user: User) -> Role:
        role = parse_user_role(user) if user is not None and user.is_active else None
        if role is None:
            raise RoleAuthorizationError("Insufficient role permissions.")
        return role

    @staticmethod
    def _course_response(course: Course, is_enrolled: bool | None = None) -> CourseResponse:
        return CourseResponse(
            id=course.id,
            code=course.code,
            title=course.title,
            description=course.description,
            instructor_id=course.instructor_id,
            is_active=course.is_active,
            is_enrolled=is_enrolled,
        )

    def list_courses(self, *, user: User, only_mine: bool = False) -> list[CourseResponse]:
        role = self._role(user)
        query = select(Course).where(Course.is_active.is_(True))
        enrolled_ids: set[int] = set()
        if role is Role.STUDENT:
            enrolled_ids = set(
                self.db.scalars(
                    select(CourseEnrollment.course_id).where(
                        CourseEnrollment.student_id == user.id,
                        CourseEnrollment.status == EnrollmentStatus.ACTIVE.value,
                    )
                ).all()
            )
            if only_mine:
                if not enrolled_ids:
                    return []
                query = query.where(Course.id.in_(enrolled_ids))
        elif role is Role.INSTRUCTOR:
            query = query.where(Course.instructor_id == user.id)
        # Admin can list all active courses.
        courses = self.db.scalars(query.order_by(Course.id.asc())).all()
        return [
            self._course_response(
                item,
                is_enrolled=item.id in enrolled_ids if role is Role.STUDENT else None,
            )
            for item in courses
        ]

    def create_course(self, *, user: User, payload: CreateCourseRequest) -> CourseResponse:
        if self._role(user) not in (Role.INSTRUCTOR, Role.ADMIN):
            raise RoleAuthorizationError("Only instructors and admins can create courses.")
        code = payload.code.strip().upper()
        if self.courses.get_by_code(code) is not None:
            raise CourseCodeAlreadyExistsError(code)
        course = self.courses.create(
            code=code,
            title=payload.title.strip(),
            description=payload.description,
            instructor_id=user.id,
        )
        return self._course_response(course)

    def enroll(self, *, user: User, course_id: int) -> EnrollmentResponse:
        if self._role(user) is not Role.STUDENT:
            raise RoleAuthorizationError("Only students can enroll in courses.")
        course = self.courses.get_by_id(course_id)
        if course is None or not course.is_active:
            raise ResourceNotFoundError(RESOURCE_NOT_FOUND_MESSAGE)
        previous = self.enrollments.get(user.id, course_id)
        if previous is not None:
            if previous.status != EnrollmentStatus.ACTIVE.value:
                previous.status = EnrollmentStatus.ACTIVE.value
                self.db.commit()
            return EnrollmentResponse.model_validate(
                {
                    "id": previous.id,
                    "course_id": previous.course_id,
                    "student_id": previous.student_id,
                    "status": previous.status,
                    "enrolled_at": previous.enrolled_at,
                }
            )
        enrollment = self.enrollments.create(student_id=user.id, course_id=course_id)
        return EnrollmentResponse(
            id=enrollment.id,
            course_id=enrollment.course_id,
            student_id=enrollment.student_id,
            status=enrollment.status,
            enrolled_at=enrollment.enrolled_at,
        )

    def create_outcome(
        self, *, user: User, course_id: int, payload: CreateOutcomeRequest
    ) -> OutcomeResponse:
        self.access.check_manage_access(user, course_id)
        if any(item.code == payload.code.strip() for item in self.outcomes.list_by_course(course_id)):
            raise LearningOutcomeCodeAlreadyExistsError(payload.code)
        try:
            outcome = self.outcomes.create_outcome(
                course_id=course_id,
                code=payload.code.strip(),
                title=payload.title.strip(),
                description=payload.description,
                order_index=payload.order_index,
            )
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return OutcomeResponse(
            id=outcome.id,
            course_id=outcome.course_id,
            code=outcome.code,
            title=outcome.title,
            description=outcome.description,
            order_index=outcome.order_index,
        )

    def create_prerequisite(
        self, *, user: User, course_id: int, payload: CreatePrerequisiteRequest
    ) -> PrerequisiteResponse:
        self.access.check_manage_access(user, course_id)
        try:
            edge = self.outcomes.add_prerequisite(
                course_id=course_id,
                prerequisite_outcome_id=payload.prerequisite_outcome_id,
                dependent_outcome_id=payload.dependent_outcome_id,
            )
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return PrerequisiteResponse(
            id=edge.id,
            course_id=edge.course_id,
            prerequisite_outcome_id=edge.prerequisite_outcome_id,
            dependent_outcome_id=edge.dependent_outcome_id,
        )

    def class_report(self, *, user: User, course_id: int) -> ClassReportResponse:
        course = self.access.check_manage_access(user, course_id)

        roster = self.db.execute(
            select(User)
            .join(CourseEnrollment, CourseEnrollment.student_id == User.id)
            .where(
                CourseEnrollment.course_id == course_id,
                CourseEnrollment.status == EnrollmentStatus.ACTIVE.value,
                User.role == Role.STUDENT.value,
                User.is_active.is_(True),
            )
            .order_by(User.id.asc())
        ).scalars().all()
        students_by_id = {student.id: student for student in roster}
        student_ids = list(students_by_id)
        outcomes = self.outcomes.list_by_course(course_id)
        attempts_by_student: dict[int, list[StudentExamSummary]] = defaultdict(list)
        mastery_by_student: dict[int, dict[int, float]] = defaultdict(dict)

        if student_ids:
            attempts = self.db.execute(
                select(StudentAssessment, Assessment.assessment_type)
                .join(Assessment, Assessment.id == StudentAssessment.assessment_id)
                .where(
                    Assessment.course_id == course_id,
                    StudentAssessment.student_id.in_(student_ids),
                    StudentAssessment.status == StudentAssessmentStatus.COMPLETED.value,
                    StudentAssessment.score.is_not(None),
                    StudentAssessment.completed_at.is_not(None),
                )
                .order_by(StudentAssessment.completed_at.asc(), StudentAssessment.id.asc())
            ).all()
            for attempt, assessment_type in attempts:
                attempts_by_student[attempt.student_id].append(
                    StudentExamSummary(
                        attempt_id=attempt.id,
                        assessment_type=assessment_type,
                        score=attempt.score,
                        completed_at=attempt.completed_at,
                    )
                )

            mastery_rows = self.db.execute(
                select(MasteryRecord)
                .join(
                    LearningOutcomeRecord,
                    LearningOutcomeRecord.id == MasteryRecord.learning_outcome_id,
                )
                .where(
                    LearningOutcomeRecord.course_id == course_id,
                    MasteryRecord.student_id.in_(student_ids),
                )
            ).scalars().all()
            for rec in mastery_rows:
                mastery_by_student[rec.student_id][rec.learning_outcome_id] = rec.mastery_score

        students: list[StudentClassReport] = []
        all_scores: list[float] = []
        for person in roster:
            exams = attempts_by_student[person.id]
            scores = [exam.score for exam in exams]
            all_scores.extend(scores)
            students.append(
                StudentClassReport(
                    student_id=person.id,
                    first_name=person.first_name,
                    last_name=person.last_name,
                    email=person.email,
                    completed_attempt_count=len(exams),
                    average_exam_score=round(sum(scores) / len(scores), 2) if scores else None,
                    exams=exams,
                    outcomes=[
                        StudentOutcomeSummary(
                            learning_outcome_id=outcome.id,
                            code=outcome.code,
                            title=outcome.title,
                            mastery_score=mastery_by_student[person.id].get(outcome.id),
                        )
                        for outcome in outcomes
                    ],
                )
            )

        outcome_summaries: list[ClassOutcomeSummary] = []
        for outcome in outcomes:
            scores = [
                rows[outcome.id]
                for rows in mastery_by_student.values()
                if outcome.id in rows
            ]
            outcome_summaries.append(
                ClassOutcomeSummary(
                    learning_outcome_id=outcome.id,
                    code=outcome.code,
                    title=outcome.title,
                    assessed_student_count=len(scores),
                    average_mastery_score=round(sum(scores) / len(scores), 2)
                    if scores else None,
                )
            )
        return ClassReportResponse(
            course_id=course.id,
            course_code=course.code,
            course_title=course.title,
            student_count=len(roster),
            completed_attempt_count=len(all_scores),
            class_average_exam_score=round(sum(all_scores) / len(all_scores), 2)
            if all_scores else None,
            outcomes=outcome_summaries,
            students=students,
        )
