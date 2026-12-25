import uuid
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.contrib.auth.models import PermissionsMixin
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    """Custom manager that uses email as the primary identifier."""

    use_in_migrations = True

    def _generate_public_id(self, base_time=None) -> str:
        reference = base_time or timezone.now()
        return reference.strftime("%d%H") + "EXU" + reference.strftime("%m%M%S")

    def _build_unique_public_id(self) -> str:
        base_time = timezone.now()
        for offset in range(60):
            candidate = self._generate_public_id(base_time + timedelta(seconds=offset))
            if not self.model.objects.filter(public_id=candidate).exists():
                return candidate
        # Fallback único garantizado dentro del límite de 32 caracteres
        while True:
            candidate = f"{base_time.strftime('%d%H')}EXU{uuid.uuid4().hex[:8].upper()}"
            if not self.model.objects.filter(public_id=candidate).exists():
                return candidate

    def _create_user(self, email: str, password: str | None, **extra_fields):
        if not email:
            raise ValueError("Users must provide an email address.")
        email = self.normalize_email(email)
        if not extra_fields.get("public_id"):
            extra_fields["public_id"] = self._build_unique_public_id()
        user = self.model(email=email, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_user(self, email: str, password: str | None = None, **extra_fields):
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        extra_fields.setdefault("is_active", True)
        return self._create_user(email, password, **extra_fields)

    def create_superuser(self, email: str, password: str | None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)

        if extra_fields.get("is_staff") is not True or extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_staff=True and is_superuser=True.")

        return self._create_user(email, password, **extra_fields)


class Role(models.Model):
    """Roles institucionales (mentor, profesional de salud, padre, etc.).
    # DOC START: Institutional Roles and Access Control
    # This model is critical for backend authorization. The 'code' field is used to grant system-wide privileges.
    # Specifically, if a user has a role with code 'mentor' or 'dev', they receive VIP and Instructor-level access.
    # This bypasses standard module payments (is_paid whitelists) and grants access to student progress endpoints.
    # Modifying or assigning these specific codes ('mentor', 'dev') must be done with caution.
    # DOC END
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=50, unique=True)
    name_es = models.CharField(max_length=100)
    name_en = models.CharField(max_length=100)
    description_es = models.TextField(blank=True)
    description_en = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("code",)

    def __str__(self) -> str:
        return self.code


class Institution(models.Model):
    """Instituciones asociadas para validar correos y agrupar usuarios."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255)
    domain = models.CharField(max_length=255, blank=True)
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=25, blank=True)
    country = models.CharField(max_length=2, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("name",)
        verbose_name = "Institution"
        verbose_name_plural = "Institutions"

    def __str__(self) -> str:
        return self.name


class StudentGroup(models.Model):
    """Grupo de estudiantes creado por un profesor para organización y filtros."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=150, unique=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_groups",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("name",)

    def __str__(self) -> str:
        return self.name


class User(AbstractBaseUser, PermissionsMixin):
    """Usuario principal autenticable mediante email.
    # DOC START: User Model Authentication & Access Context
    # 1. AUTHENTICATION: This system uses email as the primary unique identifier (`USERNAME_FIELD = "email"`).
    # 2. ACCESS CONTROL: Provisional enrollment/payment checks use `PAID_WHITELIST` until payment webhooks are wired.
    # 3. ROLES: The `role` ForeignKey links to the `Role` model ('mentor' or 'dev' grant staff/instructor privileges).
    # DOC END
    """

    LANGUAGE_CHOICES = (
        ("es", "Spanish"),
        ("en", "English"),
    )
    ACCOUNT_STATUS_CHOICES = (
        ("active", "Active"),
        ("deactivated", "Deactivated"),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    public_id = models.CharField(max_length=32, unique=True, null=True, blank=True, editable=False)
    email = models.EmailField(unique=True, max_length=255)
    personal_email = models.EmailField(blank=True, default="")
    username = models.CharField(max_length=150, default="Usuario", blank=True)
    first_name = models.CharField(max_length=150)
    last_name = models.CharField(max_length=150)
    phone_number = models.CharField(max_length=25, blank=True)
    preferred_language = models.CharField(max_length=2, choices=LANGUAGE_CHOICES, default="es")
    is_staff = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_verified = models.BooleanField(default=False)
    account_status = models.CharField(
        max_length=20,
        choices=ACCOUNT_STATUS_CHOICES,
        default="active",
    )
    deactivated_at = models.DateTimeField(null=True, blank=True)
    date_joined = models.DateTimeField(default=timezone.now)

    institution = models.ForeignKey(
        Institution,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="users",
    )
    role = models.ForeignKey(
        Role,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="users",
    )
    student_group = models.ForeignKey(
        StudentGroup,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="students",
    )

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name", "last_name"]

    class Meta:
        ordering = ("-date_joined",)

    def __str__(self) -> str:
        return self.email

    def save(self, *args, **kwargs):
        if not self.public_id:
            self.public_id = self.__class__.objects._build_unique_public_id()
        if not self.username:
            self.username = "Usuario"
        super().save(*args, **kwargs)

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip()


class Profile(models.Model):
    """Datos demograficos opcionales separados del modelo principal."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        primary_key=True,
        related_name="profile",
    )
    profile_image = models.ImageField(upload_to="profile_images/", blank=True, null=True)
    country = models.CharField(max_length=2, blank=True)
    state = models.CharField(max_length=100, blank=True)
    city = models.CharField(max_length=100, blank=True)
    birthdate = models.DateField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    is_directory_hidden = models.BooleanField(
        default=False, 
        help_text="FERPA Directory Opt-Out: If True, user is hidden from directory."
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Profile"
        verbose_name_plural = "Profiles"

    def __str__(self) -> str:
        return f"Profile({self.user.email})"


class EmailVerification(models.Model):
    """Tokens para confirmar email de nuevos registros."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="email_verifications",
    )
    token = models.CharField(max_length=64, unique=True)
    expires_at = models.DateTimeField()
    consumed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at",)
        indexes = [
            models.Index(fields=("token",)),
            models.Index(fields=("user", "expires_at")),
        ]

    def __str__(self) -> str:
        return f"EmailVerification({self.user.email})"


class RegistrationAttempt(models.Model):
    """Log of all registration attempts (successful or failed)."""

    email = models.EmailField(db_index=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    was_successful = models.BooleanField(default=False)
    failure_reason = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at",)

    def __str__(self) -> str:
        return f"{self.email} - {'Success' if self.was_successful else 'Failed'}"


class LoginLog(models.Model):
    """Registra cada inicio de sesión exitoso de un usuario."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="login_logs",
    )
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at",)
        verbose_name = "Login Log"
        verbose_name_plural = "Login Logs"

    def __str__(self) -> str:
        return f"{self.user.email} - {self.created_at}"


