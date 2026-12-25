from django.urls import path
from rest_framework_simplejwt.views import TokenVerifyView

from apps.accounts.views import (
    ArcoDataExportView,
    CookieTokenRefreshView,
    CurrentUserView,
    DeactivateAccountView,
    DeleteAccountView,
    DirectoryOptOutView,
    EmailVerificationView,
    LoginView,
    LogoutView,
    PasswordChangeView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    PasswordVerifyView,
    ProfileImageView,
    RecordAmendmentRequestView,
    RegisterView,
    ResendVerificationView,
)
from apps.accounts.views_google import GoogleLoginView

app_name = "accounts"

urlpatterns = [
    path("auth/register/", RegisterView.as_view(), name="auth-register"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/google/", GoogleLoginView.as_view(), name="auth-google-login"),
    path("auth/token/refresh/", CookieTokenRefreshView.as_view(), name="auth-token-refresh"),
    path("auth/token/verify/", TokenVerifyView.as_view(), name="auth-token-verify"),
    path("auth/confirm-email/", EmailVerificationView.as_view(), name="auth-confirm-email"),
    path("auth/verify-email/", EmailVerificationView.as_view(), name="auth-verify-email"),
    path("auth/email/verify/", EmailVerificationView.as_view(), name="auth-email-verify"),  # legacy alias
    path("auth/resend-verification/", ResendVerificationView.as_view(), name="auth-resend-verification"),
    path("auth/me/", CurrentUserView.as_view(), name="auth-me"),
    path("auth/password/verify/", PasswordVerifyView.as_view(), name="auth-password-verify"),
    path("auth/password/change/", PasswordChangeView.as_view(), name="auth-password-change"),
    path("auth/password/reset/", PasswordResetRequestView.as_view(), name="auth-password-reset"),
    path("auth/password/reset/confirm/", PasswordResetConfirmView.as_view(), name="auth-password-reset-confirm"),
    path("auth/me/avatar/", ProfileImageView.as_view(), name="auth-avatar"),
    path("auth/deactivate/", DeactivateAccountView.as_view(), name="auth-deactivate"),
    path("auth/delete-account/", DeleteAccountView.as_view(), name="auth-delete-account"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/export-data/", ArcoDataExportView.as_view(), name="auth-export-data"),
    path("auth/directory-opt-out/", DirectoryOptOutView.as_view(), name="auth-directory-opt-out"),
    path("auth/amendments/", RecordAmendmentRequestView.as_view(), name="auth-amendments"),
]
