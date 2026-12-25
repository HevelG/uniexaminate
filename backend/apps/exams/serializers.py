from django.db import connection
from django.utils import timezone
from rest_framework import serializers

from apps.accounts.models import StudentGroup
from apps.exams.models import ExamAttempt, StudentStudyGoal, StudyActivityEvent

GOAL_AREAS_BY_UNIVERSITY = {
    "unam": {"area-1", "area-2", "area-3", "area-4"},
    "ipn": {"ipn-iycfm", "ipn-cmb", "ipn-csa"},
    "exani2": {"exani2-ing", "exani2-salud", "exani2-sociales", "exani2-humanidades"},
}


class StudentStudyGoalSerializer(serializers.ModelSerializer):
    """Validates and serializes the student's target university, area, and exam date."""

    days_remaining = serializers.SerializerMethodField()

    class Meta:
        model = StudentStudyGoal
        fields = (
            "target_university",
            "target_area_id",
            "target_career",
            "exam_date",
            "target_score_pct",
            "daily_study_minutes",
            "days_remaining",
            "updated_at",
        )
        read_only_fields = ("updated_at", "days_remaining")
        validators = []

    def get_days_remaining(self, obj):
        if not obj or not obj.exam_date:
            return None
        delta = (obj.exam_date - timezone.localdate()).days
        return max(0, delta)

    def validate_target_score_pct(self, value):
        if not 40 <= value <= 100:
            raise serializers.ValidationError("La meta de puntaje debe estar entre 40% y 100%.")
        return value

    def validate_daily_study_minutes(self, value):
        if not 10 <= value <= 600:
            raise serializers.ValidationError("Los minutos diarios deben estar entre 10 y 600.")
        return value

    def validate(self, attrs):
        uni = (
            attrs.get("target_university")
            or getattr(self.instance, "target_university", None)
            or "unam"
        ).strip().lower()
        area = (
            attrs.get("target_area_id")
            or getattr(self.instance, "target_area_id", None)
            or ""
        ).strip().lower()

        if "target_university" in attrs:
            attrs["target_university"] = uni
        if "target_area_id" in attrs:
            attrs["target_area_id"] = area

        valid_areas = GOAL_AREAS_BY_UNIVERSITY.get(uni)
        if valid_areas is not None and area not in valid_areas:
            raise serializers.ValidationError(
                {
                    "target_area_id": (
                        f"El área '{area or 'vacía'}' no corresponde a la universidad seleccionada ({uni.upper()})."
                    )
                }
            )
        if valid_areas is None and not area:
            raise serializers.ValidationError(
                {"target_area_id": "Debes seleccionar un área o perfil de estudio."}
            )
        return attrs


class ExamAttemptSerializer(serializers.ModelSerializer):
    """Validates and serializes diagnostic, 120-question simulator, custom, and subject attempts."""

    equivalent_120 = serializers.IntegerField(read_only=True)

    class Meta:
        model = ExamAttempt
        fields = (
            "id",
            "exam_mode",
            "university_id",
            "area_id",
            "subject_id",
            "title",
            "total_questions",
            "correct_answers",
            "score_percent",
            "equivalent_120",
            "duration_seconds",
            "timed_mode",
            "subject_breakdown",
            "weak_topics",
            "created_at",
        )
        read_only_fields = ("id", "score_percent", "equivalent_120", "created_at")

    def validate(self, attrs):
        total = attrs.get("total_questions", getattr(self.instance, "total_questions", 0))
        correct = attrs.get("correct_answers", getattr(self.instance, "correct_answers", 0))
        if total <= 0 or total > 240:
            raise serializers.ValidationError({"total_questions": "El total de reactivos debe estar entre 1 y 240."})
        if correct < 0 or correct > total:
            raise serializers.ValidationError({"correct_answers": "Los aciertos no pueden superar el total de reactivos."})

        breakdown = attrs.get("subject_breakdown", [])
        if breakdown and not isinstance(breakdown, list):
            raise serializers.ValidationError({"subject_breakdown": "Debe ser una lista de asignaturas."})
        weak = attrs.get("weak_topics", [])
        if weak and not isinstance(weak, list):
            raise serializers.ValidationError({"weak_topics": "Debe ser una lista de temas."})
        return attrs


class StudyActivityEventSerializer(serializers.ModelSerializer):
    """Validates and logs non-exam study events (guides, bibliographies, syllabus views)."""

    class Meta:
        model = StudyActivityEvent
        fields = (
            "id",
            "activity_type",
            "university_id",
            "area_id",
            "subject_id",
            "resource_title",
            "duration_seconds",
            "created_at",
        )
        read_only_fields = ("id", "created_at")


class InstructorGroupSerializer(serializers.ModelSerializer):
    """Serializes student groups with member count and case-insensitive uniqueness."""

    student_count = serializers.SerializerMethodField()

    class Meta:
        model = StudentGroup
        fields = ("id", "name", "student_count", "created_at")
        read_only_fields = ("id", "student_count", "created_at")

    def get_student_count(self, obj):
        if hasattr(obj, "annotated_student_count"):
            return obj.annotated_student_count
        return obj.students.filter(account_status="active").count()

    def validate_name(self, value):
        cleaned = (value or "").strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError("El nombre del grupo debe tener al menos 2 caracteres.")
        qs = StudentGroup.objects.all()
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.filter(name__iexact=cleaned).exists():
            raise serializers.ValidationError("Ya existe un grupo con ese nombre.")
        # SQLite's LIKE/LOWER is ASCII-only; guard non-ASCII Spanish accents (Á/á, Ñ/ñ) locally in SQLite
        if connection.vendor == "sqlite" and not cleaned.isascii():
            normalized = cleaned.casefold()
            if any((existing or "").strip().casefold() == normalized for existing in qs.values_list("name", flat=True)):
                raise serializers.ValidationError("Ya existe un grupo con ese nombre.")
        return cleaned
