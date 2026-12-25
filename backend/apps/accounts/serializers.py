import io
import os
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import transaction
from django.utils import timezone
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from django.utils.translation import gettext_lazy as _
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework import exceptions, serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from apps.accounts.models import EmailVerification, Institution, Profile, Role
from apps.consents.models import ConsentRecord, ConsentTemplate

User = get_user_model()
MAX_PROFILE_IMAGE_BYTES = 2 * 1024 * 1024
MAX_PROFILE_IMAGE_PIXELS = 25_000_000
ALLOWED_IMAGE_CONTENT_TYPES = (
    "image/jpeg",
    "image/jpg",
    "image/pjpeg",
    "image/png",
    "image/x-png",
)


class UserPublicSerializer(serializers.ModelSerializer):
    """Representation of the authenticated user."""

    id = serializers.SerializerMethodField()
    uuid = serializers.UUIDField(source="pk", read_only=True)
    profile_image_url = serializers.SerializerMethodField()
    role = serializers.SlugRelatedField(slug_field="code", read_only=True)
    institution = serializers.CharField(source="institution.name", read_only=True)
    is_professor = serializers.SerializerMethodField()
    is_paid = serializers.SerializerMethodField()
    has_full_catalog_access = serializers.SerializerMethodField()
    active_subscription = serializers.SerializerMethodField()
    unlocked_routes = serializers.SerializerMethodField()
    pending_route_slots = serializers.SerializerMethodField()
    has_usable_password = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "uuid",
            "public_id",
            "email",
            "personal_email",
            "username",
            "first_name",
            "last_name",
            "phone_number",
            "preferred_language",
            "is_verified",
            "profile_image_url",
            "role",
            "institution",
            "is_professor",
            "is_paid",
            "has_full_catalog_access",
            "active_subscription",
            "unlocked_routes",
            "pending_route_slots",
            "has_usable_password",
            "is_superuser",
            "is_staff",
        )

    def get_has_usable_password(self, obj):
        return bool(obj and obj.has_usable_password())

    def get_id(self, obj):
        return obj.public_id or str(obj.id)

    def get_profile_image_url(self, obj):
        try:
            image_field = obj.profile.profile_image
        except Profile.DoesNotExist:
            return None
        if not image_field:
            return None
        request = self.context.get("request")
        url = image_field.url
        return request.build_absolute_uri(url) if request else url

    def get_is_professor(self, obj):
        if not obj or not obj.email:
            return False
        collaborators = getattr(settings, "COLLABORATOR_WHITELIST", set())
        vip_emails = getattr(settings, "VIP_EMAILS_WHITELIST", set())
        all_professor_emails = set(collaborators).union(vip_emails)
        return obj.email.lower() in all_professor_emails or (
            obj.role_id is not None and obj.role.code.lower() in ["mentor", "dev"]
        )

    def get_is_paid(self, obj):
        if not obj or not obj.email:
            return False
        from django.conf import settings as django_settings
        email_lower = obj.email.lower()
        paid_whitelist = getattr(django_settings, "PAID_WHITELIST", set())
        if email_lower in paid_whitelist:
            return True
        vip_whitelist = getattr(django_settings, "VIP_EMAILS_WHITELIST", set())
        if obj.is_verified and email_lower in vip_whitelist:
            return True
        from apps.payments.catalog import get_all_active_slots_for_user, get_active_subscription_for_user
        return bool(get_all_active_slots_for_user(obj) or get_active_subscription_for_user(obj) is not None)

    def get_has_full_catalog_access(self, obj):
        from apps.payments.catalog import user_has_full_vip_access
        return user_has_full_vip_access(obj)

    def get_active_subscription(self, obj):
        from apps.payments.catalog import get_active_subscription_for_user
        active = get_active_subscription_for_user(obj)
        if not active:
            return None
        return {
            "folio": active.folio,
            "plan_code": active.plan_code,
            "plan_name": active.plan_name,
            "expires_at": active.expires_at.isoformat(),
            "is_sandbox": active.is_sandbox,
        }

    def get_unlocked_routes(self, obj):
        from apps.payments.catalog import get_active_routes_for_user
        from apps.payments.serializers import UserRouteAccessSerializer
        return UserRouteAccessSerializer(get_active_routes_for_user(obj), many=True).data

    def get_pending_route_slots(self, obj):
        from apps.payments.catalog import get_pending_route_slots_for_user
        from apps.payments.serializers import UserRouteAccessSerializer
        return UserRouteAccessSerializer(get_pending_route_slots_for_user(obj), many=True).data


