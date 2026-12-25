# -*- coding: utf-8 -*-
"""
Django settings for examinate_backend project.

Base configuration for the UniEXAMínate REST API.
"""
import os
from datetime import timedelta
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent


def env_bool(name, default=False):
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in ("1", "true", "yes", "on")


def env_list(name, default=None):
    value = os.getenv(name)
    if not value:
        return default or []
    return [item.strip() for item in value.split(",") if item.strip()]


def env_int(name, default):
    try:
        return int(os.getenv(name, default))
    except (TypeError, ValueError):
        return default


def env_hosts(name, default=None):
    hosts = env_list(name, default)
    return [host.strip() for host in hosts if host and host.strip()]


def is_local_host(host):
    if not host:
        return False
    normalized = host.strip().lower()
    if normalized in {"localhost", "127.0.0.1", "[::1]"}:
        return True
    return normalized.endswith(".localhost") or normalized.endswith(".local")


VALID_ENVIRONMENTS = {"production", "staging", "development"}
_raw_environment = os.getenv("DJANGO_ENV") or os.getenv("ENVIRONMENT") or ""
ENVIRONMENT = _raw_environment.strip().lower()
if ENVIRONMENT not in VALID_ENVIRONMENTS:
    ENVIRONMENT = ""

if not ENVIRONMENT:
    inferred_hosts = env_hosts("DJANGO_ALLOWED_HOSTS", [])
    if os.getenv("RENDER") or os.getenv("RENDER_EXTERNAL_HOSTNAME"):
        ENVIRONMENT = "production"
    elif inferred_hosts and any(not is_local_host(host) for host in inferred_hosts):
        ENVIRONMENT = "production"
    else:
        ENVIRONMENT = "development"

IS_PRODUCTION = ENVIRONMENT in {"production", "staging"}


# Feature flags y listas de acceso iniciales
FEATURE_EMAIL_VERIFICATION = env_bool("FEATURE_EMAIL_VERIFICATION", False)
FEATURE_GOOGLE_ONLY_AUTH = env_bool("FEATURE_GOOGLE_ONLY_AUTH", True)
REGISTRATION_WHITELIST = {
    email.strip().lower()
    for email in env_list("REGISTRATION_WHITELIST", [])
    if email.strip()
}
COLLABORATOR_WHITELIST = {
    email.strip().lower()
    for email in env_list("COLLABORATOR_WHITELIST", [])
    if email.strip()
}
VIP_EMAILS_WHITELIST = {
    email.strip().lower()
    for email in env_list("VIP_EMAILS_WHITELIST", [])
    if email.strip()
}
PAID_WHITELIST = {
    email.strip().lower()
    for email in env_list("PAID_WHITELIST", [])
    if email.strip()
}


if IS_PRODUCTION:
    SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "")
    if not SECRET_KEY:
        raise ImproperlyConfigured(
            "DJANGO_SECRET_KEY must be set in production/staging environments."
        )
    if len(SECRET_KEY.encode("utf-8")) < 32:
        raise ImproperlyConfigured(
            "DJANGO_SECRET_KEY must be at least 32 bytes long in production/staging environments."
        )
else:
    SECRET_KEY = (
        os.getenv("DJANGO_SECRET_KEY")
        or "dev-only-insecure-secret-key-change-me-at-least-48-chars"
    )

DEBUG = False if IS_PRODUCTION else env_bool("DJANGO_DEBUG", True)

if IS_PRODUCTION:
    ALLOWED_HOSTS = env_hosts("DJANGO_ALLOWED_HOSTS", [])
    if not ALLOWED_HOSTS:
        raise ImproperlyConfigured(
            "DJANGO_ALLOWED_HOSTS must be set in production/staging environments."
        )
    if "*" in ALLOWED_HOSTS:
        raise ImproperlyConfigured(
            "DJANGO_ALLOWED_HOSTS cannot include '*' in production/staging environments."
        )
else:
    ALLOWED_HOSTS = env_hosts(
        "DJANGO_ALLOWED_HOSTS",
        ["localhost", "127.0.0.1", "[::1]"],
    )


INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third party
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    # Project apps
    "apps.accounts",
    "apps.consents",
    "apps.exams",
    "apps.payments",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.middleware.locale.LocaleMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "examinate_backend.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "examinate_backend.wsgi.application"


DATABASE_URL = os.getenv("DATABASE_URL")
if DATABASE_URL:
    DATABASES = {
        "default": dj_database_url.parse(
            DATABASE_URL,
            conn_max_age=600,
        )
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }


AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]


from django.utils.translation import gettext_lazy as _

