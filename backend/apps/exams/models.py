import uuid
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone

ALLOWED_QUESTION_IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".svg"}


def normalize_private_asset_path(raw_path: str) -> str:
    """Validates and normalizes a safe relative asset path inside PRIVATE_REACTIVOS_ROOT."""
    text = str(raw_path or "").strip().replace("\\", "/")
    if not text:
        return ""
    if text.startswith("/") or ":" in text or text.startswith("http"):
        raise ValidationError(f"Ruta multimedia privada inválida: {raw_path!r}")
    parts = [p for p in text.split("/") if p]
    if not parts or any(p in {".", ".."} for p in parts):
        raise ValidationError(f"Ruta multimedia privada inválida: {raw_path!r}")
    normalized = "/".join(parts)
    if Path(normalized).suffix.lower() not in ALLOWED_QUESTION_IMAGE_EXTENSIONS:
        raise ValidationError(
            f"Extensión multimedia no permitida ({Path(normalized).suffix}): usa PNG, JPG, WEBP o SVG."
        )
    if len(normalized) > 255:
        raise ValidationError("La ruta multimedia excede 255 caracteres.")
    return normalized


def normalize_option_images_list(raw_list) -> list[str]:
    """Normalizes optional 4-slot option image paths ([] when empty, 4 normalized strings otherwise)."""
    if not raw_list:
        return []
    if not isinstance(raw_list, list) or len(raw_list) != 4:
        raise ValidationError({"option_images": "option_images debe estar vacío o tener exactamente 4 elementos."})
    normalized = [normalize_private_asset_path(item) for item in raw_list]
    return normalized if any(normalized) else []


class StudentStudyGoal(models.Model):
    """Stores the student's target university, area, exam date, and mastery target."""

    UNIVERSITY_CHOICES = (
        ("unam", "UNAM"),
        ("ipn", "IPN"),
        ("exani2", "EXANI-II"),
        ("uam", "UAM"),
        ("other", "Otra"),
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="study_goals",
    )
    target_university = models.CharField(
        max_length=32,
        choices=UNIVERSITY_CHOICES,
        default="unam",
    )
    target_area_id = models.CharField(max_length=48, default="area-1")
    target_career = models.CharField(max_length=150, blank=True, default="")
    exam_date = models.DateField(null=True, blank=True)
    target_score_pct = models.PositiveSmallIntegerField(default=80)
    daily_study_minutes = models.PositiveSmallIntegerField(default=60)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Student Study Goal"
        verbose_name_plural = "Student Study Goals"
        ordering = ("-updated_at",)
        constraints = [
            models.UniqueConstraint(
                fields=("user", "target_university", "target_area_id"),
                name="unique_student_goal_per_route",
            ),
        ]

    def clean(self):
        if not 40 <= self.target_score_pct <= 100:
            raise ValidationError({"target_score_pct": "Target score must be between 40 and 100."})
        if not 10 <= self.daily_study_minutes <= 600:
            raise ValidationError({"daily_study_minutes": "Daily minutes must be between 10 and 600."})

    def __str__(self) -> str:
        return f"StudyGoal({self.user.email}: {self.target_university}/{self.target_area_id})"


class ExamAttempt(models.Model):
    """Records a completed diagnostic, 120-question simulation, custom exam, or subject drill."""

    MODE_CHOICES = (
        ("diagnostico_simple", "Diagnóstico simple"),
        ("diagnostico_completo", "Diagnóstico completo"),
        ("simulador_120", "Simulador 120"),
        ("examen_personalizado", "Examen personalizado"),
        ("practica_asignatura", "Práctica por asignatura"),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="exam_attempts",
    )
    exam_mode = models.CharField(max_length=32, choices=MODE_CHOICES, default="simulador_120")
    university_id = models.CharField(max_length=32, default="unam")
    area_id = models.CharField(max_length=48, default="area-1")
    subject_id = models.CharField(max_length=64, blank=True, default="")
    title = models.CharField(max_length=200)
    total_questions = models.PositiveSmallIntegerField()
    correct_answers = models.PositiveSmallIntegerField()
    score_percent = models.FloatField(default=0.0)
    duration_seconds = models.PositiveIntegerField(default=0)
    timed_mode = models.BooleanField(default=True)
    subject_breakdown = models.JSONField(default=list, blank=True)
    weak_topics = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ("-created_at",)
        indexes = [
            models.Index(fields=("user", "-created_at")),
            models.Index(fields=("user", "exam_mode")),
        ]
        verbose_name = "Exam Attempt"
        verbose_name_plural = "Exam Attempts"

    def clean(self):
        if self.total_questions <= 0:
            raise ValidationError({"total_questions": "Total questions must be greater than zero."})
        if self.correct_answers > self.total_questions:
            raise ValidationError({"correct_answers": "Correct answers cannot exceed total questions."})

    def save(self, *args, **kwargs):
        self.full_clean()
        self.score_percent = round((self.correct_answers / self.total_questions) * 100.0, 2)
        super().save(*args, **kwargs)

    @property
    def equivalent_120(self) -> int:
        return round((self.score_percent / 100.0) * 120)

    def __str__(self) -> str:
        return f"{self.user.email} - {self.title} ({self.score_percent}%)"


