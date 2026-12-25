import io
import os
import tempfile
import uuid
from decimal import Decimal
from unittest.mock import patch
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import OperationalError
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from django.utils.translation import gettext as _
from PIL import Image, PngImagePlugin
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken

from apps.accounts.models import (
    EmailVerification,
    LoginLog,
    Profile,
    RecordAmendmentRequest,
    RegistrationAttempt,
    StudentGroup,
)
from apps.consents.models import ConsentRecord, ConsentTemplate
from apps.exams.models import ExamAttempt, StudentStudyGoal, StudyActivityEvent
from apps.payments.models import PaymentTransaction, UserRouteAccess

User = get_user_model()


class EmailVerificationViewTests(APITestCase):
    def setUp(self):
        self.client.defaults['HTTP_ACCEPT_LANGUAGE'] = 'es'
        self.user = User.objects.create_user(
            email="person@example.com",
            password="StrongPass123",
            first_name="Test",
            last_name="User",
            is_active=False,
            is_verified=False,
        )
        self.verification = EmailVerification.objects.create(
            user=self.user,
            token="test-token-123",
            expires_at=timezone.now() + timedelta(hours=1),
        )
        self.url = reverse("api_v1:auth-confirm-email")

    def _payload(self, token=None, uid=None):
        return {"uid": str(uid or self.user.id), "token": token or self.verification.token}

    def test_verify_email_success(self):
        response = self.client.post(self.url, self._payload())
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.json().get("detail"),
            _("Correo verificado. Ya puedes iniciar sesión."),
        )

        self.user.refresh_from_db()
        self.verification.refresh_from_db()
        self.assertTrue(self.user.is_verified)
        self.assertTrue(self.user.is_active)
        self.assertIsNotNone(self.verification.consumed_at)

    def test_verify_email_missing_token(self):
        response = self.client.post(self.url, {"uid": str(self.user.id)})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("detail", response.json())

    def test_verify_email_expired_token(self):
        self.verification.expires_at = timezone.now() - timedelta(minutes=1)
        self.verification.save(update_fields=["expires_at"])

        response = self.client.post(self.url, self._payload())
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_active)
        self.assertFalse(self.user.is_verified)

    def test_verify_email_consumed_token(self):
        self.verification.consumed_at = timezone.now()
        self.verification.save(update_fields=["consumed_at"])

        response = self.client.post(self.url, self._payload())
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_active)
        self.assertFalse(self.user.is_verified)

    def test_verify_email_invalid_uid(self):
        response = self.client.post(self.url, self._payload(uid=uuid.uuid4()))
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_active)
        self.assertFalse(self.user.is_verified)


class LoginViewTests(APITestCase):
    def setUp(self):
        self.client.defaults['HTTP_ACCEPT_LANGUAGE'] = 'es'
        self.password = "StrongPass123"
        self.user = User.objects.create_user(
            email="login@example.com",
            password=self.password,
            first_name="Test",
            last_name="User",
            is_active=False,
            is_verified=False,
        )
        self.url = reverse("api_v1:auth-login")

    def test_login_blocked_for_inactive_user(self):
        response = self.client.post(self.url, {"email": self.user.email, "password": self.password}, format="json")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn(_("Cuenta desactivada."), response.json().get("detail", ""))

    def test_login_success_after_activation(self):
        self.user.is_active = True
        self.user.is_verified = True
        self.user.save(update_fields=["is_active", "is_verified"])

        response = self.client.post(self.url, {"email": self.user.email, "password": self.password}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.json())
        self.assertIn("refresh", response.json())