LANGUAGE_CODE = os.getenv("LANGUAGE_CODE", "es")

LANGUAGES = (
    ("es", _("Spanish")),
)

TIME_ZONE = os.getenv("TIME_ZONE", "America/Mexico_City")

USE_I18N = True

USE_TZ = True


STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

MEDIA_URL = os.getenv("MEDIA_URL", "/media/")
MEDIA_ROOT_ENV = os.getenv("MEDIA_ROOT", "").strip()
PERSISTENT_DISK_PATH = os.getenv("PERSISTENT_DISK_PATH", "").strip()
if MEDIA_ROOT_ENV:
    MEDIA_ROOT = Path(MEDIA_ROOT_ENV)
elif PERSISTENT_DISK_PATH:
    MEDIA_ROOT = Path(PERSISTENT_DISK_PATH) / "media"
elif os.path.exists("/disk"):
    MEDIA_ROOT = Path("/disk") / "media"
else:
    MEDIA_ROOT = BASE_DIR / "media"

if not os.path.exists(MEDIA_ROOT):
    try:
        os.makedirs(MEDIA_ROOT, exist_ok=True)
    except Exception:
        pass

SERVE_MEDIA = env_bool("SERVE_MEDIA", DEBUG)

PRIVATE_REACTIVOS_ROOT_ENV = os.getenv("PRIVATE_REACTIVOS_ROOT", "").strip()
if PRIVATE_REACTIVOS_ROOT_ENV:
    PRIVATE_REACTIVOS_ROOT = Path(PRIVATE_REACTIVOS_ROOT_ENV).resolve()
elif PERSISTENT_DISK_PATH:
    PRIVATE_REACTIVOS_ROOT = (Path(PERSISTENT_DISK_PATH) / "private_reactivos").resolve()
else:
    PRIVATE_REACTIVOS_ROOT = (BASE_DIR / "private_reactivos").resolve()

if not os.path.exists(PRIVATE_REACTIVOS_ROOT):
    try:
        os.makedirs(PRIVATE_REACTIVOS_ROOT, exist_ok=True)
    except Exception:
        pass

PRIVATE_GUIDES_ROOT_ENV = os.getenv("PRIVATE_GUIDES_ROOT", "").strip()
if PRIVATE_GUIDES_ROOT_ENV:
    PRIVATE_GUIDES_ROOT = Path(PRIVATE_GUIDES_ROOT_ENV).resolve()
elif PERSISTENT_DISK_PATH:
    PRIVATE_GUIDES_ROOT = (Path(PERSISTENT_DISK_PATH) / "private_guias").resolve()
elif os.path.exists("/disk"):
    PRIVATE_GUIDES_ROOT = (Path("/disk") / "private_guias").resolve()
else:
    PRIVATE_GUIDES_ROOT = (BASE_DIR / "private_guias").resolve()

if not os.path.exists(PRIVATE_GUIDES_ROOT):
    try:
        os.makedirs(PRIVATE_GUIDES_ROOT, exist_ok=True)
    except Exception:
        pass

AUTH_USER_MODEL = "accounts.User"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "apps.accounts.authentication.CookieJWTAuthentication",
        "rest_framework.authentication.SessionAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticatedOrReadOnly",),
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 12,
    "DEFAULT_VERSIONING_CLASS": "rest_framework.versioning.NamespaceVersioning",
    "DEFAULT_THROTTLE_CLASSES": (
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
        "rest_framework.throttling.ScopedRateThrottle",
    ),
    "DEFAULT_THROTTLE_RATES": {
        "anon": os.getenv("THROTTLE_ANON_RATE", "120/min"),
        "user": os.getenv("THROTTLE_USER_RATE", "300/min"),
        "auth_login": os.getenv("THROTTLE_AUTH_LOGIN_RATE", "30/min"),
        "auth_register": os.getenv("THROTTLE_AUTH_REGISTER_RATE", "30/min"),
        "password_reset": os.getenv("THROTTLE_PASSWORD_RESET_RATE", "20/min"),
        "resend_verification": os.getenv("THROTTLE_RESEND_VERIFICATION_RATE", "10/min"),
        "amendments": os.getenv("THROTTLE_AMENDMENTS_RATE", "30/min"),
    },
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=env_int("SIMPLE_JWT_ACCESS_TOKEN_MINUTES", 15)),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=env_int("SIMPLE_JWT_REFRESH_TOKEN_DAYS", 7)),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "AUTH_COOKIE": "access",
    "AUTH_COOKIE_REFRESH": "refresh",
    "AUTH_COOKIE_SECURE": not DEBUG,
    "AUTH_COOKIE_HTTP_ONLY": True,
    "AUTH_COOKIE_PATH": "/",
    "AUTH_COOKIE_SAMESITE": "Lax" if DEBUG else "None",
}

