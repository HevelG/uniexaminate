import logging
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from rest_framework import permissions, serializers, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from apps.accounts.emails import build_verification_link, send_verification_email, send_password_reset_email
from apps.accounts.models import EmailVerification, Profile, RegistrationAttempt, LoginLog
from apps.accounts.serializers import (
    DirectoryOptOutSerializer,
    EmailVerificationSerializer,
    LoginSerializer,
    PasswordChangeSerializer,
    PasswordVerifySerializer,
    PasswordResetRequestSerializer,
    PasswordResetConfirmSerializer,
    ProfileImageSerializer,
    RegisterSerializer,
    ResendVerificationSerializer,
    UserPublicSerializer,
    UserUpdateSerializer,
)

logger = logging.getLogger(__name__)


def _google_only_blocked_response():
    """Returns 403 when Google-only auth is active (FEATURE_GOOGLE_ONLY_AUTH + configured Client ID)."""
    google_only = bool(getattr(settings, "FEATURE_GOOGLE_ONLY_AUTH", True))
    client_id = (getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", "") or "").strip()
    if google_only and client_id:
        return Response(
            {
                "code": "google_only_auth",
                "detail": _("El acceso a UniEXAMínate es exclusivo con tu cuenta de Google / Gmail."),
            },
            status=status.HTTP_403_FORBIDDEN,
        )
    return None


def _set_auth_cookies(response, access_token=None, refresh_token=None):
    """Attach JWT access and refresh HttpOnly cookies using project SimpleJWT settings."""
    cookie_kwargs = {
        "httponly": settings.SIMPLE_JWT.get("AUTH_COOKIE_HTTP_ONLY", True),
        "secure": settings.SIMPLE_JWT.get("AUTH_COOKIE_SECURE", not settings.DEBUG),
        "samesite": settings.SIMPLE_JWT.get("AUTH_COOKIE_SAMESITE", "Lax"),
        "path": settings.SIMPLE_JWT.get("AUTH_COOKIE_PATH", "/"),
    }
    if access_token:
        response.set_cookie(
            key=settings.SIMPLE_JWT.get("AUTH_COOKIE", "access"),
            value=access_token,
            **cookie_kwargs,
        )
    if refresh_token:
        response.set_cookie(
            key=settings.SIMPLE_JWT.get("AUTH_COOKIE_REFRESH", "refresh"),
            value=refresh_token,
            **cookie_kwargs,
        )


def _clear_auth_cookies(response):
    """Clear JWT access and refresh cookies matching project SimpleJWT settings."""
    cookie_path = settings.SIMPLE_JWT.get("AUTH_COOKIE_PATH", "/")
    cookie_samesite = settings.SIMPLE_JWT.get("AUTH_COOKIE_SAMESITE", "Lax")
    response.delete_cookie(
        key=settings.SIMPLE_JWT.get("AUTH_COOKIE", "access"),
        path=cookie_path,
        samesite=cookie_samesite,
    )
    response.delete_cookie(
        key=settings.SIMPLE_JWT.get("AUTH_COOKIE_REFRESH", "refresh"),
        path=cookie_path,
        samesite=cookie_samesite,
    )


class RegisterView(APIView):
    """Creates a new user and triggers email verification.
    # DOC START: Registration & Access Control Context
    # Note on Access Control: This view creates the user, but DOES NOT assign 'is_paid' or VIP status directly.
    # Access to courses/progress is determined dynamically in the `courses` app based on:
    # 1. The registered email's presence in `PAID_WHITELIST` or VIP environment variables.
    # 2. Institutional roles ('mentor', 'dev') assigned by admins, NOT during self-registration (which is blocked by the serializer).
    # WARNING: If FEATURE_EMAIL_VERIFICATION is disabled, an attacker could register with an unverified whitelisted email 
    # and instantly bypass payment/VIP walls.
    # DOC END
    """

    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth_register"

    def post(self, request, *args, **kwargs):
        blocked = _google_only_blocked_response()
        if blocked is not None:
            return blocked
        verification_enabled = getattr(settings, "FEATURE_EMAIL_VERIFICATION", False)

        # Extract IP and Email for logging
        ip_addr = request.META.get("REMOTE_ADDR")
        raw_email = request.data.get("email") if hasattr(request.data, "get") else None
        email_for_log = str(raw_email or "unknown").strip()[:254] or "unknown"

        serializer = RegisterSerializer(
            data=request.data,
            context={"request": request, "email_verification_enabled": verification_enabled},
        )

        try:
            serializer.is_valid(raise_exception=True)
            user = serializer.save()

            # Log Success
            RegistrationAttempt.objects.create(
                email=user.email[:254],
                ip_address=ip_addr,
                was_successful=True,
            )

            verification = getattr(serializer, "verification", None)
            must_verify = bool(verification or not user.is_verified)
            can_auto_login = bool(not must_verify and user.is_active and user.is_verified)
            if can_auto_login:
                from apps.payments.catalog import ensure_vip_route_slots
                ensure_vip_route_slots(user)

            response = {
                "detail": (
                    _("Registro exitoso. Ya puedes iniciar sesión.")
                    if can_auto_login
                    else _("Registro exitoso. Revisa tu correo electrónico para confirmar tu cuenta.")
                ),
                "auto_login": can_auto_login,
                "user": UserPublicSerializer(user, context={"request": request}).data,
            }
            if verification and settings.DEBUG:
                response["debug_verification_uid"] = str(user.id)
                response["debug_verification_token"] = verification.token
                verification_url = request.build_absolute_uri(reverse("api_v1:auth-confirm-email"))
                response["debug_verification_url"] = (
                    f"{verification_url}?uid={user.id}&token={verification.token}"
                )
                response["debug_frontend_verification_url"] = build_verification_link(user.id, verification.token)
            if verification:
                if not send_verification_email(user, verification.token):
                    logger.warning(
                        "Verification email failed for user %s; leaving account pending verification", user.email
                    )
                    return Response(
                        {
                            "detail": _("No se pudo enviar el correo de verificación. Por favor, inténtalo más tarde."),
                            "auto_login": False,
                            "user": response["user"],
                        },
                        status=status.HTTP_503_SERVICE_UNAVAILABLE,
                    )
            elif not verification_enabled:
                logger.info("Email verification disabled: skipping verification email")

            access_token = None
            refresh_token = None
            if can_auto_login:
                # Only issue session tokens immediately when the account is already active and verified.
                refresh = RefreshToken.for_user(user)
                access_token = str(refresh.access_token)
                refresh_token = str(refresh)
                response["access"] = access_token
                response["refresh"] = refresh_token
                LoginLog.objects.create(
                    user=user,
                    ip_address=ip_addr,
                    user_agent=request.META.get("HTTP_USER_AGENT", ""),
                )

            api_response = Response(response, status=status.HTTP_201_CREATED)
            if access_token and refresh_token:
                _set_auth_cookies(api_response, access_token=access_token, refresh_token=refresh_token)
            return api_response

        except Exception as e:
            # Log Failure
            RegistrationAttempt.objects.create(
                email=email_for_log,
                ip_address=ip_addr,
                was_successful=False,
                failure_reason=str(e),
            )
            raise e


class EmailVerificationView(APIView):
    """Marks the account as verified if the token is valid."""

    permission_classes = [permissions.AllowAny]

    success_message = _("Correo verificado. Ya puedes iniciar sesión.")
    invalid_message = _("El token no es válido o ha expirado.")

    def _stringify_error(self, exc: serializers.ValidationError) -> str:
        detail = exc.detail
        if isinstance(detail, dict):
            flattened = []
            for value in detail.values():
                if isinstance(value, (list, tuple)):
                    flattened.extend(value)
                else:
                    flattened.append(value)
            detail = flattened
        if isinstance(detail, (list, tuple)):
            detail = detail[0] if detail else ""
        message = str(detail)
        return message or self.invalid_message

    def _handle(self, data: dict):
        serializer = EmailVerificationSerializer(data=data)
        try:
            serializer.is_valid(raise_exception=True)
            serializer.save()
        except serializers.ValidationError as exc:
            return Response({"detail": self._stringify_error(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"detail": self.success_message}, status=status.HTTP_200_OK)

    def get(self, request, *args, **kwargs):
        token = request.query_params.get("token")
        uid = request.query_params.get("uid")
        if not token:
            return Response({"detail": self.invalid_message}, status=status.HTTP_400_BAD_REQUEST)
        return self._handle({"uid": uid, "token": token})

    def post(self, request, *args, **kwargs):
        token = request.data.get("token") or request.query_params.get("token")
        uid = request.data.get("uid") or request.query_params.get("uid")
        if not token:
            return Response({"detail": self.invalid_message}, status=status.HTTP_400_BAD_REQUEST)
        return self._handle({"uid": uid, "token": token})


class ResendVerificationView(APIView):
    """Reenvía el correo de verificación a cuentas pendientes sin filtrar su existencia."""

    permission_classes = [permissions.AllowAny]
    throttle_scope = "resend_verification"

    def post(self, request, *args, **kwargs):
        serializer = ResendVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]

        generic_payload = {
            "detail": _(
                "Si el correo corresponde a una cuenta pendiente de verificación, "
                "se ha enviado un nuevo enlace de confirmación."
            )
        }

        User = get_user_model()
        user = User.objects.filter(email__iexact=email).first()
        if user and not user.is_verified and user.account_status == "active" and user.deactivated_at is None:
            verification = EmailVerification.objects.create(
                user=user,
                token=secrets.token_urlsafe(32),
                expires_at=timezone.now() + timedelta(hours=48),
            )
            if send_verification_email(user, verification.token):
                EmailVerification.objects.filter(
                    user=user,
                    consumed_at__isnull=True,
                ).exclude(pk=verification.pk).update(consumed_at=timezone.now())
            else:
                verification.delete()
                logger.warning("Verification email resend failed for user %s", user.email)

        return Response(generic_payload, status=status.HTTP_200_OK)


class CurrentUserView(APIView):
    """Returns information about the authenticated user."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, *args, **kwargs):
        from apps.payments.catalog import ensure_vip_route_slots
        ensure_vip_route_slots(request.user)
        return Response(UserPublicSerializer(request.user, context={"request": request}).data)

    def patch(self, request, *args, **kwargs):
        serializer = UserUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserPublicSerializer(user, context={"request": request}).data)


class PasswordChangeView(APIView):
    """Allow authenticated users to change their password."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, *args, **kwargs):
        blocked = _google_only_blocked_response()
        if blocked is not None:
            return blocked
        serializer = PasswordChangeSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save(request.user)
        return Response({"detail": _("Contraseña actualizada.")})


class PasswordVerifyView(APIView):
    """Validate the current password for the authenticated user."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, *args, **kwargs):
        blocked = _google_only_blocked_response()
        if blocked is not None:
            return blocked
        serializer = PasswordVerifySerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        current_password = serializer.validated_data["current_password"]
        if not request.user.check_password(current_password):
            return Response(
                {"detail": _("La contraseña actual no es correcta.")},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({"detail": _("Contraseña verificada.")})


class DeactivateAccountView(APIView):
    """Soft delete for authenticated accounts (keeps data, marks inactive)."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, *args, **kwargs):
        user = request.user
        if user.account_status != "deactivated":
            user.account_status = "deactivated"
            user.is_active = False
            user.deactivated_at = timezone.now()
            user.save(update_fields=["account_status", "is_active", "deactivated_at"])
        return Response({"detail": _("Cuenta desactivada.")})


class ProfileImageView(APIView):
    """Upload/update profile image (JPG or PNG)."""

    permission_classes = [permissions.IsAuthenticated]
    parser_classes = (MultiPartParser, FormParser)

    def post(self, request, *args, **kwargs):
        serializer = ProfileImageSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        profile, _ = Profile.objects.get_or_create(user=request.user)
        if profile.profile_image:
            profile.profile_image.delete(save=False)
        profile.profile_image = serializer.validated_data["profile_image"]
        profile.save(update_fields=["profile_image"])
        return Response(UserPublicSerializer(request.user, context={"request": request}).data)


class LoginView(TokenObtainPairView):
    """Extends SimpleJWT login view to set HttpOnly cookies.
    # DOC START: Login & Access Control Context
    # Note on Access Control: The generated JWT tokens only verify the user's identity (email).
    # They do NOT embed `is_paid` or VIP claims. Every request to a protected endpoint (like modules or progress)
    # will query the database or settings (`PAID_WHITELIST`, `Role` model) to determine access privileges on the fly.
    # DOC END
    """

    permission_classes = [permissions.AllowAny]
    serializer_class = LoginSerializer
    throttle_scope = "auth_login"

    def post(self, request, *args, **kwargs):
        blocked = _google_only_blocked_response()
        if blocked is not None:
            return blocked
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            access_token = response.data.get("access")
            refresh_token = response.data.get("refresh")

            # Registrar inicio de sesión en LoginLog
            email = request.data.get("email")
            if email:
                from django.contrib.auth import get_user_model
                User = get_user_model()
                user_obj = User.objects.filter(email__iexact=email).first()
                if user_obj:
                    from apps.payments.catalog import ensure_vip_route_slots
                    ensure_vip_route_slots(user_obj)
                    ip_addr = request.META.get("REMOTE_ADDR")
                    user_agent = request.META.get("HTTP_USER_AGENT", "")
                    LoginLog.objects.create(
                        user=user_obj,
                        ip_address=ip_addr,
                        user_agent=user_agent
                    )

            _set_auth_cookies(response, access_token=access_token, refresh_token=refresh_token)

            # Optional: Remove tokens from JSON body if you want total invisibility to JS
            # del response.data["access"]
            # del response.data["refresh"]

        return response
class CookieTokenRefreshView(TokenRefreshView):
    """Extends SimpleJWT refresh view to support HttpOnly cookies without mutating request internals."""

    def post(self, request, *args, **kwargs):
        raw_data = request.data
        data = raw_data.copy() if hasattr(raw_data, "copy") else (dict(raw_data) if isinstance(raw_data, dict) else {})

        refresh_cookie = settings.SIMPLE_JWT.get("AUTH_COOKIE_REFRESH", "refresh")
        refresh_token = request.COOKIES.get(refresh_cookie)
        if refresh_token:
            data["refresh"] = refresh_token

        serializer = self.get_serializer(data=data)
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as exc:
            raise InvalidToken(exc.args[0]) from exc

        response = Response(serializer.validated_data, status=status.HTTP_200_OK)
        _set_auth_cookies(
            response,
            access_token=response.data.get("access"),
            refresh_token=response.data.get("refresh"),
        )
        return response


class PasswordResetRequestView(APIView):
    """Generates a password reset token and sends an email to the user."""

    permission_classes = [permissions.AllowAny]
    throttle_scope = "password_reset"

    def post(self, request, *args, **kwargs):
        blocked = _google_only_blocked_response()
        if blocked is not None:
            return blocked
        serializer = PasswordResetRequestSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data.get("email") # the validate_email method returns the user obj or None
        
        # Siempre respondemos de forma genérica para no filtrar cuentas existentes.
        response_msg = {
            "detail": _(
                "Si el correo proporcionado corresponde a una cuenta activa, "
                "se ha enviado un enlace para restablecer la contraseña."
            )
        }
        
        if user:
            from django.contrib.auth.tokens import default_token_generator
            token = default_token_generator.make_token(user)
            send_password_reset_email(user, token)

        return Response(response_msg)


class PasswordResetConfirmView(APIView):
    """Validates the password reset token and changes the user's password."""

    permission_classes = [permissions.AllowAny]
    throttle_scope = "password_reset"

    def post(self, request, *args, **kwargs):
        blocked = _google_only_blocked_response()
        if blocked is not None:
            return blocked
        serializer = PasswordResetConfirmSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"detail": _("La contraseña se ha restablecido correctamente. Ya puedes iniciar sesión.")})