class EducationalRecordAccessLog(models.Model):
    """
    ARCHIVO: accounts/models.py
    ÁREA: Trazabilidad / Auditoría (FERPA)
    PROPÓSITO: Registrar accesos a los registros educativos de los estudiantes por parte del personal (profesores, administradores) para cumplir con las normativas FERPA.
    RELACIÓN: Vincula al usuario que accede (accessor) con el estudiante cuyo registro es accedido (student).
    DEPENDENCIAS: django.db.models, settings.AUTH_USER_MODEL
    EFECTOS SECUNDARIOS: Aumentará el tamaño de la base de datos con cada acceso.
    RIESGOS: Posible crecimiento acelerado de la tabla. Puede requerir rotación de logs en el futuro.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    accessor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="accessed_records",
        help_text="El profesor o administrador que consultó el registro."
    )
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="record_access_logs",
        help_text="El estudiante cuyo registro fue consultado."
    )
    endpoint = models.CharField(max_length=255, help_text="Ruta de la API o contexto desde donde se consultó.")
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    accessed_at = models.DateTimeField(auto_now_add=True)
    justification = models.CharField(max_length=255, blank=True, help_text="Justificación del acceso si se provee.")

    class Meta:
        ordering = ("-accessed_at",)
        verbose_name = "Educational Record Access Log"
        verbose_name_plural = "Educational Record Access Logs"

    def __str__(self) -> str:
        return f"{self.accessor.email} accedió a {self.student.email} en {self.accessed_at}"


class RecordAmendmentRequest(models.Model):
    """
    ARCHIVO: accounts/models.py
    ÁREA: Auditoría / FERPA
    PROPÓSITO: Permitir a los estudiantes solicitar enmiendas a sus registros educativos si consideran que son inexactos.
    RELACIÓN: Pertenece a un estudiante (User).
    DEPENDENCIAS: django.db.models, settings.AUTH_USER_MODEL
    EFECTOS SECUNDARIOS: Ninguno, solo almacenamiento.
    RIESGOS: Riesgo de spam de solicitudes, requiere rate-limiting en la vista.
    """
    STATUS_CHOICES = (
        ("pending", "Pendiente"),
        ("approved", "Aprobada"),
        ("rejected", "Rechazada"),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="amendment_requests",
        help_text="Estudiante que solicita la enmienda."
    )
    record_type = models.CharField(max_length=100, help_text="Tipo de registro (e.g. Calificaciones, Asistencia).")
    description = models.TextField(help_text="Descripción detallada de la inexactitud y la corrección propuesta.")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    requested_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    resolution_notes = models.TextField(blank=True, help_text="Notas del administrador sobre la resolución.")

    class Meta:
        ordering = ("-requested_at",)
        verbose_name = "Record Amendment Request"
        verbose_name_plural = "Record Amendment Requests"

    def __str__(self) -> str:
        return f"Enmienda solicitada por {self.student.email} ({self.status})"