CORS_ALLOW_ALL_ORIGINS = env_bool("CORS_ALLOW_ALL_ORIGINS", DEBUG)
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS", [])
_prod_origins = [
    "https://uniexaminate.org",
    "https://www.uniexaminate.org",
    "https://api.uniexaminate.org",
]
_render_host = os.getenv("RENDER_EXTERNAL_HOSTNAME", "").strip()
if _render_host:
    _prod_origins.append(f"https://{_render_host}")
for origin in _prod_origins:
    if origin not in CORS_ALLOWED_ORIGINS:
        CORS_ALLOWED_ORIGINS.append(origin)
if DEBUG:
    for origin in (
        "http://localhost:4000",
        "http://127.0.0.1:4000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ):
        if origin not in CORS_ALLOWED_ORIGINS:
            CORS_ALLOWED_ORIGINS.append(origin)

CSRF_TRUSTED_ORIGINS = env_list(
    "CSRF_TRUSTED_ORIGINS",
    list(_prod_origins)
    if IS_PRODUCTION
    else [
        "http://localhost:4000",
        "http://127.0.0.1:4000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
)

DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "soporte@uniexaminate.org")
DEFAULT_EMAIL_BACKEND = (
    "django.core.mail.backends.console.EmailBackend"
    if DEBUG
    else "django.core.mail.backends.smtp.EmailBackend"
)
EMAIL_BACKEND = os.getenv("EMAIL_BACKEND", DEFAULT_EMAIL_BACKEND)
EMAIL_HOST = os.getenv("EMAIL_HOST", "")
EMAIL_PORT = env_int("EMAIL_PORT", 587)
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", True)
EMAIL_USE_SSL = env_bool("EMAIL_USE_SSL", False)
EMAIL_TIMEOUT = env_int("EMAIL_TIMEOUT", 10)

GOOGLE_OAUTH_CLIENT_ID = os.getenv("GOOGLE_OAUTH_CLIENT_ID", "")

if not DEBUG:
    if "console" in EMAIL_BACKEND.lower():
        raise ImproperlyConfigured(
            "Production email backend cannot be console. Set EMAIL_BACKEND to SMTP and configure EMAIL_HOST/USER/PASSWORD."
        )
    if "smtp" in EMAIL_BACKEND.lower() and (
        not EMAIL_HOST or not EMAIL_HOST_USER or not EMAIL_HOST_PASSWORD
    ):
        raise ImproperlyConfigured(
            "EMAIL_HOST, EMAIL_HOST_USER, and EMAIL_HOST_PASSWORD must be set when DEBUG=False for SMTP email."
        )

    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = env_bool("SECURE_SSL_REDIRECT", not DEBUG)
    SESSION_COOKIE_SECURE = env_bool("SESSION_COOKIE_SECURE", not DEBUG)
    CSRF_COOKIE_SECURE = env_bool("CSRF_COOKIE_SECURE", not DEBUG)
    SECURE_HSTS_SECONDS = env_int("SECURE_HSTS_SECONDS", 31536000)
    SECURE_HSTS_INCLUDE_SUBDOMAINS = env_bool("SECURE_HSTS_INCLUDE_SUBDOMAINS", True)
    SECURE_HSTS_PRELOAD = env_bool("SECURE_HSTS_PRELOAD", False)
    SECURE_CONTENT_TYPE_NOSNIFF = env_bool("SECURE_CONTENT_TYPE_NOSNIFF", True)
    SECURE_REFERRER_POLICY = os.getenv("SECURE_REFERRER_POLICY", "strict-origin-when-cross-origin")
    X_FRAME_OPTIONS = os.getenv("X_FRAME_OPTIONS", "DENY")

_default_backend_url = (
    f"https://{os.getenv('RENDER_EXTERNAL_HOSTNAME')}"
    if os.getenv("RENDER_EXTERNAL_HOSTNAME")
    else "http://localhost:8000"
)
BACKEND_URL = os.getenv("BACKEND_URL", _default_backend_url).rstrip("/")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:4000").rstrip("/")
FRONTEND_VERIFY_EMAIL_URL = os.getenv(
    "FRONTEND_VERIFY_EMAIL_URL",
    f"{FRONTEND_URL}/confirm-email",
)
FRONTEND_PASSWORD_RESET_URL = os.getenv(
    "FRONTEND_PASSWORD_RESET_URL",
    f"{FRONTEND_URL}/password-reset",
)

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