class UserUpdateSerializer(serializers.ModelSerializer):
    """Allow authenticated users to update their profile fields (email is read-only)."""

    class Meta:
        model = User
        fields = ("first_name", "last_name", "email", "personal_email", "username", "phone_number")
        read_only_fields = ("email",)
        extra_kwargs = {
            "first_name": {"required": False, "allow_blank": True},
            "last_name": {"required": False, "allow_blank": True},
            "email": {"read_only": True},
            "personal_email": {"required": False, "allow_blank": True},
            "username": {"required": False, "allow_blank": True},
            "phone_number": {"required": False, "allow_blank": True},
        }

    def update(self, instance, validated_data):
        validated_data.pop("email", None)
        return super().update(instance, validated_data)


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if attrs.get("new_password") != attrs.get("confirm_password"):
            raise serializers.ValidationError({"confirm_password": _("Las contraseñas no coinciden.")})
        validate_password(attrs["new_password"])
        return attrs

    def save(self, user):
        current_password = self.validated_data["current_password"]
        if not user.check_password(current_password):
            raise serializers.ValidationError({"current_password": _("La contraseña actual no es correcta.")})
        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=["password"])
        return user


class PasswordVerifySerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)


class PasswordResetRequestSerializer(serializers.Serializer):
    """Validates that the email exists in the system to send a reset link."""
    email = serializers.EmailField()

    def validate_email(self, value):
        try:
            user = User.objects.get(email__iexact=value)
            if not user.is_active:
                raise serializers.ValidationError(_("Esta cuenta está desactivada."))
        except User.DoesNotExist:
            # No filtramos si el correo existe en la API; devolvemos None cuando no aplica.
            user = None
            
        return user


class PasswordResetConfirmSerializer(serializers.Serializer):
    """Validates the uid, token, and the new passwords."""
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if attrs.get("new_password") != attrs.get("confirm_password"):
            raise serializers.ValidationError({"confirm_password": _("Las contraseñas no coinciden.")})
        validate_password(attrs["new_password"])

        uid = attrs.get("uid")
        token = attrs.get("token")

        try:
            uid_decoded = force_str(urlsafe_base64_decode(uid))
            user = User.objects.get(pk=uid_decoded)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            raise serializers.ValidationError(_("El enlace de recuperación no es válido."))

        if not default_token_generator.check_token(user, token):
            raise serializers.ValidationError(_("El enlace de recuperación ha expirado o ya fue utilizado."))

        attrs["user"] = user
        return attrs

    def save(self):
        user = self.validated_data["user"]
        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=["password"])
        return user