@override_settings(FEATURE_EMAIL_VERIFICATION=False)
class RegisterWhitelistTests(APITestCase):
    def setUp(self):
        self.url = reverse("api_v1:auth-register")
        self.client.defaults['HTTP_ACCEPT_LANGUAGE'] = 'es'
        ConsentTemplate.objects.get_or_create(
            code="tos",
            version=1,
            defaults={
                "title_es": "Terminos",
                "title_en": "Terms",
                "body_es": "Texto de terminos.",
                "body_en": "Terms text.",
                "published_at": timezone.now(),
                "is_active": True,
            }
        )

    def _payload(self, email):
        return {
            "email": email,
            "first_name": "Test",
            "last_name": "User",
            "password": "StrongPass123",
            "consents": ["tos:v1"],
        }

    @override_settings(REGISTRATION_WHITELIST={"kfolsom4@stallions.abac.edu"})
    def test_register_allows_whitelisted_email(self):
        response = self.client.post(
            self.url,
            self._payload("kfolsom4@stallions.abac.edu"),
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(User.objects.filter(email="kfolsom4@stallions.abac.edu").exists())

    @override_settings(REGISTRATION_WHITELIST={"kfolsom4@stallions.abac.edu"})
    def test_register_rejects_non_whitelisted_email(self):
        response = self.client.post(self.url, self._payload("other@example.com"), format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", response.json())

    @override_settings(REGISTRATION_WHITELIST={"kfolsom4@stallions.abac.edu"})
    def test_register_normalizes_email(self):
        response = self.client.post(
            self.url,
            self._payload("  KFOlsom4@STALLIONS.ABAC.EDU  "),
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(User.objects.filter(email="kfolsom4@stallions.abac.edu").exists())


@override_settings(FEATURE_EMAIL_VERIFICATION=False, GOOGLE_OAUTH_CLIENT_ID="test-client")
class GoogleLoginWhitelistTests(APITestCase):
    def setUp(self):
        self.url = reverse("api_v1:auth-google-login")
        self.client.defaults['HTTP_ACCEPT_LANGUAGE'] = 'es'

    def _post(self):
        return self.client.post(self.url, {"credential": "test-token"}, format="json")

    @override_settings(REGISTRATION_WHITELIST={"kfolsom4@stallions.abac.edu"})
    @patch("apps.accounts.views_google.id_token.verify_oauth2_token")
    def test_google_login_rejects_non_whitelisted_email(self, mock_verify):
        mock_verify.return_value = {
            "email": "other@example.com",
            "email_verified": True,
            "given_name": "Test",
            "family_name": "User",
        }
        response = self._post()
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("detail", response.json())

    @override_settings(REGISTRATION_WHITELIST={"kfolsom4@stallions.abac.edu"})
    @patch("apps.accounts.views_google.id_token.verify_oauth2_token")
    def test_google_login_allows_whitelisted_email(self, mock_verify):
        User.objects.create_user(
            email="kfolsom4@stallions.abac.edu",
            password="StrongPass123",
            first_name="Test",
            last_name="User",
        )
        mock_verify.return_value = {
            "email": "kfolsom4@stallions.abac.edu",
            "email_verified": True,
            "given_name": "Test",
            "family_name": "User",
        }
        response = self._post()
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(User.objects.filter(email="kfolsom4@stallions.abac.edu").exists())

    @override_settings(REGISTRATION_WHITELIST={"kfolsom4@stallions.abac.edu"})
    @patch("apps.accounts.views_google.id_token.verify_oauth2_token")
    def test_google_login_normalizes_email(self, mock_verify):
        User.objects.create_user(
            email="kfolsom4@stallions.abac.edu",
            password="StrongPass123",
            first_name="Test",
            last_name="User",
        )
        mock_verify.return_value = {
            "email": "  KFOlsom4@STALLIONS.ABAC.EDU  ",
            "email_verified": True,
            "given_name": "Test",
            "family_name": "User",
        }
        response = self._post()
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(User.objects.filter(email="kfolsom4@stallions.abac.edu").exists())


class ExportDataViewTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="export_test@example.com",
            password="StrongPass123",
            first_name="Export",
            last_name="User",
        )
        self.url = reverse("api_v1:auth-export-data")

    def test_export_data_returns_personal_information(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertIn("personal_information", data)
        self.assertEqual(data["personal_information"]["email"], "export_test@example.com")
        self.assertEqual(data["exam_attempts"], [])


class TokenRefreshTests(APITestCase):
    def setUp(self):
        self.client.defaults['HTTP_ACCEPT_LANGUAGE'] = 'es'
        self.password = "StrongPass123"
        self.user = User.objects.create_user(
            email="refresh_test@example.com",
            password=self.password,
            first_name="Refresh",
            last_name="User",
            is_active=True,
            is_verified=True,
        )
        self.login_url = reverse("api_v1:auth-login")
        self.refresh_url = reverse("api_v1:auth-token-refresh")

    def test_token_refresh_rotates_refresh_cookie(self):
        # 1. Login to obtain initial cookies
        response = self.client.post(self.login_url, {"email": self.user.email, "password": self.password}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify initial cookies exist
        self.assertIn("access", self.client.cookies)
        self.assertIn("refresh", self.client.cookies)
        
        initial_access = self.client.cookies["access"].value
        initial_refresh = self.client.cookies["refresh"].value
        
        # 2. Call token refresh endpoint (it should read from the "refresh" cookie)
        response = self.client.post(self.refresh_url, {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify both cookies are updated
        self.assertIn("access", self.client.cookies)
        self.assertIn("refresh", self.client.cookies)
        
        new_access = self.client.cookies["access"].value
        new_refresh = self.client.cookies["refresh"].value
        
        self.assertNotEqual(initial_access, new_access)
        self.assertNotEqual(initial_refresh, new_refresh)

    def test_token_refresh_from_body_without_cookie(self):
        login_res = self.client.post(
            self.login_url,
            {"email": self.user.email, "password": self.password},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        refresh_token = login_res.json()["refresh"]
        self.client.cookies.clear()

        response = self.client.post(self.refresh_url, {"refresh": refresh_token}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.json())
        self.assertIn("refresh", response.json())
        self.assertIn("access", response.cookies)
        self.assertIn("refresh", response.cookies)


class DeleteAccountTests(APITestCase):
    def setUp(self):
        self.client.defaults['HTTP_ACCEPT_LANGUAGE'] = 'es'
        self.password = "StrongPass123"
        self.user = User.objects.create_user(
            email="to_be_deleted@example.com",
            password=self.password,
            first_name="Delete",
            last_name="Me",
            is_active=True,
            is_verified=True,
        )
        self.delete_url = reverse("api_v1:auth-delete-account")

    def test_delete_account_unauthenticated(self):
        response = self.client.delete(self.delete_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertTrue(User.objects.filter(email="to_be_deleted@example.com").exists())

    @patch("django.contrib.auth.models.AbstractBaseUser.delete")
    def test_delete_account_success(self, mock_delete):
        mock_delete.return_value = (1, {'accounts.User': 1})
        self.client.force_authenticate(user=self.user)
        response = self.client.delete(self.delete_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.json().get("detail"),
            "Su cuenta y todos sus datos han sido eliminados de forma permanente."
        )
        # Verify cookies are cleared
        self.assertEqual(response.cookies.get("access").value, "")
        self.assertEqual(response.cookies.get("refresh").value, "")


class RegisterAutoLoginTests(APITestCase):
    def setUp(self):
        self.url = reverse("api_v1:auth-register")
        self.me_url = reverse("api_v1:auth-me")
        self.client.defaults["HTTP_ACCEPT_LANGUAGE"] = "es"
        ConsentTemplate.objects.get_or_create(
            code="tos",
            version=1,
            defaults={
                "title_es": "Terminos",
                "title_en": "Terms",
                "body_es": "Texto de terminos.",
                "body_en": "Terms text.",
                "published_at": timezone.now(),
                "is_active": True,
            },
        )

    def _payload(self, email):
        return {
            "email": email,
            "first_name": "Nuevo",
            "last_name": "Aspirante",
            "password": "StrongPass123",
            "consents": ["tos:v1"],
        }

    @override_settings(
        FEATURE_EMAIL_VERIFICATION=False,
        REGISTRATION_WHITELIST=set(),
        PAID_WHITELIST=set(),
        COLLABORATOR_WHITELIST=set(),
        VIP_EMAILS_WHITELIST=set(),
    )
    def test_register_issues_tokens_and_cookies_when_verification_disabled(self):
        response = self.client.post(self.url, self._payload("auto_login@example.com"), format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        data = response.json()
        self.assertTrue(data.get("auto_login"))
        self.assertTrue(data.get("access"))
        self.assertTrue(data.get("refresh"))
        self.assertEqual(self.client.cookies["access"].value, data["access"])
        self.assertEqual(self.client.cookies["refresh"].value, data["refresh"])
        self.assertTrue(LoginLog.objects.filter(user__email="auto_login@example.com").exists())

        me_response = self.client.get(self.me_url)
        self.assertEqual(me_response.status_code, status.HTTP_200_OK)
        self.assertEqual(me_response.json().get("email"), "auto_login@example.com")

    @override_settings(
        FEATURE_EMAIL_VERIFICATION=False,
        REGISTRATION_WHITELIST=set(),
        PAID_WHITELIST={"vip_paid@example.com"},
        COLLABORATOR_WHITELIST=set(),
        VIP_EMAILS_WHITELIST=set(),
    )
    def test_register_blocks_auto_login_for_paid_whitelist_even_when_verification_disabled(self):
        response = self.client.post(self.url, self._payload("vip_paid@example.com"), format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        data = response.json()
        self.assertFalse(data.get("auto_login"))
        self.assertNotIn("access", data)
        self.assertNotIn("refresh", data)
        self.assertNotIn("access", response.cookies)
        user = User.objects.get(email="vip_paid@example.com")
        self.assertFalse(user.is_active)
        self.assertFalse(user.is_verified)
        self.assertFalse(LoginLog.objects.filter(user=user).exists())

    @override_settings(
        FEATURE_EMAIL_VERIFICATION=True,
        REGISTRATION_WHITELIST=set(),
    )
    @patch("apps.accounts.views.send_verification_email", return_value=True)
    def test_register_blocks_auto_login_when_verification_enabled(self, _mock_send):
        response = self.client.post(self.url, self._payload("verify_first@example.com"), format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        data = response.json()
        self.assertFalse(data.get("auto_login"))
        self.assertNotIn("access", data)
        self.assertNotIn("refresh", data)
        self.assertNotIn("access", response.cookies)


class SecurityFixesTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.client.defaults["HTTP_ACCEPT_LANGUAGE"] = "es"
        self.password = "StrongPass123"
        self.user = User.objects.create_user(
            email="student_sec@example.com",
            password=self.password,
            first_name="Ana",
            last_name="Segura",
            is_active=True,
            is_verified=True,
        )
        self.consent_template, _ = ConsentTemplate.objects.get_or_create(
            code="tos",
            version=1,
            defaults={
                "title_es": "Terminos",
                "title_en": "Terms",
                "body_es": "Texto de terminos.",
                "body_en": "Terms text.",
                "published_at": timezone.now(),
                "is_active": True,
            },
        )

    def tearDown(self):
        cache.clear()

    @override_settings(
        VIP_EMAILS_WHITELIST={"vip_prof@example.com"},
        PAID_WHITELIST={"paid_student@example.com"},
    )
    def test_patch_me_ignores_email_change_to_prevent_privilege_escalation(self):
        self.client.force_authenticate(user=self.user)
        me_url = reverse("api_v1:auth-me")

        response = self.client.patch(
            me_url,
            {
                "email": "vip_prof@example.com",
                "first_name": "Ana Editada",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertEqual(self.user.email, "student_sec@example.com")
        self.assertEqual(self.user.first_name, "Ana Editada")
        data = response.json()
        self.assertEqual(data["email"], "student_sec@example.com")
        self.assertFalse(data["is_professor"])
        self.assertFalse(data["is_paid"])

    @override_settings(GOOGLE_OAUTH_CLIENT_ID="test-client")
    @patch("apps.accounts.views_google.id_token.verify_oauth2_token")
    def test_google_login_does_not_reactivate_deactivated_or_inactive_accounts(self, mock_verify):
        deactivated_user = User.objects.create_user(
            email="deactivated_google@example.com",
            password=self.password,
            first_name="Old",
            last_name="User",
            is_active=False,
            account_status="deactivated",
            deactivated_at=timezone.now(),
        )
        suspended_user = User.objects.create_user(
            email="suspended_google@example.com",
            password=self.password,
            first_name="Susp",
            last_name="User",
            is_active=False,
            is_verified=True,
        )
        google_url = reverse("api_v1:auth-google-login")

        for target_user in (deactivated_user, suspended_user):
            mock_verify.return_value = {
                "email": target_user.email,
                "email_verified": True,
                "given_name": "Test",
                "family_name": "User",
            }
            response = self.client.post(google_url, {"credential": "valid-token"}, format="json")
            self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
            target_user.refresh_from_db()
            self.assertFalse(target_user.is_active)
            self.assertFalse(LoginLog.objects.filter(user=target_user).exists())

    @override_settings(
        GOOGLE_OAUTH_CLIENT_ID="test-client",
        REGISTRATION_WHITELIST={"allowed@example.com"},
        VIP_EMAILS_WHITELIST={"vip_google@example.com"},
    )
    @patch("apps.accounts.views_google.id_token.verify_oauth2_token")
    def test_google_login_records_login_log_sets_cookies_and_honors_vip_whitelist(self, mock_verify):
        vip_user = User.objects.create_user(
            email="vip_google@example.com",
            password=self.password,
            first_name="VIP",
            last_name="Google",
            is_active=True,
            is_verified=True,
        )
        google_url = reverse("api_v1:auth-google-login")

        mock_verify.return_value = {
            "email": "vip_google@example.com",
            "email_verified": True,
            "given_name": "VIP",
            "family_name": "Google",
        }
        response = self.client.post(google_url, {"credential": "valid-token"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(LoginLog.objects.filter(user=vip_user).exists())
        self.assertIn("access", response.cookies)
        self.assertIn("refresh", response.cookies)
        self.assertTrue(response.json()["user"]["is_professor"])

        mock_verify.return_value = {
            "email": "blocked_google@example.com",
            "email_verified": True,
        }
        denied = self.client.post(google_url, {"credential": "valid-token"}, format="json")
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("no está autorizado", denied.json()["detail"])

    def test_logout_blacklists_refresh_token_and_sets_samesite_on_deleted_cookies(self):
        login_url = reverse("api_v1:auth-login")
        logout_url = reverse("api_v1:auth-logout")
        refresh_url = reverse("api_v1:auth-token-refresh")

        login_res = self.client.post(
            login_url,
            {"email": self.user.email, "password": self.password},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        refresh_token = login_res.json()["refresh"]

        logout_res = self.client.post(logout_url, {}, format="json")
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)
        self.assertEqual(logout_res.cookies["access"].value, "")
        self.assertEqual(logout_res.cookies["refresh"].value, "")
        self.assertEqual(logout_res.cookies["access"]["samesite"], "Lax")
        self.assertEqual(logout_res.cookies["refresh"]["samesite"], "Lax")
        self.assertTrue(BlacklistedToken.objects.filter(token__token=refresh_token).exists())

        # Refresh token revocado no puede volver a usarse ni enviándolo en el body
        reuse_res = self.client.post(refresh_url, {"refresh": refresh_token}, format="json")
        self.assertEqual(reuse_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_also_blacklists_refresh_token_from_request_body(self):
        login_res = self.client.post(
            reverse("api_v1:auth-login"),
            {"email": self.user.email, "password": self.password},
            format="json",
        )
        refresh_token = login_res.json()["refresh"]
        self.client.cookies.clear()

        logout_res = self.client.post(
            reverse("api_v1:auth-logout"),
            {"refresh": refresh_token},
            format="json",
        )
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)
        self.assertTrue(BlacklistedToken.objects.filter(token__token=refresh_token).exists())

    @override_settings(
        FEATURE_EMAIL_VERIFICATION=False,
        REGISTRATION_WHITELIST={"allowed@example.com"},
        VIP_EMAILS_WHITELIST={"vip_register@example.com"},
        COLLABORATOR_WHITELIST=set(),
        PAID_WHITELIST=set(),
    )
    def test_register_allows_vip_whitelist_forces_verification_and_marks_is_professor(self):
        register_url = reverse("api_v1:auth-register")
        response = self.client.post(
            register_url,
            {
                "email": "VIP_Register@example.com",
                "first_name": "Profe",
                "last_name": "VIP",
                "password": "StrongPass123",
                "consents": ["tos:v1"],
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        data = response.json()
        self.assertFalse(data["auto_login"])
        self.assertNotIn("access", data)
        self.assertNotIn("refresh", data)
        self.assertTrue(data["user"]["is_professor"])

        vip_user = User.objects.get(email="vip_register@example.com")
        self.assertFalse(vip_user.is_active)
        self.assertFalse(vip_user.is_verified)

    def test_directory_opt_out_parses_string_false_and_booleans_correctly(self):
        self.client.force_authenticate(user=self.user)
        opt_out_url = reverse("api_v1:auth-directory-opt-out")

        enable_res = self.client.patch(opt_out_url, {"is_directory_hidden": True}, format="json")
        self.assertEqual(enable_res.status_code, status.HTTP_200_OK)
        self.assertTrue(enable_res.json()["is_directory_hidden"])

        disable_res = self.client.patch(opt_out_url, {"is_directory_hidden": "false"}, format="json")
        self.assertEqual(disable_res.status_code, status.HTTP_200_OK)
        self.assertFalse(disable_res.json()["is_directory_hidden"])
        self.user.profile.refresh_from_db()
        self.assertFalse(self.user.profile.is_directory_hidden)

    def test_delete_account_removes_profile_image_file_from_storage(self):
        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                buffer = io.BytesIO()
                Image.new("RGB", (10, 10), color="blue").save(buffer, format="PNG")
                avatar = SimpleUploadedFile("avatar.png", buffer.getvalue(), content_type="image/png")
                profile, _ = Profile.objects.get_or_create(user=self.user)
                profile.profile_image.save("avatar.png", avatar, save=True)
                image_path = profile.profile_image.path
                self.assertTrue(os.path.exists(image_path))

                self.client.force_authenticate(user=self.user)
                res = self.client.delete(reverse("api_v1:auth-delete-account"))
                self.assertEqual(res.status_code, status.HTTP_200_OK)
                self.assertFalse(os.path.exists(image_path))
                self.assertEqual(res.cookies["access"]["samesite"], "Lax")
                self.assertFalse(User.objects.filter(pk=self.user.pk).exists())

    def test_arco_export_and_versioned_amendments_routes(self):
        StudentStudyGoal.objects.create(
            user=self.user,
            target_university="unam",
            target_area_id="area-1",
            target_career="Ingeniería",
        )
        StudyActivityEvent.objects.create(
            user=self.user,
            activity_type="guide_pdf",
            university_id="unam",
            area_id="area-1",
            resource_title="Guía Matemáticas",
            duration_seconds=300,
        )
        tx = PaymentTransaction.objects.create(
            user=self.user,
            folio="EXU-TEST-001",
            transaction_kind="subscription_initial",
            plan_code="mensual-49",
            plan_name="Plan de acceso Mensual ($49 MXN)",
            subtotal_mxn=Decimal("42.24"),
            tax_mxn=Decimal("6.76"),
            total_mxn=Decimal("49.00"),
            duration_days=30,
            expires_at=timezone.now() + timedelta(days=30),
        )
        UserRouteAccess.objects.create(
            user=self.user,
            university_id="unam",
            area_id="area-1",
            plan_code="mensual-49",
            source_transaction=tx,
            expires_at=timezone.now() + timedelta(days=30),
        )
        long_ua = "Mozilla/5.0 " + ("X" * 350)
        ConsentRecord.objects.create(
            user=self.user,
            template=self.consent_template,
            user_agent=long_ua,
        )
        self.client.force_authenticate(user=self.user)

        v1_amendments_url = reverse("api_v1:auth-amendments")
        legacy_amendments_url = reverse("record_amendments")

        create_res = self.client.post(
            v1_amendments_url,
            {"record_type": "Simulador", "description": "Puntaje incorrecto en intento"},
            format="json",
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(self.client.get(legacy_amendments_url).status_code, status.HTTP_200_OK)
        self.assertEqual(len(self.client.get(v1_amendments_url).json()), 1)

        export_res = self.client.get(reverse("api_v1:auth-export-data"))
        self.assertEqual(export_res.status_code, status.HTTP_200_OK)
        data = export_res.json()
        self.assertEqual(data["study_goal"]["target_career"], "Ingeniería")
        self.assertEqual(len(data["study_activities"]), 1)
        self.assertEqual(len(data["payment_transactions"]), 1)
        self.assertEqual(len(data["route_accesses"]), 1)
        self.assertEqual(len(data["consent_records"]), 1)
        self.assertEqual(data["consent_records"][0]["user_agent"], long_ua)
        self.assertEqual(len(data["amendment_requests"]), 1)

    @override_settings(REGISTRATION_WHITELIST={"allowed@example.com"})
    def test_failed_registration_with_overlong_email_truncates_attempt_log(self):
        long_email = ("a" * 270) + "@example.com"
        res = self.client.post(
            reverse("api_v1:auth-register"),
            {
                "email": long_email,
                "first_name": "Test",
                "last_name": "User",
                "password": "StrongPass123",
                "consents": ["tos:v1"],
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        attempt = RegistrationAttempt.objects.first()
        self.assertIsNotNone(attempt)
        self.assertLessEqual(len(attempt.email), 254)
        self.assertFalse(attempt.was_successful)

    def test_public_id_fallback_is_unique_after_60_collisions(self):
        fixed_now = timezone.now() - timedelta(hours=2)
        with patch("apps.accounts.models.timezone.now", return_value=fixed_now):
            for offset in range(60):
                pid = User.objects._generate_public_id(fixed_now + timedelta(seconds=offset))
                if not User.objects.filter(public_id=pid).exists():
                    User.objects.create_user(
                        email=f"collision_{offset}@example.com",
                        password=self.password,
                        first_name="Col",
                        last_name="User",
                        public_id=pid,
                    )
            extra = User.objects.create_user(
                email="collision_extra@example.com",
                password=self.password,
                first_name="Extra",
                last_name="User",
            )
            self.assertTrue(extra.public_id)
            self.assertLessEqual(len(extra.public_id), 32)
            self.assertEqual(User.objects.filter(public_id=extra.public_id).count(), 1)

    def test_cookie_jwt_authentication_ignores_corrupt_cookie(self):
        self.client.cookies["access"] = "corrupt.invalid.token"
        res = self.client.get(reverse("api_v1:auth-me"))
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_settings_security_defaults_and_verification_email_tildes(self):
        from django.conf import settings
        from django.core import mail
        from django.core.management import call_command
        from apps.accounts.emails import send_verification_email

        self.assertGreaterEqual(len(settings.SECRET_KEY), 48)
        self.assertIsInstance(settings.VIP_EMAILS_WHITELIST, set)
        self.assertIn("DEFAULT_THROTTLE_CLASSES", settings.REST_FRAMEWORK)

        with override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend"):
            mail.outbox.clear()
            self.assertTrue(send_verification_email(self.user, "tok-123"))
            body = mail.outbox[0].body
            self.assertIn("cópialo", body)
            self.assertIn("tú no", body)

            mail.outbox.clear()
            RegistrationAttempt.objects.create(email="rep@example.com", was_successful=True)
            with override_settings(
                BACKEND_URL="https://api.uniexaminate.mx",
                FRONTEND_URL="https://uniexaminate.mx",
            ):
                call_command("send_registration_report")
            self.assertIn(
                "https://api.uniexaminate.mx/admin/accounts/registrationattempt/",
                mail.outbox[0].body,
            )


class ResendVerificationTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.url = reverse("api_v1:auth-resend-verification")
        self.pending_user = User.objects.create_user(
            email="pending_resend@example.com",
            password="StrongPass123",
            first_name="Pendiente",
            last_name="Usuario",
            is_active=False,
            is_verified=False,
        )
        self.old_verification = EmailVerification.objects.create(
            user=self.pending_user,
            token="old-pending-token",
            expires_at=timezone.now() + timedelta(hours=24),
        )

    def tearDown(self):
        cache.clear()

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_resend_verification_sends_new_email_and_invalidates_old_token(self):
        mail.outbox.clear()
        response = self.client.post(
            self.url,
            {"email": "  PENDING_RESEND@EXAMPLE.COM "},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("verificación", response.json()["detail"])
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["pending_resend@example.com"])

        self.old_verification.refresh_from_db()
        self.assertIsNotNone(self.old_verification.consumed_at)

        latest = (
            EmailVerification.objects.filter(user=self.pending_user, consumed_at__isnull=True)
            .order_by("-created_at")
            .first()
        )
        self.assertIsNotNone(latest)
        self.assertNotEqual(latest.token, "old-pending-token")
        self.assertIn(latest.token, mail.outbox[0].body)

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_resend_verification_generic_200_for_unknown_verified_or_deactivated(self):
        User.objects.create_user(
            email="verified_user@example.com",
            password="StrongPass123",
            first_name="Ver",
            last_name="User",
            is_active=True,
            is_verified=True,
        )
        User.objects.create_user(
            email="deactivated_unverified@example.com",
            password="StrongPass123",
            first_name="Deact",
            last_name="User",
            is_active=False,
            is_verified=False,
            account_status="deactivated",
            deactivated_at=timezone.now(),
        )

        mail.outbox.clear()
        for target_email in (
            "unknown_person@example.com",
            "verified_user@example.com",
            "deactivated_unverified@example.com",
        ):
            res = self.client.post(self.url, {"email": target_email}, format="json")
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertIn("verificación", res.json()["detail"])
        self.assertEqual(len(mail.outbox), 0)

    def test_resend_verification_respects_throttle_rate(self):
        for _idx in range(10):
            res = self.client.post(self.url, {"email": "nobody@example.com"}, format="json")
            self.assertEqual(res.status_code, status.HTTP_200_OK)

        throttled = self.client.post(self.url, {"email": "nobody@example.com"}, format="json")
        self.assertEqual(throttled.status_code, status.HTTP_429_TOO_MANY_REQUESTS)


class ProfileImagePillowTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(
            email="avatar_pillow@example.com",
            password="StrongPass123",
            first_name="Avatar",
            last_name="Pillow",
            is_active=True,
            is_verified=True,
        )
        self.avatar_url = reverse("api_v1:auth-avatar")

    def tearDown(self):
        cache.clear()

    def test_profile_image_rejects_fake_image_content(self):
        self.client.force_authenticate(user=self.user)
        fake_file = SimpleUploadedFile("evil.jpg", b"<html>not an image</html>", content_type="image/jpeg")
        res = self.client.post(self.avatar_url, {"profile_image": fake_file}, format="multipart")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("profile_image", res.json())

    def test_profile_image_reencodes_jpeg_strips_exif_and_transposes_orientation(self):
        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                buffer = io.BytesIO()
                img = Image.new("RGB", (20, 10), color="navy")
                exif = img.getexif()
                exif[274] = 6  # Orientación 90° CW -> debe transponer a 10x20
                exif[315] = "AuthorWithPII"
                img.save(buffer, format="JPEG", exif=exif)

                upload = SimpleUploadedFile("photo.jpg", buffer.getvalue(), content_type="image/jpeg")
                self.client.force_authenticate(user=self.user)
                res = self.client.post(self.avatar_url, {"profile_image": upload}, format="multipart")
                self.assertEqual(res.status_code, status.HTTP_200_OK)

                profile = Profile.objects.get(user=self.user)
                with Image.open(profile.profile_image.path) as saved_img:
                    self.assertEqual(saved_img.format, "JPEG")
                    self.assertEqual(saved_img.size, (10, 20))
                    self.assertEqual(dict(saved_img.getexif()), {})

    def test_profile_image_reencodes_png_and_strips_text_metadata(self):
        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                buffer = io.BytesIO()
                img = Image.new("RGBA", (12, 12), color=(10, 20, 30, 128))
                png_info = PngImagePlugin.PngInfo()
                png_info.add_text("Author", "SensitiveUser")
                img.save(buffer, format="PNG", pnginfo=png_info)

                upload = SimpleUploadedFile("badge.png", buffer.getvalue(), content_type="image/png")
                self.client.force_authenticate(user=self.user)
                res = self.client.post(self.avatar_url, {"profile_image": upload}, format="multipart")
                self.assertEqual(res.status_code, status.HTTP_200_OK)

                profile = Profile.objects.get(user=self.user)
                with Image.open(profile.profile_image.path) as saved_img:
                    self.assertEqual(saved_img.format, "PNG")
                    self.assertEqual(saved_img.mode, "RGBA")
                    self.assertNotIn("Author", saved_img.info)


class HealthCheckAndSpanishMessagesTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.health_url = reverse("api-health")

    def tearDown(self):
        cache.clear()

    def test_health_check_returns_200_without_auth_or_throttling(self):
        from examinate_backend.views import HealthCheckView

        self.assertEqual(HealthCheckView.authentication_classes, [])
        self.assertEqual(HealthCheckView.throttle_classes, [])

        self.client.credentials(HTTP_AUTHORIZATION="Bearer invalid.jwt.token")
        response = self.client.get(self.health_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.json(), {"status": "ok", "database": "ok"})

    @patch("examinate_backend.views.connection.ensure_connection", side_effect=OperationalError("DB down"))
    def test_health_check_returns_503_when_database_fails(self, _mock_conn):
        response = self.client.get(self.health_url)
        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(response.json(), {"status": "error", "database": "unavailable"})

    def test_auth_error_messages_are_in_spanish(self):
        bad_login = self.client.post(
            reverse("api_v1:auth-login"),
            {"email": "noexiste@example.com", "password": "wrong"},
            format="json",
        )
        self.assertEqual(bad_login.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertIn("Correo electrónico o contraseña incorrectos", bad_login.json()["detail"])

        bad_reset = self.client.post(
            reverse("api_v1:auth-password-reset-confirm"),
            {
                "uid": "invalid",
                "token": "invalid",
                "new_password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
            },
            format="json",
        )
        self.assertEqual(bad_reset.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("El enlace de recuperación no es válido", str(bad_reset.json()))

    @override_settings(
        FEATURE_EMAIL_VERIFICATION=False,
        VIP_EMAILS_WHITELIST={"vip_socio@example.com"},
        COLLABORATOR_WHITELIST=set(),
        PAID_WHITELIST=set(),
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    )
    def test_vip_whitelist_user_gets_three_access_slots_after_verification_and_login(self):
        from apps.payments.models import UserRouteAccess

        mail.outbox.clear()
        reg_res = self.client.post(
            reverse("api_v1:auth-register"),
            {
                "email": "VIP_Socio@example.com",
                "first_name": "Socio",
                "last_name": "VIP",
                "password": "StrongPassword123!",
                "consents": ["tos:v1"],
            },
            format="json",
        )
        self.assertEqual(reg_res.status_code, status.HTTP_201_CREATED)
        self.assertFalse(reg_res.json()["auto_login"])
        self.assertEqual(len(mail.outbox), 1)

        vip_user = User.objects.get(email="vip_socio@example.com")
        # Unverified VIP user must NOT receive passes yet
        self.assertEqual(UserRouteAccess.objects.filter(user=vip_user).count(), 0)

        verif = EmailVerification.objects.get(user=vip_user)
        confirm_res = self.client.post(
            reverse("api_v1:auth-confirm-email"),
            {"uid": str(vip_user.id), "token": verif.token},
            format="json",
        )
        self.assertEqual(confirm_res.status_code, status.HTTP_200_OK)
        self.assertEqual(UserRouteAccess.objects.filter(user=vip_user).count(), 3)

        login_res = self.client.post(
            reverse("api_v1:auth-login"),
            {"email": "vip_socio@example.com", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)

        me_res = self.client.get(reverse("api_v1:auth-me"))
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)
        me_data = me_res.json()
        self.assertTrue(me_data["is_professor"])
        self.assertTrue(me_data["is_paid"])
        self.assertTrue(me_data["has_full_catalog_access"])
        self.assertEqual(len(me_data["pending_route_slots"]), 3)
        self.assertEqual(UserRouteAccess.objects.filter(user=vip_user).count(), 3)

        # Assigning 1 slot keeps total = 3 (1 assigned + 2 pending, never creates a 4th)
        assign_res = self.client.post(
            reverse("payments:payments-route-assign"),
            {"university_id": "unam", "area_id": "area-1"},
            format="json",
        )
        self.assertEqual(assign_res.status_code, status.HTTP_200_OK)
        me_after = self.client.get(reverse("api_v1:auth-me")).json()
        self.assertEqual(len(me_after["unlocked_routes"]), 1)
        self.assertEqual(len(me_after["pending_route_slots"]), 2)
        self.assertEqual(UserRouteAccess.objects.filter(user=vip_user).count(), 3)

    @override_settings(
        GOOGLE_OAUTH_CLIENT_ID="test-google-client-id",
        FEATURE_GOOGLE_ONLY_AUTH=True,
        VIP_EMAILS_WHITELIST={"vip_google@gmail.com"},
    )
    @patch("apps.accounts.views_google.id_token.verify_oauth2_token")
    def test_google_only_auth_creates_vip_user_with_three_passes_and_blocks_password_auth(self, mock_verify):
        from apps.consents.models import ConsentRecord
        from apps.payments.models import UserRouteAccess

        # 1. Classic email/password register & login are blocked when Google-only is active
        reg_blocked = self.client.post(reverse("api_v1:auth-register"), {"email": "x@gmail.com"}, format="json")
        self.assertEqual(reg_blocked.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(reg_blocked.json()["code"], "google_only_auth")

        login_blocked = self.client.post(
            reverse("api_v1:auth-login"),
            {"email": "x@gmail.com", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(login_blocked.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(login_blocked.json()["code"], "google_only_auth")

        mock_verify.return_value = {
            "email": "VIP_Google@gmail.com",
            "email_verified": True,
            "given_name": "Socio",
            "family_name": "Gmail",
        }

        # 2. First Google sign-in without terms asks cleanly for terms_required
        google_url = reverse("api_v1:auth-google-login")
        no_terms = self.client.post(google_url, {"credential": "fake-google-jwt"}, format="json")
        self.assertEqual(no_terms.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(no_terms.json()["code"], "terms_required")

        # 3. Accepting terms creates verified user with unusable password, consent & 3 VIP route passes
        ok_res = self.client.post(
            google_url,
            {"credential": "fake-google-jwt", "accept_terms": True},
            format="json",
        )
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        payload = ok_res.json()
        self.assertTrue(payload["is_new_user"])
        self.assertTrue(payload["user"]["is_professor"])
        self.assertTrue(payload["user"]["is_paid"])
        self.assertTrue(payload["user"]["has_full_catalog_access"])
        self.assertFalse(payload["user"]["has_usable_password"])
        self.assertEqual(len(payload["user"]["pending_route_slots"]), 3)

        created_user = User.objects.get(email="vip_google@gmail.com")
        self.assertFalse(created_user.has_usable_password())
        self.assertTrue(created_user.is_verified)
        self.assertEqual(UserRouteAccess.objects.filter(user=created_user).count(), 3)
        self.assertTrue(ConsentRecord.objects.filter(user=created_user).exists())

        # 4. Subsequent Google sign-in works in 1 click without resending accept_terms
        re_login = self.client.post(google_url, {"credential": "fake-google-jwt"}, format="json")
        self.assertEqual(re_login.status_code, status.HTTP_200_OK)
        self.assertFalse(re_login.json()["is_new_user"])
        self.assertEqual(UserRouteAccess.objects.filter(user=created_user).count(), 3)



