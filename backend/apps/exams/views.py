import uuid
from pathlib import Path

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Count, Q
from django.http import FileResponse, Http404, HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import EducationalRecordAccessLog, Profile, StudentGroup
from apps.exams.models import (
    ExamAttempt,
    ExamQuestion,
    ExamQuestionAsset,
    StudentStudyGoal,
    normalize_private_asset_path,
)
from apps.exams.permissions import IsTeacherOrVip
from apps.exams.serializers import (
    ExamAttemptSerializer,
    InstructorGroupSerializer,
    StudentStudyGoalSerializer,
    StudyActivityEventSerializer,
)
from apps.exams.services import (
    build_instructor_dashboard_payload,
    build_student_dashboard_payload,
    get_client_ip,
    serialize_goal,
)
from apps.exams.session_builder import build_secure_exam_session
from apps.payments.catalog import (
    get_active_routes_for_user,
    is_route_unlocked_for_user,
    user_has_full_vip_access,
)

QUESTION_IMAGE_CONTENT_TYPES = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
}
ALLOWED_ASSET_SLOTS = {"stem", "explanation", "option-0", "option-1", "option-2", "option-3"}

User = get_user_model()


class StudentDashboardView(APIView):
    """Returns full analytics payload for the authenticated student, filtered by Route if provided."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, *args, **kwargs):
        university_id = request.query_params.get("university_id") or "all"
        area_id = request.query_params.get("area_id") or "all"
        payload = build_student_dashboard_payload(
            request.user,
            request=request,
            exam_filter=university_id,
            area_filter=area_id,
        )
        return Response(payload, status=status.HTTP_200_OK)


class StudentStudyGoalView(APIView):
    """Retrieves or updates an authenticated student's Route-specific exam goal."""

    permission_classes = [permissions.IsAuthenticated]

    def _resolve_requested_route(self, request, payload=None):
        data = payload if isinstance(payload, dict) else {}
        uni = (
            data.get("target_university")
            or data.get("university_id")
            or request.query_params.get("university_id")
            or request.query_params.get("target_university")
            or ""
        ).strip().lower()
        area = (
            data.get("target_area_id")
            or data.get("area_id")
            or request.query_params.get("area_id")
            or request.query_params.get("target_area_id")
            or ""
        ).strip().lower()
        return uni, area

    def get(self, request, *args, **kwargs):
        uni, area = self._resolve_requested_route(request)
        if uni and area:
            goal = StudentStudyGoal.objects.filter(
                user=request.user,
                target_university__iexact=uni,
                target_area_id__iexact=area,
            ).first()
            return Response(
                serialize_goal(goal, target_university=uni, target_area_id=area),
                status=status.HTTP_200_OK,
            )

        goal = StudentStudyGoal.objects.filter(user=request.user).first()
        if goal is None:
            goal, _ = StudentStudyGoal.objects.get_or_create(
                user=request.user,
                target_university=uni or "unam",
                target_area_id=area or "area-1",
            )
        return Response(serialize_goal(goal), status=status.HTTP_200_OK)

    def patch(self, request, *args, **kwargs):
        req_uni, req_area = self._resolve_requested_route(request, payload=request.data)
        if req_uni and req_area:
            goal = StudentStudyGoal.objects.filter(
                user=request.user,
                target_university__iexact=req_uni,
                target_area_id__iexact=req_area,
            ).first()
            if goal is None:
                goal = StudentStudyGoal(
                    user=request.user,
                    target_university=req_uni,
                    target_area_id=req_area,
                )
        else:
            goal = StudentStudyGoal.objects.filter(user=request.user).first()
            if goal is None:
                goal = StudentStudyGoal(
                    user=request.user,
                    target_university=req_uni or "unam",
                    target_area_id=req_area or "area-1",
                )

        serializer = StudentStudyGoalSerializer(goal, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save(user=request.user)
        return Response(serialize_goal(serializer.instance), status=status.HTTP_200_OK)

    def put(self, request, *args, **kwargs):
        return self.patch(request, *args, **kwargs)


class ExamAttemptListCreateView(APIView):
    """Lists exam attempts or saves a completed diagnostic/simulator/custom/subject attempt."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, *args, **kwargs):
        attempts = ExamAttempt.objects.filter(user=request.user).order_by("-created_at")[:50]
        serializer = ExamAttemptSerializer(attempts, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request, *args, **kwargs):
        serializer = ExamAttemptSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        target_uni = serializer.validated_data.get("university_id") or "unam"
        target_area = serializer.validated_data.get("area_id") or None
        if not is_route_unlocked_for_user(request.user, target_uni, target_area):
            return Response(
                {
                    "detail": "Tu cuenta no tiene activo este plan de acceso para presentar o guardar evaluaciones.",
                    "code": "route_locked",
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        attempt = serializer.save(user=request.user)
        return Response(
            {
                "attempt": ExamAttemptSerializer(attempt).data,
                "dashboard": build_student_dashboard_payload(
                    request.user,
                    request=request,
                    exam_filter=target_uni,
                    area_filter=target_area or "all",
                ),
            },
            status=status.HTTP_201_CREATED,
        )


class GenerateExamSessionView(APIView):
    """Builds a protected exam question session from private DB storage for an unlocked Route."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, *args, **kwargs):
        data = request.data if isinstance(request.data, dict) else {}
        university_id = str(data.get("universityId") or data.get("university_id") or "unam").strip().lower()
        area_id = str(data.get("areaId") or data.get("area_id") or "area-1").strip().lower()

        if not is_route_unlocked_for_user(request.user, university_id, area_id):
            return Response(
                {
                    "detail": "Tu cuenta no tiene activo este plan de acceso para iniciar evaluaciones.",
                    "code": "route_locked",
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        session_payload = build_secure_exam_session(
            exam_mode=data.get("examMode") or data.get("exam_mode") or "simulador_120",
            university_id=university_id,
            area_id=area_id,
            area_number=str(data.get("areaNumber") or data.get("area_number") or area_id),
            subject_id=str(data.get("subjectId") or data.get("subject_id") or ""),
            subject_name=str(data.get("subjectName") or data.get("subject_name") or ""),
            allocations=data.get("allocations"),
            timed_mode=bool(data.get("timedMode") if "timedMode" in data else data.get("timed_mode", False)),
            title=str(data.get("title") or ""),
        )
        return Response(session_payload, status=status.HTTP_200_OK)


class ExamQuestionAssetView(APIView):
    """Streams authenticated, route-authorized images stored under PRIVATE_REACTIVOS_ROOT."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, question_id, slot, *args, **kwargs):
        clean_slot = (slot or "").strip().lower()
        if clean_slot not in ALLOWED_ASSET_SLOTS:
            raise Http404("Recurso multimedia no válido.")

        question = get_object_or_404(ExamQuestion, pk=question_id, is_active=True)

        if not user_has_full_vip_access(request.user):
            req_uni = (request.query_params.get("university_id") or "").strip().lower()
            req_area = (request.query_params.get("area_id") or "").strip().lower() or None
            if req_uni:
                if not is_route_unlocked_for_user(request.user, req_uni, req_area):
                    return Response(
                        {
                            "code": "route_locked",
                            "detail": "Tu cuenta no tiene activo este plan de acceso para consultar este recurso.",
                        },
                        status=status.HTTP_403_FORBIDDEN,
                    )
                if question.university_id not in {req_uni, "unam"}:
                    return Response(
                        {
                            "code": "route_locked",
                            "detail": "Este recurso multimedia no pertenece al plan de acceso solicitado.",
                        },
                        status=status.HTTP_403_FORBIDDEN,
                    )
            else:
                active_routes = get_active_routes_for_user(request.user)
                has_unam_shared_access = question.university_id == "unam" and bool(active_routes)
                if (
                    not is_route_unlocked_for_user(request.user, question.university_id, None)
                    and not has_unam_shared_access
                ):
                    return Response(
                        {
                            "code": "route_locked",
                            "detail": "Tu cuenta no tiene activo ningún plan de acceso para consultar este recurso.",
                        },
                        status=status.HTTP_403_FORBIDDEN,
                    )

        if clean_slot == "stem":
            raw_asset_path = question.stem_image
        elif clean_slot == "explanation":
            raw_asset_path = question.explanation_image
        else:
            opt_idx = int(clean_slot.split("-", 1)[1])
            opt_imgs = question.option_images if isinstance(question.option_images, list) else []
            raw_asset_path = opt_imgs[opt_idx] if opt_idx < len(opt_imgs) else ""

        try:
            rel_asset_path = normalize_private_asset_path(raw_asset_path)
        except ValidationError:
            raise Http404("Recurso multimedia inválido.")

        if not rel_asset_path:
            raise Http404("El reactivo no contiene una imagen en este apartado.")

        db_asset = ExamQuestionAsset.objects.filter(question=question, slot=clean_slot).first()
        if db_asset and db_asset.data:
            raw_bytes = bytes(db_asset.data)
            ctype = db_asset.content_type or "image/png"
            fname = db_asset.original_filename or f"{question_id}_{clean_slot}.png"
            response = HttpResponse(raw_bytes, content_type=ctype)
            response["Content-Disposition"] = f'inline; filename="{fname}"'
            response["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
            response["X-Content-Type-Options"] = "nosniff"
            if ctype == "image/svg+xml":
                response["Content-Security-Policy"] = "default-src 'none'; sandbox"
            return response

        private_root = Path(settings.PRIVATE_REACTIVOS_ROOT).resolve()
        target_file = (private_root / rel_asset_path).resolve()
        try:
            target_file.relative_to(private_root)
        except ValueError:
            raise Http404("Ruta multimedia inválida.")

        if not target_file.is_file():
            raise Http404("Archivo multimedia no encontrado.")

        ext = target_file.suffix.lower()
        content_type = QUESTION_IMAGE_CONTENT_TYPES.get(ext)
        if not content_type:
            raise Http404("Formato multimedia no permitido.")

        file_handle = open(target_file, "rb")
        try:
            response = FileResponse(file_handle, content_type=content_type)
            response["Content-Disposition"] = f'inline; filename="{target_file.name}"'
            response["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
            response["X-Content-Type-Options"] = "nosniff"
            if ext == ".svg":
                response["Content-Security-Policy"] = "default-src 'none'; sandbox"
            return response
        except Exception:
            file_handle.close()
            raise


class StudyActivityCreateView(APIView):
    """Records a study resource interaction (guide PDF, syllabus review, practice config)."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, *args, **kwargs):
        serializer = StudyActivityEventSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        event = serializer.save(user=request.user)
        return Response(StudyActivityEventSerializer(event).data, status=status.HTTP_201_CREATED)


class InstructorStudentProgressView(APIView):
    """Returns cohort analytics, KPIs, and paginated student summaries for authorized instructors."""

    permission_classes = [IsTeacherOrVip]

    def get(self, request, group_id="all", *args, **kwargs):
        query_group = (request.query_params.get("group_id") or group_id or "all").strip()
        if query_group not in {"all", "unassigned"}:
            try:
                query_group = str(uuid.UUID(query_group))
            except (ValueError, TypeError, AttributeError):
                return Response(
                    {"detail": "El identificador de grupo (group_id) debe ser un UUID válido, 'all' o 'unassigned'."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        try:
            page = int(request.query_params.get("page", 1))
            page_size = int(request.query_params.get("page_size", 25))
            if page < 1 or page_size < 1:
                raise ValueError("Invalid pagination values")
        except (ValueError, TypeError):
            return Response(
                {"detail": "Los parámetros de paginación (page y page_size) deben ser enteros positivos."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        exam_filter = request.query_params.get("exam_id") or "all"
        search = request.query_params.get("search") or ""
        payload = build_instructor_dashboard_payload(
            accessor=request.user,
            request=request,
            group_id=query_group,
            exam_filter=exam_filter,
            log_access=False,
            summary_only=True,
            page=page,
            page_size=page_size,
            search=search,
        )
        return Response(payload, status=status.HTTP_200_OK)


class InstructorStudentDetailView(APIView):
    """Returns full individual dashboard breakdown for one student and logs FERPA access."""

    permission_classes = [IsTeacherOrVip]

    def get(self, request, student_id, *args, **kwargs):
        student = get_object_or_404(
            User.objects.select_related("student_group", "profile").prefetch_related("study_goals"),
            pk=student_id,
            account_status="active",
        )
        is_hidden = False
        try:
            is_hidden = bool(student.profile.is_directory_hidden)
        except Profile.DoesNotExist:
            is_hidden = False
        if is_hidden and not (request.user.is_superuser or request.user.is_staff):
            return Response(
                {"detail": "Este estudiante ha restringido su visibilidad de directorio (FERPA Opt-Out)."},
                status=status.HTTP_403_FORBIDDEN,
            )

        exam_filter = request.query_params.get("exam_id") or "all"
        area_filter = request.query_params.get("area_id") or "all"
        EducationalRecordAccessLog.objects.create(
            accessor=request.user,
            student=student,
            endpoint=request.path,
            ip_address=get_client_ip(request),
            justification="Inspección individual en Dashboard de Instructores",
        )
        payload = build_student_dashboard_payload(
            student,
            request=request,
            exam_filter=exam_filter,
            area_filter=area_filter,
        )
        return Response(payload, status=status.HTTP_200_OK)


class InstructorStudentGroupView(APIView):
    """Lists, creates, renames, or deletes StudentGroups for organizing students."""

    permission_classes = [IsTeacherOrVip]

    def _resolve_group_uuid(self, raw_group_id):
        if raw_group_id is None or str(raw_group_id).strip() == "":
            return None, "Debes indicar el identificador del grupo (group_id)."
        try:
            return uuid.UUID(str(raw_group_id).strip()), None
        except (ValueError, TypeError, AttributeError):
            return None, "El identificador del grupo (group_id) no es un UUID válido."

    def _annotated_groups_queryset(self):
        return StudentGroup.objects.annotate(
            annotated_student_count=Count("students", filter=Q(students__account_status="active"))
        )

    def get(self, request, group_id=None, *args, **kwargs):
        if group_id is not None:
            parsed_id, error_msg = self._resolve_group_uuid(group_id)
            if error_msg:
                return Response({"detail": error_msg}, status=status.HTTP_400_BAD_REQUEST)
            group = self._annotated_groups_queryset().filter(pk=parsed_id).first()
            if group is None:
                return Response({"detail": "El grupo solicitado no existe."}, status=status.HTTP_404_NOT_FOUND)
            return Response(InstructorGroupSerializer(group).data, status=status.HTTP_200_OK)

        groups = self._annotated_groups_queryset().order_by("name")
        return Response(InstructorGroupSerializer(groups, many=True).data, status=status.HTTP_200_OK)

    def post(self, request, group_id=None, *args, **kwargs):
        if group_id is not None:
            return Response(
                {"detail": "Usa la ruta base de grupos para crear un grupo nuevo."},
                status=status.HTTP_405_METHOD_NOT_ALLOWED,
            )
        serializer = InstructorGroupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        group = serializer.save(created_by=request.user)
        return Response(InstructorGroupSerializer(group).data, status=status.HTTP_201_CREATED)

    def patch(self, request, group_id=None, *args, **kwargs):
        raw_id = group_id
        if raw_id is None and isinstance(request.data, dict):
            raw_id = request.data.get("group_id") or request.data.get("id")
        parsed_id, error_msg = self._resolve_group_uuid(raw_id)
        if error_msg:
            return Response({"detail": error_msg}, status=status.HTTP_400_BAD_REQUEST)

        group = self._annotated_groups_queryset().filter(pk=parsed_id).first()
        if group is None:
            return Response(
                {"detail": "El grupo seleccionado no existe o ya fue eliminado."},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = InstructorGroupSerializer(group, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated_group = serializer.save()
        return Response(InstructorGroupSerializer(updated_group).data, status=status.HTTP_200_OK)

    def put(self, request, group_id=None, *args, **kwargs):
        return self.patch(request, group_id=group_id, *args, **kwargs)

    def delete(self, request, group_id=None, *args, **kwargs):
        raw_id = group_id
        if raw_id is None:
            raw_id = request.query_params.get("group_id")
        if raw_id is None and isinstance(request.data, dict):
            raw_id = request.data.get("group_id") or request.data.get("id")
        parsed_id, error_msg = self._resolve_group_uuid(raw_id)
        if error_msg:
            return Response({"detail": error_msg}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            group = StudentGroup.objects.filter(pk=parsed_id).first()
            if group is None:
                return Response(
                    {"detail": "El grupo seleccionado no existe o ya fue eliminado."},
                    status=status.HTTP_404_NOT_FOUND,
                )
            unassigned_count = User.objects.filter(student_group=group, account_status="active").count()
            User.objects.filter(student_group=group).update(student_group=None)
            group_name = group.name
            group.delete()

        return Response(
            {
                "deleted": True,
                "id": str(parsed_id),
                "name": group_name,
                "unassigned_count": unassigned_count,
            },
            status=status.HTTP_200_OK,
        )


class InstructorAssignStudentGroupView(APIView):
    """Assigns one or multiple students to a group (or unassigns when group_id is null/empty)."""

    permission_classes = [IsTeacherOrVip]

    def post(self, request, *args, **kwargs):
        student_id = request.data.get("student_id")
        student_ids = request.data.get("student_ids")
        group_id = request.data.get("group_id")

        if student_ids is not None and not isinstance(student_ids, list):
            return Response(
                {"detail": "El campo student_ids debe ser una lista de UUIDs."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw_ids = []
        if isinstance(student_ids, list):
            raw_ids.extend(item for item in student_ids if item is not None and str(item).strip() != "")
        elif student_id:
            raw_ids.append(student_id)

        if not raw_ids:
            return Response(
                {"detail": "Debes indicar al menos un estudiante (student_id o student_ids)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        parsed_student_ids = []
        for raw_id in raw_ids:
            try:
                parsed_student_ids.append(uuid.UUID(str(raw_id).strip()))
            except (ValueError, TypeError, AttributeError):
                return Response(
                    {"detail": "Uno o más identificadores de estudiante no son UUIDs válidos."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        target_group = None
        if group_id is not None and str(group_id).strip().lower() not in {"", "none", "unassigned", "null"}:
            try:
                parsed_group_id = uuid.UUID(str(group_id).strip())
            except (ValueError, TypeError, AttributeError):
                return Response(
                    {"detail": "El identificador de grupo (group_id) no es un UUID válido."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            target_group = StudentGroup.objects.filter(pk=parsed_group_id).first()
            if target_group is None:
                return Response(
                    {"detail": "El grupo seleccionado ya no existe o fue eliminado."},
                    status=status.HTTP_404_NOT_FOUND,
                )

        with transaction.atomic():
            updated_count = User.objects.filter(
                pk__in=parsed_student_ids,
                account_status="active",
                is_staff=False,
                is_superuser=False,
            ).update(student_group=target_group)

        return Response(
            {
                "updated_count": updated_count,
                "group": (
                    {"id": str(target_group.id), "name": target_group.name}
                    if target_group
                    else None
                ),
            },
            status=status.HTTP_200_OK,
        )