class ProfileImageSerializer(serializers.Serializer):
    """Valida imágenes JPG/PNG reales con Pillow y las re-codifica sin metadatos EXIF."""

    profile_image = serializers.FileField()

    def validate_profile_image(self, value):
        ext = os.path.splitext(value.name or "")[1].lower()
        if ext not in (".jpg", ".jpeg", ".png"):
            raise serializers.ValidationError(_("Solo se aceptan archivos JPG o PNG."))
        content_type = getattr(value, "content_type", "")
        if content_type and content_type.lower() not in ALLOWED_IMAGE_CONTENT_TYPES:
            raise serializers.ValidationError(_("Solo se aceptan archivos JPG o PNG."))
        if value.size and value.size > MAX_PROFILE_IMAGE_BYTES:
            raise serializers.ValidationError(_("La imagen excede el tamaño máximo permitido (2 MB)."))

        try:
            value.seek(0)
            with Image.open(value) as img:
                img_format = (img.format or "").upper()
                if img_format not in ("JPEG", "PNG"):
                    raise serializers.ValidationError(_("Solo se aceptan archivos JPG o PNG válidos."))
                width, height = img.size
                if width <= 0 or height <= 0 or (width * height) > MAX_PROFILE_IMAGE_PIXELS:
                    raise serializers.ValidationError(_("Las dimensiones de la imagen exceden el máximo permitido."))
                img.verify()
        except serializers.ValidationError:
            raise
        except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError, ValueError) as exc:
            raise serializers.ValidationError(_("El archivo no es una imagen JPG o PNG válida.")) from exc

        try:
            value.seek(0)
            with Image.open(value) as img:
                img.load()
                img = ImageOps.exif_transpose(img)
                target_format = "PNG" if img_format == "PNG" else "JPEG"
                if target_format == "JPEG":
                    if img.mode not in ("RGB", "L"):
                        img = img.convert("RGB")
                else:
                    if img.mode == "P":
                        img = img.convert("RGBA" if "transparency" in img.info else "RGB")
                    elif img.mode not in ("1", "L", "LA", "RGB", "RGBA"):
                        img = img.convert("RGBA" if "transparency" in img.info else "RGB")

                # Reconstruir desde bytes crudos elimina EXIF, XMP, ICC y chunks de texto PNG.
                clean_img = Image.frombytes(img.mode, img.size, img.tobytes())
                output = io.BytesIO()
                if target_format == "JPEG":
                    clean_img.save(output, format="JPEG", quality=88, optimize=True)
                    out_ext = ".jpg"
                    out_content_type = "image/jpeg"
                else:
                    clean_img.save(output, format="PNG", optimize=True)
                    out_ext = ".png"
                    out_content_type = "image/png"
        except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError, ValueError) as exc:
            raise serializers.ValidationError(_("No se pudo procesar la imagen proporcionada.")) from exc

        if output.tell() > MAX_PROFILE_IMAGE_BYTES:
            raise serializers.ValidationError(_("La imagen excede el tamaño máximo permitido (2 MB)."))

        base_name = os.path.splitext(os.path.basename(value.name or "avatar"))[0] or "avatar"
        return SimpleUploadedFile(
            name=f"{base_name[:80]}{out_ext}",
            content=output.getvalue(),
            content_type=out_content_type,
        )


class LoginSerializer(TokenObtainPairSerializer):
    """Custom login serializer that blocks unverified/inactive accounts."""

    default_error_messages = {"no_active_account": _("Correo electrónico o contraseña incorrectos.")}

    def validate(self, attrs):
        email = attrs.get(self.username_field)
        password = attrs.get("password")

        if not email or not password:
            raise exceptions.AuthenticationFailed(self.error_messages["no_active_account"])

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            raise exceptions.AuthenticationFailed(self.error_messages["no_active_account"])

        if not user.check_password(password):
            raise exceptions.AuthenticationFailed(self.error_messages["no_active_account"])

        if not user.is_active:
            raise exceptions.PermissionDenied(_("Cuenta desactivada."))

        if settings.FEATURE_EMAIL_VERIFICATION and not user.is_verified:
            raise exceptions.PermissionDenied(_("Cuenta no verificada. Revisa tu correo electrónico para confirmarla."))

        refresh = self.get_token(user)
        self.user = user
        return {"refresh": str(refresh), "access": str(refresh.access_token)}


class ProfileInputSerializer(serializers.Serializer):
    country = serializers.CharField(max_length=2, required=False, allow_blank=True)
    state = serializers.CharField(max_length=100, required=False, allow_blank=True)
    city = serializers.CharField(max_length=100, required=False, allow_blank=True)
    birthdate = serializers.DateField(required=False)
    metadata = serializers.DictField(required=False)
    ip_address = serializers.IPAddressField(required=False)
    user_agent = serializers.CharField(required=False, allow_blank=True)


