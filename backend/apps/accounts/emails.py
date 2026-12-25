import logging
from urllib.parse import urlencode

from django.conf import settings
from django.core.mail import send_mail
from django.utils.translation import gettext as _

logger = logging.getLogger(__name__)


def build_verification_link(user_id, token: str) -> str:
    """
    Build the URL that the frontend will use to confirm the email.
    Defaults to FRONTEND_VERIFY_EMAIL_URL and appends the uid/token as query params.
    """
    base_url = settings.FRONTEND_VERIFY_EMAIL_URL.rstrip("/")
    query = urlencode({"uid": user_id, "token": token})
    separator = "&" if "?" in base_url else "?"
    return f"{base_url}{separator}{query}"


def send_verification_email(user, token: str) -> bool:
    """Send a plain-text verification email to the recently registered user."""
    verification_link = build_verification_link(user.id, token)
    subject = _("Confirma tu correo en UniEXAMínate")
    message = _(
        "Hola {name},\n\n"
        "Gracias por registrarte en UniEXAMínate. Para activar tu cuenta, "
        "haz clic en el siguiente enlace o cópialo en tu navegador:\n\n"
        "{link}\n\n"
        "Si tú no iniciaste este proceso, puedes ignorar este correo."
    ).format(name=user.full_name or user.email, link=verification_link)

    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
        return True
    except Exception:
        logger.exception("Failed to send verification email to %s", user.email)
        return False


def build_password_reset_link(user_id, token: str) -> str:
    """
    Build the URL that the frontend will use to reset the password.
    Defaults to FRONTEND_PASSWORD_RESET_URL and appends the uid/token as query params.
    """
    # Assuming FRONTEND_PASSWORD_RESET_URL is something like "https://myapp.com/password-reset"
    # If not set, fallback to the same domain structure
    base_url = getattr(settings, "FRONTEND_PASSWORD_RESET_URL", settings.FRONTEND_VERIFY_EMAIL_URL.replace("confirm-email", "password-reset")).rstrip("/")
    query = urlencode({"uid": user_id, "token": token})
    separator = "&" if "?" in base_url else "?"
    return f"{base_url}{separator}{query}"


def send_password_reset_email(user, token: str) -> bool:
    """Send a plain-text password reset email."""
    from django.utils.http import urlsafe_base64_encode
    from django.utils.encoding import force_bytes
    
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    reset_link = build_password_reset_link(uid, token)
    
    subject = _("Restablecer tu contraseña en UniEXAMínate")
    message = _(
        "Hola {name},\n\n"
        "Has solicitado restablecer tu contraseña en UniEXAMínate. "
        "Para elegir una nueva contraseña, haz clic en el siguiente enlace o cópialo en tu navegador:\n\n"
        "{link}\n\n"
        "Si no solicitaste este cambio, puedes ignorar de forma segura este correo.\n\n"
        "El enlace expirará pronto por razones de seguridad."
    ).format(name=user.full_name or user.email, link=reset_link)

    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
        return True
    except Exception:
        logger.exception("Failed to send password reset email to %s", user.email)
        return False