class StudyActivityEvent(models.Model):
    """Logs real non-exam study actions (PDF guides, bibliographies, syllabus review)."""

    ACTIVITY_CHOICES = (
        ("guide_pdf", "Guía PDF"),
        ("bibliography_pdf", "Bibliografía"),
        ("subject_pdf", "Guía por Asignatura"),
        ("syllabus_review", "Revisión de Temario"),
        ("custom_config", "Configuración Personalizada"),
        ("practice_session", "Sesión de Práctica"),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="study_activities",
    )
    activity_type = models.CharField(max_length=32, choices=ACTIVITY_CHOICES, default="guide_pdf")
    university_id = models.CharField(max_length=32, default="unam")
    area_id = models.CharField(max_length=48, blank=True, default="area-1")
    subject_id = models.CharField(max_length=64, blank=True, default="")
    resource_title = models.CharField(max_length=200, blank=True, default="")
    duration_seconds = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ("-created_at",)
        indexes = [
            models.Index(fields=("user", "-created_at")),
        ]
        verbose_name = "Study Activity Event"
        verbose_name_plural = "Study Activity Events"

    def __str__(self) -> str:
        return f"{self.user.email} - {self.get_activity_type_display()} ({self.resource_title or self.university_id})"


class ExamQuestion(models.Model):
    """Stores curated exam questions privately in backend database for authenticated delivery."""

    PARAPHRASE_CHOICES = (
        ("raw_demo", "Demo original (sin parafrasear)"),
        ("paraphrased_ready", "Parafraseado verificado para producción"),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    university_id = models.CharField(max_length=32, default="unam", db_index=True)
    source_key = models.CharField(max_length=32, db_index=True)
    subject_id = models.CharField(max_length=64, db_index=True)
    subject_name = models.CharField(max_length=120)
    areas = models.JSONField(default=list, blank=True)
    source_modes = models.JSONField(default=list, blank=True)
    topic = models.CharField(max_length=255, blank=True, default="")
    learning_outcome = models.TextField(blank=True, default="")
    reading_title = models.CharField(max_length=255, blank=True, default="")
    reading_text = models.TextField(blank=True, default="")
    stem = models.TextField()
    stem_image = models.CharField(max_length=255, blank=True, default="")
    options = models.JSONField(default=list)
    option_images = models.JSONField(default=list, blank=True)
    correct_index = models.PositiveSmallIntegerField()
    explanation = models.TextField(blank=True, default="")
    explanation_image = models.CharField(max_length=255, blank=True, default="")
    option_feedbacks = models.JSONField(default=list, blank=True)
    sub_bucket = models.CharField(max_length=40, default="A1_pure_text")
    paraphrase_status = models.CharField(
        max_length=32,
        choices=PARAPHRASE_CHOICES,
        default="raw_demo",
        db_index=True,
    )
    source_file = models.CharField(max_length=255, blank=True, default="")
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("subject_id", "source_key")
        indexes = [
            models.Index(fields=("university_id", "subject_id", "is_active")),
            models.Index(fields=("paraphrase_status", "is_active")),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=("university_id", "subject_id", "source_key"),
                name="unique_exam_question_per_subject_key",
            ),
        ]
        verbose_name = "Exam Question"
        verbose_name_plural = "Exam Questions"

    def clean(self):
        if not isinstance(self.options, list) or len(self.options) != 4:
            raise ValidationError({"options": "Every question must have exactly 4 answer options."})
        if not 0 <= int(self.correct_index) <= 3:
            raise ValidationError({"correct_index": "correct_index must be between 0 and 3."})
        self.stem_image = normalize_private_asset_path(self.stem_image)
        self.explanation_image = normalize_private_asset_path(self.explanation_image)
        self.option_images = normalize_option_images_list(self.option_images)

    def __str__(self) -> str:
        return f"[{self.university_id.upper()}/{self.subject_id}] {self.source_key}: {self.stem[:60]}"


class ExamQuestionAsset(models.Model):
    """Stores private question images inside the database so zero question assets live in Git."""

    SLOT_CHOICES = (
        ("stem", "Enunciado"),
        ("explanation", "Explicación"),
        ("option-0", "Opción A"),
        ("option-1", "Opción B"),
        ("option-2", "Opción C"),
        ("option-3", "Opción D"),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    question = models.ForeignKey(
        ExamQuestion,
        on_delete=models.CASCADE,
        related_name="assets",
    )
    slot = models.CharField(max_length=16, choices=SLOT_CHOICES)
    content_type = models.CharField(max_length=64, default="image/png")
    original_filename = models.CharField(max_length=255, blank=True, default="")
    data = models.BinaryField()
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=("question", "slot"),
                name="unique_asset_per_question_slot",
            ),
        ]
        verbose_name = "Exam Question Asset"
        verbose_name_plural = "Exam Question Assets"

    def __str__(self) -> str:
        return f"{self.question_id} [{self.slot}] ({self.content_type})"