class RegisterSerializer(serializers.Serializer):
    """Handles initial registration of a user."""

    email = serializers.EmailField()
    personal_email = serializers.EmailField(required=False, allow_blank=True)
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    phone_number = serializers.CharField(max_length=25, allow_blank=True, required=False)
    preferred_language = serializers.ChoiceField(choices=User.LANGUAGE_CHOICES, default="es")
    password = serializers.CharField(write_only=True, min_length=8)
    role_id = serializers.UUIDField(required=False, allow_null=True)
    institution_id = serializers.UUIDField(required=False, allow_null=True)
    consents = serializers.ListField(
        child=serializers.CharField(),
        allow_empty=False,
        help_text="Lista de consentimientos en formato code:v<version> (ej. tos:v1)",
    )
    profile = ProfileInputSerializer(required=False)

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        whitelist = getattr(settings, "REGISTRATION_WHITELIST", set())
        collaborators = getattr(settings, "COLLABORATOR_WHITELIST", set())
        paid_whitelist = getattr(settings, "PAID_WHITELIST", set())
        vip_whitelist = getattr(settings, "VIP_EMAILS_WHITELIST", set())

        if whitelist and (
            normalized not in whitelist
            and normalized not in collaborators
            and normalized not in paid_whitelist
            and normalized not in vip_whitelist
        ):
            raise serializers.ValidationError(_("El correo no está autorizado para registrarse."))
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError(_("Ya existe una cuenta registrada con este correo electrónico."))
        return normalized

    def validate_password(self, value: str) -> str:
        validate_password(value)
        return value

    def _resolve_role(self, role_id):
        if not role_id:
            return None
        try:
            role = Role.objects.get(id=role_id)
            # Lista de roles protegidos que NO pueden ser auto-asignados
            # Si el código de rol es 'admin', 'superuser' o similar, lanzamos error o forzamos a 'student'
            protected_roles = ["admin", "staff", "superuser", "mentor", "dev"]
            if role.code.lower() in protected_roles:
                raise serializers.ValidationError({"role_id": _("Rol no autorizado para autorregistro.")})
            return role
        except Role.DoesNotExist:
            raise serializers.ValidationError({"role_id": _("Rol no encontrado.")})

    def _resolve_institution(self, institution_id):
        if not institution_id:
            return None
        try:
            return Institution.objects.get(id=institution_id)
        except Institution.DoesNotExist:
            raise serializers.ValidationError({"institution_id": _("Institución no encontrada.")})

    def _parse_consent_identifier(self, identifier: str):
        try:
            code, version_part = identifier.split(":", 1)
        except ValueError as exc:
            raise serializers.ValidationError(_("Formato de consentimiento inválido: '{identifier}'.").format(identifier=identifier)) from exc
        version_part = version_part.lower().lstrip("v")
        if not version_part.isdigit():
            raise serializers.ValidationError(_("Versión de consentimiento inválida: '{identifier}'.").format(identifier=identifier))
        return code, int(version_part)

    def _resolve_consents(self, identifiers):
        templates = []
        seen = set()
        for identifier in identifiers:
            code, version = self._parse_consent_identifier(identifier)
            key = (code, version)
            if key in seen:
                continue
            try:
                template = ConsentTemplate.objects.get(code=code, version=version, is_active=True)
            except ConsentTemplate.DoesNotExist as exc:
                raise serializers.ValidationError(
                    {"consents": _("No se encontró el consentimiento activo '{identifier}'.").format(identifier=identifier)}
                ) from exc
            templates.append(template)
            seen.add(key)
        return templates

    def validate(self, attrs):
        attrs = super().validate(attrs)
        attrs["role"] = self._resolve_role(attrs.pop("role_id", None))
        attrs["institution"] = self._resolve_institution(attrs.pop("institution_id", None))
        attrs["consent_templates"] = self._resolve_consents(attrs.get("consents", []))
        return attrs

    def create(self, validated_data):
        verification_enabled = bool(
            self.context.get("email_verification_enabled", settings.FEATURE_EMAIL_VERIFICATION)
        )
        
        # --- FILL'S SECURITY PATCH: FORCED VIP VERIFICATION ---
        # Si un usuario se registra con un correo que pertenece a alguna lista blanca (Profesores, VIPs, o Alumnos Pagados),
        # FORZAMOS la verificación por correo electrónico sin importar si FEATURE_EMAIL_VERIFICATION está desactivada globalmente.
        # Razón: Previene una escalada de privilegios donde un atacante puede adivinar un correo de la lista blanca, 
        # registrarse sin verificarlo, y obtener automáticamente acceso de profesor (VIP) o sortear la pasarela de pago.
        normalized_email = validated_data["email"].strip().lower()
        paid_wl = getattr(settings, "PAID_WHITELIST", set())
        collab_wl = getattr(settings, "COLLABORATOR_WHITELIST", set())
        vips_wl = getattr(settings, "VIP_EMAILS_WHITELIST", set())
        
        if normalized_email in paid_wl or normalized_email in collab_wl or normalized_email in vips_wl:
            verification_enabled = True
        # --------------------------------------------------------
        profile_data = validated_data.pop("profile", {}) or {}
        consent_templates = validated_data.pop("consent_templates", [])
        validated_data.pop("consents", None)
        password = validated_data.pop("password")
        role = validated_data.pop("role", None)
        institution = validated_data.pop("institution", None)

        with transaction.atomic():
            user = User.objects.create_user(
                email=validated_data["email"],
                password=password,
                personal_email=validated_data.get("personal_email", ""),
                first_name=validated_data.get("first_name"),
                last_name=validated_data.get("last_name"),
                phone_number=validated_data.get("phone_number", ""),
                preferred_language=validated_data.get("preferred_language", "es"),
                role=role,
                institution=institution,
                is_active=not verification_enabled,
                is_verified=not verification_enabled,
            )

            Profile.objects.update_or_create(
                user=user,
                defaults={
                    "country": profile_data.get("country", ""),
                    "state": profile_data.get("state", ""),
                    "city": profile_data.get("city", ""),
                    "birthdate": profile_data.get("birthdate"),
                    "metadata": profile_data.get("metadata", {}),
                },
            )

            request = self.context.get("request")
            ip_addr = request.META.get("REMOTE_ADDR") if request else profile_data.get("ip_address")
            u_agent = (
                request.META.get("HTTP_USER_AGENT", "")
                if request
                else profile_data.get("user_agent", "")
            ) or ""
            u_agent = u_agent[:255]

            for template in consent_templates:
                ConsentRecord.objects.create(
                    user=user,
                    template=template,
                    ip_address=ip_addr,
                    user_agent=u_agent,
                )

            if verification_enabled:
                token = secrets.token_urlsafe(32)
                self.verification = EmailVerification.objects.create(
                    user=user,
                    token=token,
                    expires_at=timezone.now() + timedelta(hours=48),
                )
            else:
                self.verification = None

        return user


