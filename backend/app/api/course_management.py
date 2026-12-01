"""Authenticated course management, self-enrolment, curriculum and class reports."""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException, Path, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import get_current_user
from app.api.routing import SanitizedValidationRoute
from app.authorization.ownership import ResourceNotFoundError, RoleAuthorizationError
from app.core.security.tokens import MAX_PG_INT32, MIN_USER_ID
from app.database import get_db
from app.models.user import User
from app.repositories.errors import (
    CourseCodeAlreadyExistsError,
    CrossCourseReferenceError,
    CyclicPrerequisiteError,
    EnrollmentAlreadyExistsError,
    LearningOutcomeCodeAlreadyExistsError,
    PrerequisiteAlreadyExistsError,
    RelatedRecordNotFoundError,
)
from app.schemas.course_management import (
    ClassReportResponse,
    CourseResponse,
    CreateCourseRequest,
    CreateOutcomeRequest,
    CreatePrerequisiteRequest,
    EnrollmentResponse,
    OutcomeResponse,
    PrerequisiteResponse,
)
from app.services.course_management_service import CourseManagementService

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Course Management"], route_class=SanitizedValidationRoute)


def service_from_db(db: Session = Depends(get_db)) -> CourseManagementService:
    return CourseManagementService(db)


def safe_error(exc: Exception) -> HTTPException:
    """Don't expose DB details or records belonging to another instructor."""
    if isinstance(exc, RoleAuthorizationError):
        return HTTPException(status_code=403, detail="Insufficient permissions.")
    if isinstance(exc, (ResourceNotFoundError, CrossCourseReferenceError, RelatedRecordNotFoundError)):
        return HTTPException(status_code=404, detail="Resource not found.")
    if isinstance(exc, (CourseCodeAlreadyExistsError, EnrollmentAlreadyExistsError,
                        LearningOutcomeCodeAlreadyExistsError, PrerequisiteAlreadyExistsError,
                        CyclicPrerequisiteError)):
        return HTTPException(status_code=409, detail=str(exc))
    logger.error("Unexpected error in course management: exception_type=%s", type(exc).__name__)
    return HTTPException(status_code=500, detail="Internal server error.")


@router.get("/courses", response_model=list[CourseResponse])
def list_courses(
    user: User = Depends(get_current_user),
    service: CourseManagementService = Depends(service_from_db),
) -> list[CourseResponse]:
    try:
        return service.list_courses(user=user)
    except Exception as exc:
        raise safe_error(exc) from exc


@router.get("/courses/mine", response_model=list[CourseResponse])
def list_my_courses(
    user: User = Depends(get_current_user),
    service: CourseManagementService = Depends(service_from_db),
) -> list[CourseResponse]:
    try:
        return service.list_courses(user=user, only_mine=True)
    except Exception as exc:
        raise safe_error(exc) from exc


@router.post("/courses", response_model=CourseResponse, status_code=status.HTTP_201_CREATED)
def create_course(
    payload: CreateCourseRequest,
    user: User = Depends(get_current_user),
    service: CourseManagementService = Depends(service_from_db),
) -> CourseResponse:
    try:
        return service.create_course(user=user, payload=payload)
    except Exception as exc:
        raise safe_error(exc) from exc


@router.post("/courses/{course_id}/enroll", response_model=EnrollmentResponse, status_code=200)
def enroll_in_course(
    course_id: int = Path(ge=MIN_USER_ID, le=MAX_PG_INT32),
    user: User = Depends(get_current_user),
    service: CourseManagementService = Depends(service_from_db),
) -> EnrollmentResponse:
    try:
        return service.enroll(user=user, course_id=course_id)
    except Exception as exc:
        raise safe_error(exc) from exc


@router.post("/courses/{course_id}/outcomes", response_model=OutcomeResponse, status_code=201)
def create_course_outcome(
    payload: CreateOutcomeRequest,
    course_id: int = Path(ge=MIN_USER_ID, le=MAX_PG_INT32),
    user: User = Depends(get_current_user),
    service: CourseManagementService = Depends(service_from_db),
) -> OutcomeResponse:
    try:
        return service.create_outcome(user=user, course_id=course_id, payload=payload)
    except Exception as exc:
        raise safe_error(exc) from exc


@router.post("/courses/{course_id}/prerequisites", response_model=PrerequisiteResponse, status_code=201)
def create_course_prerequisite(
    payload: CreatePrerequisiteRequest,
    course_id: int = Path(ge=MIN_USER_ID, le=MAX_PG_INT32),
    user: User = Depends(get_current_user),
    service: CourseManagementService = Depends(service_from_db),
) -> PrerequisiteResponse:
    try:
        return service.create_prerequisite(user=user, course_id=course_id, payload=payload)
    except Exception as exc:
        raise safe_error(exc) from exc


@router.get("/courses/{course_id}/class-report", response_model=ClassReportResponse)
def get_course_class_report(
    course_id: int = Path(ge=MIN_USER_ID, le=MAX_PG_INT32),
    user: User = Depends(get_current_user),
    service: CourseManagementService = Depends(service_from_db),
) -> ClassReportResponse:
    try:
        return service.class_report(user=user, course_id=course_id)
    except Exception as exc:
        raise safe_error(exc) from exc
