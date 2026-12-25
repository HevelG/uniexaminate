import logging

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

from apps.accounts.models import LoginLog, Profile, RegistrationAttempt
from apps.accounts.serializers import UserPublicSerializer
from apps.accounts.views import _set_auth_cookies
from apps.consents.models import ConsentRecord, ConsentTemplate
from apps.payments.catalog import ensure_vip_route_slots

logger = logging.getLogger(__name__)
User = get_user_model()


def _parse_accept_terms(request_data) -> bool:
    if not hasattr(request_data, "get"):
        return False
    raw_accept = request_data.get("accept_terms")
    if isinstance(raw_accept, bool):
        return raw_accept
    if isinstance(raw_accept, str) and raw_accept.strip().lower() in ("1", "true", "yes", "on"):
        return True
    consents = request_data.get("consents")
    if isinstance(consents, (list, tuple)):
        return any(str(item).strip().lower().startswith("tos:") for item in consents)
    return False


class GoogleLoginView(APIView):
    """Authenticates and optionally registers users exclusively via verified Google OAuth tokens."""

    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth_login"

    def post(self, request, *args, **kwargs):
        credential = request.data.get("credential")
        if not credential:
            return Response(
                {"detail": "Falta la credencial de autenticación de Google."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        client_id = (getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", "") or "").strip()
        if not client_id:
            return Response(
                {"detail": "El servidor no está configurado para Google OAuth."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        try:
            idinfo = id_token.verify_oauth2_token(credential, google_requests.Request(), client_id)
        except Exception as exc:  # broad: library raises generic exceptions
            logger.warning("Google token verification failed: %s", exc)
            return Response(
                {"detail": "Token de Google inválido o expirado."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        email = idinfo.get("email")
        if not email:
            return Response(
                {"detail": "La cuenta de Google no proporcionó un correo electrónico."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        email_verified = bool(idinfo.get("email_verified", False))
        if not email_verified:
            return Response(
                {"detail": "Tu cuenta de Google debe tener el correo verificado para acceder."},
                status=status.HTTP_403_FORBIDDEN,
            )

        email_normalized = email.strip().lower()
        whitelist = getattr(settings, "REGISTRATION_WHITELIST", set())
        collaborators = getattr(settings, "COLLABORATOR_WHITELIST", set())
        paid_whitelist = getattr(settings, "PAID_WHITELIST", set())
        vip_whitelist = getattr(settings, "VIP_EMAILS_WHITELIST", set())
        if whitelist and (
            email_normalized not in whitelist
            and email_normalized not in collaborators
            and email_normalized not in paid_whitelist
            and email_normalized not in vip_whitelist
        ):
            return Response(
                {"detail": "El correo no está autorizado para acceder."},
                status=status.HTTP_403_FORBIDDEN,
            )

        first_name = (idinfo.get("given_name") or "").strip()[:150]
        last_name = (idinfo.get("family_name") or "").strip()[:150]
        ip_addr = request.META.get("REMOTE_ADDR")
        user_agent = (request.META.get("HTTP_USER_AGENT", "") or "")[:255]

        is_new_user = False
        user = User.objects.filter(email__iexact=email_normalized).first()

        if user is None:
            if not _parse_accept_terms(request.data):
                return Response(
                    {
                        "code": "terms_required",
                        "email": email_normalized,
                        "detail": "Acepta los Términos y Condiciones y el Aviso de Privacidad para completar tu registro con Google.",
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            fallback_first = first_name or email_normalized.split("@", 1)[0][:150] or "Estudiante"
            with transaction.atomic():
                user = User.objects.create_user(
                    email=email_normalized,
                    password=None,
                    first_name=fallback_first,
                    last_name=last_name,
                    preferred_language="es",
                    is_active=True,
                    is_verified=True,
                )
                Profile.objects.get_or_create(user=user)
                tos_template = (
                    ConsentTemplate.objects.filter(code="tos", is_active=True)
                    .order_by("-version")
                    .first()
                )
                if tos_template is not None:
                    ConsentRecord.objects.create(
                        user=user,
                        template=tos_template,
                        ip_address=ip_addr,
                        user_agent=user_agent,
                    )
                RegistrationAttempt.objects.create(
                    email=email_normalized[:254],
                    ip_address=ip_addr,
                    was_successful=True,
                )
            is_new_user = True
        else:
            if user.account_status == "deactivated" or not user.is_active:
                return Response(
                    {"detail": "Esta cuenta se encuentra desactivada o suspendida."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            updates = []
            if not user.is_verified:
                user.is_verified = True
                updates.append("is_verified")
            if first_name and not user.first_name:
                user.first_name = first_name
                updates.append("first_name")
            if last_name and not user.last_name:
                user.last_name = last_name
                updates.append("last_name")
            if updates:
                user.save(update_fields=updates)

        ensure_vip_route_slots(user)

        LoginLog.objects.create(
            user=user,
            ip_address=ip_addr,
            user_agent=user_agent,
        )

        refresh = RefreshToken.for_user(user)
        access_token = str(refresh.access_token)
        refresh_token = str(refresh)

        response = Response(
            {
                "access": access_token,
                "refresh": refresh_token,
                "is_new_user": is_new_user,
                "user": UserPublicSerializer(user, context={"request": request}).data,
            },
            status=status.HTTP_200_OK,
        )

        _set_auth_cookies(response, access_token=access_token, refresh_token=refresh_token)
        return response