class EmailVerificationSerializer(serializers.Serializer):
    """Validates and consumes an email verification token."""

    uid = serializers.UUIDField(required=False)
    token = serializers.CharField()

    def validate(self, attrs):
        attrs = super().validate(attrs)
        token = attrs.get("token")
        uid = attrs.get("uid")

        verification = None
        if uid:
            verification = (
                EmailVerification.objects.select_related("user").filter(user_id=uid, token=token).first()
            )
        else:
            verification = EmailVerification.objects.select_related("user").filter(token=token).first()

        if not verification:
            raise serializers.ValidationError(_("El token no es válido o ya fue utilizado."))

        if verification.consumed_at:
            raise serializers.ValidationError(_("Este token ya fue utilizado."))

        if verification.expires_at < timezone.now():
            raise serializers.ValidationError(_("El token ha expirado."))

        attrs["verification"] = verification
        return attrs

    def save(self):
        verification: EmailVerification = self.validated_data["verification"]
        user = verification.user

        verification.consumed_at = timezone.now()
        verification.save(update_fields=["consumed_at"])

        updates = []
        if not user.is_verified:
            user.is_verified = True
            updates.append("is_verified")
        if not user.is_active:
            user.is_active = True
            updates.append("is_active")

        if updates:
            user.save(update_fields=updates)

        from apps.payments.catalog import ensure_vip_route_slots
        ensure_vip_route_slots(user)

        return user


class ResendVerificationSerializer(serializers.Serializer):
    """Valida y normaliza el correo para reenviar el enlace de confirmación."""

    email = serializers.EmailField()

    def validate_email(self, value: str) -> str:
        return value.strip().lower()


class RecordAmendmentRequestSerializer(serializers.ModelSerializer):
    """
    Serializer para que el alumno solicite una enmienda a sus registros.
    """
    class Meta:
        from apps.accounts.models import RecordAmendmentRequest
        model = RecordAmendmentRequest
        fields = ("id", "record_type", "description", "status", "requested_at", "resolved_at", "resolution_notes")
        read_only_fields = ("id", "status", "requested_at", "resolved_at", "resolution_notes")


class DirectoryOptOutSerializer(serializers.Serializer):
    """Validates FERPA directory opt-out boolean payload."""

    is_directory_hidden = serializers.BooleanField(default=False)
