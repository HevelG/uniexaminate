import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone


class PaymentTransaction(models.Model):
    """Stores subscription purchases, 30%-off route add-ons, and university-switch fees."""

    PLAN_CHOICES = (
        ("mensual-49", "Plan de acceso Mensual ($49 MXN)"),
        ("semestral-249", "Plan de acceso Semestral ($249 MXN)"),
        ("anual-469", "Plan de acceso Anual ($469 MXN)"),
        ("switch-29", "Cambio de Universidad ($29 MXN)"),
    )
    KIND_CHOICES = (
        ("subscription_initial", "Plan de Acceso Principal"),
        ("bundle", "Plan + Accesos Adicionales (30% DTO)"),
        ("route_addon", "Acceso Adicional (30% DTO)"),
        ("university_switch", "Cambio de Universidad ($29 MXN)"),
    )
    METHOD_CHOICES = (
        ("card", "Tarjeta Bancaria"),
        ("spei", "Transferencia SPEI"),
        ("oxxo", "Pago en OXXO"),
    )
    STATUS_CHOICES = (
        ("completed", "Completado"),
        ("pending", "Pendiente"),
        ("cancelled", "Cancelado"),
        ("refunded", "Reembolsado"),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="payment_transactions",
    )
    folio = models.CharField(max_length=40, unique=True)
    transaction_kind = models.CharField(
        max_length=32,
        choices=KIND_CHOICES,
        default="subscription_initial",
    )
    plan_code = models.CharField(max_length=32, choices=PLAN_CHOICES)
    plan_name = models.CharField(max_length=120)
    routes_summary = models.JSONField(default=list, blank=True)
    payment_method = models.CharField(max_length=16, choices=METHOD_CHOICES, default="card")
    payment_details = models.CharField(max_length=120, blank=True, default="")
    currency = models.CharField(max_length=8, default="MXN")
    subtotal_mxn = models.DecimalField(max_digits=10, decimal_places=2)
    tax_mxn = models.DecimalField(max_digits=10, decimal_places=2)
    total_mxn = models.DecimalField(max_digits=10, decimal_places=2)
    duration_days = models.PositiveIntegerField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="completed")
    is_sandbox = models.BooleanField(default=True)
    starts_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ("-created_at",)
        indexes = [
            models.Index(fields=("user", "-created_at")),
            models.Index(fields=("user", "status", "-expires_at")),
        ]
        verbose_name = "Payment Transaction"
        verbose_name_plural = "Payment Transactions"

    def __str__(self) -> str:
        return f"{self.folio} · {self.user.email} · {self.plan_name} (${self.total_mxn} {self.currency})"


class UserRouteAccess(models.Model):
    """Represents one unlocked Ruta (1 University + 1 Area) owned by a student."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="route_accesses",
    )
    university_id = models.CharField(max_length=32, blank=True, default="")
    area_id = models.CharField(max_length=48, blank=True, default="")
    plan_code = models.CharField(max_length=32, default="mensual-49")
    is_primary = models.BooleanField(default=True)
    source_transaction = models.ForeignKey(
        PaymentTransaction,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="granted_routes",
    )
    starts_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField(db_index=True)
    last_area_switch_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def is_assigned(self) -> bool:
        return bool(self.university_id and self.area_id)

    class Meta:
        ordering = ("-is_primary", "-expires_at")
        indexes = [
            models.Index(fields=("user", "expires_at")),
            models.Index(fields=("user", "university_id", "area_id")),
        ]
        verbose_name = "User Route Access"
        verbose_name_plural = "User Route Accesses"

    def __str__(self) -> str:
        route_ref = f"{self.university_id}/{self.area_id}" if self.is_assigned else "Por asignar"
        return f"{self.user.email} · {route_ref} (hasta {self.expires_at:%Y-%m-%d})"