class LogoutView(APIView):
    """Revokes refresh token (if present and valid) and clears authentication cookies."""

    permission_classes = [permissions.AllowAny]

    def post(self, request, *args, **kwargs):
        refresh_cookie_name = settings.SIMPLE_JWT.get("AUTH_COOKIE_REFRESH", "refresh")
        cookie_token = request.COOKIES.get(refresh_cookie_name)
        body_token = request.data.get("refresh") if hasattr(request.data, "get") else None

        tokens_to_revoke = {
            token.strip()
            for token in (cookie_token, body_token)
            if isinstance(token, str) and token.strip()
        }
        for raw_token in tokens_to_revoke:
            try:
                RefreshToken(raw_token).blacklist()
            except TokenError:
                pass

        response = Response({"detail": _("Sesión cerrada correctamente.")}, status=status.HTTP_200_OK)
        _clear_auth_cookies(response)
        return response


class DeleteAccountView(APIView):
    """
    ENDPOINT DE BORRADO LEGAL DE DATOS (DERECHO AL OLVIDO / FARPA)
    
    PROPÓSITO:
    Permite a un usuario autenticado eliminar de forma permanente y definitiva 
    su cuenta y todos los registros asociados en el sistema. 
    
    RIESGOS Y EFECTOS SECUNDARIOS:
    1. Pérdida irreversible de datos: El llamado a `user.delete()` en Django realiza una 
       eliminación en cascada (CASCADE) por defecto. Esto significa que eliminará el perfil,
       progreso en cursos, logs de login y cualquier otro modelo vinculado al usuario 
       a menos que los modelos relacionados especifiquen `on_delete=models.SET_NULL` 
       u otro comportamiento.
    2. Modelos huérfanos/No en cascada: Si existen registros financieros, facturas o logs de 
       auditoría (fuera de la base de datos o en sistemas de terceros como Stripe) 
       vinculados al correo electrónico, deberán gestionarse con webhooks o procesos en background.
       Este endpoint sólo limpia la base de datos local (UniEXAMínate backend).
    3. Rompimiento de dependencias: Si el usuario creó contenido compartido (foros, comentarios)
       y el modelo asociado usa CASCADE, el contenido desaparecerá. Si esto no es deseado,
       el esquema de la BD debe ajustarse a soft-delete o set_null, o bien se debe cambiar 
       este método a una seudo-anonimización (ej. cambiar email a "deleted_xxx" y borrar PII).
    
    DECISIÓN DE DISEÑO:
    Se ha optado por el borrado físico (`hard-delete`) usando `user.delete()` para 
    garantizar el cumplimiento estricto del "Derecho al Olvido", asegurando que no quede 
    rastro de la información personal del solicitante en la base de datos principal.
    
    Se retornan instrucciones para limpiar las cookies de sesión (JWT) imitando el proceso de Logout.
    """

    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, *args, **kwargs):
        user = request.user

        logger.info(f"Legal data deletion requested for user: {user.email} (ID: {user.id})")

        profile = Profile.objects.filter(user=user).first()
        if profile and profile.profile_image:
            profile.profile_image.delete(save=False)

        # Borrado duro: eliminación en cascada de los datos del usuario.
        user.delete()

        response = Response(
            {"detail": _("Su cuenta y todos sus datos han sido eliminados de forma permanente.")},
            status=status.HTTP_200_OK,
        )

        _clear_auth_cookies(response)
        return response


