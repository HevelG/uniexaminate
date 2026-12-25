import uuid

from django.conf import settings
from django.db import models


class ConsentTemplate(models.Model):
    """Plantilla versionada de terminos o avisos de privacidad."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=50)
    version = models.PositiveIntegerField()
    title_es = models.CharField(max_length=255)
    title_en = models.CharField(max_length=255)
    body_es = models.TextField()
    body_en = models.TextField()
    published_at = models.DateTimeField()
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("code", "version")
        ordering = ("code", "-version")

    def __str__(self) -> str:
        return f"{self.code}-v{self.version}"


class ConsentRecord(models.Model):
    """Registro de consentimiento aceptado por un usuario para una version."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="consents",
    )
    template = models.ForeignKey(
        ConsentTemplate,
        on_delete=models.PROTECT,
        related_name="records",
    )
    accepted_at = models.DateTimeField(auto_now_add=True)
    ip_address = models.GenericIPAddressField(blank=True, null=True)
    user_agent = models.TextField(blank=True, default="")

    class Meta:
        unique_together = ("user", "template")
        ordering = ("-accepted_at",)

    def __str__(self) -> str:
        return f"{self.user.email} -> {self.template}"
