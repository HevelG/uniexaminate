from django.apps import AppConfig


class ExamsConfig(AppConfig):
    """Configuration for the UniEXAMínate exam analytics & progress app."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.exams"
    verbose_name = "Exámenes y Progreso"