class ArcoDataExportView(APIView):
    """
    ARCHIVO: backend/apps/accounts/views.py
    ÁREA: accounts / cumplimiento legal (ARCO / FERPA / LFPDPPP)
    PROPÓSITO: Endpoint para permitir al usuario autenticado exportar toda su información personal, metas, actividad académica, consentimientos, enmiendas y pagos.
    RELACIÓN: Se relaciona con los modelos User, Profile, RecordAmendmentRequest (accounts), ConsentRecord (consents), ExamAttempt/StudentStudyGoal/StudyActivityEvent (exams) y PaymentTransaction/UserRouteAccess (payments).
    DEPENDENCIAS: rest_framework.views.APIView, rest_framework.permissions.IsAuthenticated
    EFECTOS SECUNDARIOS: Ninguno, es de solo lectura (GET).
    RIESGOS: Riesgo de fuga de datos si el RBAC no está estrictamente implementado. Se mitiga forzando la extracción de datos usando exclusivamente request.user.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, *args, **kwargs):
        user = request.user

        # 1. Información Personal
        personal_info = {
            "id": str(user.id),
            "public_id": user.public_id,
            "email": user.email,
            "personal_email": user.personal_email,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "phone_number": user.phone_number,
            "preferred_language": user.preferred_language,
            "date_joined": user.date_joined.isoformat() if user.date_joined else None,
            "account_status": user.account_status,
            "role": user.role.name_es if user.role else None,
            "institution": user.institution.name if user.institution else None,
            "student_group": user.student_group.name if user.student_group else None,
        }

        profile = Profile.objects.filter(user=user).first()
        if profile:
            personal_info["profile"] = {
                "country": profile.country,
                "state": profile.state,
                "city": profile.city,
                "birthdate": profile.birthdate.isoformat() if profile.birthdate else None,
                "metadata": profile.metadata,
                "is_directory_hidden": profile.is_directory_hidden,
            }
        else:
            personal_info["profile"] = None

        # 2. Historial de evaluaciones, meta y actividad de estudio (apps.exams)
        from apps.exams.models import ExamAttempt, StudentStudyGoal, StudyActivityEvent

        attempts_qs = ExamAttempt.objects.filter(user=user).order_by("-created_at")
        attempts_export = [
            {
                "id": str(attempt.id),
                "exam_mode": attempt.exam_mode,
                "university_id": attempt.university_id,
                "area_id": attempt.area_id,
                "subject_id": attempt.subject_id,
                "title": attempt.title,
                "total_questions": attempt.total_questions,
                "correct_answers": attempt.correct_answers,
                "score_percent": attempt.score_percent,
                "duration_seconds": attempt.duration_seconds,
                "timed_mode": attempt.timed_mode,
                "subject_breakdown": attempt.subject_breakdown,
                "weak_topics": attempt.weak_topics,
                "created_at": attempt.created_at.isoformat(),
            }
            for attempt in attempts_qs
        ]

        goals_qs = StudentStudyGoal.objects.filter(user=user).order_by("-updated_at")
        goal = goals_qs.first()
        study_goals_export = [
            {
                "target_university": item.target_university,
                "target_area_id": item.target_area_id,
                "target_career": item.target_career,
                "exam_date": item.exam_date.isoformat() if item.exam_date else None,
                "target_score_pct": item.target_score_pct,
                "daily_study_minutes": item.daily_study_minutes,
                "updated_at": item.updated_at.isoformat() if item.updated_at else None,
            }
            for item in goals_qs
        ]
        study_goal_export = study_goals_export[0] if study_goals_export else None

        activities_qs = StudyActivityEvent.objects.filter(user=user).order_by("-created_at")
        study_activities_export = [
            {
                "id": str(activity.id),
                "activity_type": activity.activity_type,
                "university_id": activity.university_id,
                "area_id": activity.area_id,
                "subject_id": activity.subject_id,
                "resource_title": activity.resource_title,
                "duration_seconds": activity.duration_seconds,
                "created_at": activity.created_at.isoformat() if activity.created_at else None,
            }
            for activity in activities_qs
        ]

        # 3. Pagos y rutas desbloqueadas (apps.payments)
        payment_transactions_export = []
        if hasattr(user, "payment_transactions"):
            for tx in user.payment_transactions.order_by("-created_at"):
                payment_transactions_export.append(
                    {
                        "id": str(tx.id),
                        "folio": tx.folio,
                        "transaction_kind": tx.transaction_kind,
                        "plan_code": tx.plan_code,
                        "plan_name": tx.plan_name,
                        "routes_summary": tx.routes_summary,
                        "payment_method": tx.payment_method,
                        "payment_details": tx.payment_details,
                        "currency": tx.currency,
                        "subtotal_mxn": str(tx.subtotal_mxn),
                        "tax_mxn": str(tx.tax_mxn),
                        "total_mxn": str(tx.total_mxn),
                        "duration_days": tx.duration_days,
                        "status": tx.status,
                        "is_sandbox": tx.is_sandbox,
                        "starts_at": tx.starts_at.isoformat() if tx.starts_at else None,
                        "expires_at": tx.expires_at.isoformat() if tx.expires_at else None,
                        "created_at": tx.created_at.isoformat() if tx.created_at else None,
                    }
                )

        route_accesses_export = []
        if hasattr(user, "route_accesses"):
            for route in user.route_accesses.order_by("-is_primary", "-expires_at"):
                route_accesses_export.append(
                    {
                        "id": str(route.id),
                        "university_id": route.university_id,
                        "area_id": route.area_id,
                        "plan_code": route.plan_code,
                        "is_primary": route.is_primary,
                        "starts_at": route.starts_at.isoformat() if route.starts_at else None,
                        "expires_at": route.expires_at.isoformat() if route.expires_at else None,
                        "last_area_switch_at": (
                            route.last_area_switch_at.isoformat() if route.last_area_switch_at else None
                        ),
                        "created_at": route.created_at.isoformat() if route.created_at else None,
                    }
                )

        # 4. Registros de consentimiento (apps.consents)
        from apps.consents.models import ConsentRecord

        consents_qs = (
            ConsentRecord.objects.filter(user=user)
            .select_related("template")
            .order_by("-accepted_at")
        )
        consent_records_export = [
            {
                "id": str(record.id),
                "code": record.template.code,
                "version": record.template.version,
                "title_es": record.template.title_es,
                "accepted_at": record.accepted_at.isoformat() if record.accepted_at else None,
                "ip_address": record.ip_address,
                "user_agent": record.user_agent,
            }
            for record in consents_qs
        ]

        # 5. Solicitudes de enmienda de registros (apps.accounts)
        from apps.accounts.models import RecordAmendmentRequest

        amendments_qs = RecordAmendmentRequest.objects.filter(student=user).order_by("-requested_at")
        amendment_requests_export = [
            {
                "id": str(item.id),
                "record_type": item.record_type,
                "description": item.description,
                "status": item.status,
                "requested_at": item.requested_at.isoformat() if item.requested_at else None,
                "resolved_at": item.resolved_at.isoformat() if item.resolved_at else None,
                "resolution_notes": item.resolution_notes,
            }
            for item in amendments_qs
        ]

        export_data = {
            "personal_information": personal_info,
            "exam_attempts": attempts_export,
            "study_goal": study_goal_export,
            "study_goals": study_goals_export,
            "study_activities": study_activities_export,
            "payment_transactions": payment_transactions_export,
            "route_accesses": route_accesses_export,
            "consent_records": consent_records_export,
            "amendment_requests": amendment_requests_export,
        }

        return Response(export_data, status=status.HTTP_200_OK)


# Alias temporal por retrocompatibilidad con imports previos.
FARPAExportDataView = ArcoDataExportView


class RecordAmendmentRequestView(APIView):
    """
    ARCHIVO: accounts/views.py
    ÁREA: FERPA / Enmienda de Registros
    PROPÓSITO: Endpoint para que un estudiante pueda ver y crear solicitudes de enmienda de sus registros (calificaciones, asistencia, etc.).
    RELACIÓN: Vinculado a accounts.models.RecordAmendmentRequest y accounts.serializers.RecordAmendmentRequestSerializer.
    DEPENDENCIAS: rest_framework.views.APIView, rest_framework.permissions.IsAuthenticated
    EFECTOS SECUNDARIOS: Crea un nuevo registro en la base de datos al hacer POST.
    RIESGOS: Se podría implementar un rate limit (throttle) para evitar spam de solicitudes.
    """

    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = "amendments"

    def get(self, request, *args, **kwargs):
        from apps.accounts.models import RecordAmendmentRequest
        from apps.accounts.serializers import RecordAmendmentRequestSerializer
        
        requests = RecordAmendmentRequest.objects.filter(student=request.user)
        serializer = RecordAmendmentRequestSerializer(requests, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request, *args, **kwargs):
        from apps.accounts.serializers import RecordAmendmentRequestSerializer
        
        serializer = RecordAmendmentRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(student=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

class DirectoryOptOutView(APIView):
    """
    AREA: accounts / cumplimiento legal (FERPA)
    PROPOSITO: Permite al usuario ocultar su perfil del directorio publico (Opt-Out).
    RELACION: Se relaciona con Profile.is_directory_hidden.
    DEPENDENCIAS: APIView, IsAuthenticated
    EFECTOS SECUNDARIOS: Modifica Profile.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, *args, **kwargs):
        profile = getattr(request.user, 'profile', None)
        if not profile:
            return Response({"is_directory_hidden": False})
        return Response({"is_directory_hidden": profile.is_directory_hidden})

    def patch(self, request, *args, **kwargs):
        serializer = DirectoryOptOutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        is_hidden = serializer.validated_data["is_directory_hidden"]
        profile, _ = Profile.objects.get_or_create(user=request.user)
        profile.is_directory_hidden = is_hidden
        profile.save(update_fields=["is_directory_hidden"])
        return Response({"is_directory_hidden": profile.is_directory_hidden})
