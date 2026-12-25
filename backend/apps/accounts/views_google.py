import logging

from django.conf import settings
from django.contrib.auth import get_user_model
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import LoginLog
from apps.accounts.serializers import UserPublicSerializer
from apps.accounts.views import _set_auth_cookies

logger = logging.getLogger(__name__)
User = get_user_model()


class GoogleLoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth_login"

    def post(self, request, *args, **kwargs):
        credential = request.data.get("credential")
        if not credential:
            return Response(
                {"detail": "Falta la credencial de autenticación."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        client_id = getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", "")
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
                {"detail": "El token de Google no incluye correo electrónico."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        email_normalized = email.strip().lower()
        whitelist = getattr(settings, "REGISTRATION_WHITELIST", set())
        collaborators = getattr(settings, "COLLABORATOR_WHITELIST", set())
        paid_whitelist = getattr(settings, "PAID_WHITELIST", set())
        vip_whitelist = getattr(settings, "VIP_EMAILS_WHITELIST", set())
        # Si la whitelist de registro está activa, restringimos a ella (y a profesores, VIPs o de pago)
        if whitelist and (
            email_normalized not in whitelist
            and email_normalized not in collaborators
            and email_normalized not in paid_whitelist
            and email_normalized not in vip_whitelist
        ):
            return Response(
                {"detail": "El correo no está autorizado para registrarse."},
                status=status.HTTP_403_FORBIDDEN,
            )

        email_verified = bool(idinfo.get("email_verified", True))
        first_name = idinfo.get("given_name") or ""
        last_name = idinfo.get("family_name") or ""

        # Bloquear auto-registro: el usuario debe existir en la base de datos
        try:
            user = User.objects.get(email__iexact=email_normalized)
        except User.DoesNotExist:
            return Response(
                {"detail": "No existe una cuenta con este correo. Por favor, realiza tu solicitud de registro primero."},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Nunca reactivar cuentas desactivadas o suspendidas mediante login OAuth
        if user.account_status == "deactivated" or not user.is_active:
            return Response(
                {"detail": "Esta cuenta se encuentra desactivada o suspendida."},
                status=status.HTTP_403_FORBIDDEN,
            )

        updates = []
        if not user.is_verified:
            if email_verified or not settings.FEATURE_EMAIL_VERIFICATION:
                user.is_verified = True
                updates.append("is_verified")
            else:
                return Response(
                    {"detail": "La cuenta no ha sido verificada. Revisa tu correo para confirmarla."},
                    status=status.HTTP_403_FORBIDDEN,
                )
        if first_name and not user.first_name:
            user.first_name = first_name
            updates.append("first_name")
        if last_name and not user.last_name:
            user.last_name = last_name
            updates.append("last_name")

        if updates:
            user.save(update_fields=updates)

        from apps.payments.catalog import ensure_vip_route_slots
        ensure_vip_route_slots(user)

        ip_addr = request.META.get("REMOTE_ADDR")
        user_agent = request.META.get("HTTP_USER_AGENT", "")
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
                "user": UserPublicSerializer(user, context={"request": request}).data,
            },
            status=status.HTTP_200_OK,
        )

        _set_auth_cookies(response, access_token=access_token, refresh_token=refresh_token)

        return response
