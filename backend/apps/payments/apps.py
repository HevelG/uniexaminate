from django.apps import AppConfig


class PaymentsConfig(AppConfig):
    """Configuration for UniEXAMínate sandbox checkout & payment history."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.payments"
    verbose_name = "Pagos y Suscripciones"
