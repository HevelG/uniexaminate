from django.contrib import admin
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone

from apps.consents.admin import ConsentRecordAdmin, ConsentTemplateAdmin
from apps.consents.models import ConsentRecord, ConsentTemplate

User = get_user_model()


class ConsentAdminAndModelsTests(TestCase):
    def test_models_registered_in_admin_with_readonly_fields(self):
        self.assertIn(ConsentTemplate, admin.site._registry)
        self.assertIn(ConsentRecord, admin.site._registry)
        self.assertIsInstance(admin.site._registry[ConsentTemplate], ConsentTemplateAdmin)
        self.assertIsInstance(admin.site._registry[ConsentRecord], ConsentRecordAdmin)

        record_admin = admin.site._registry[ConsentRecord]
        for field in ("id", "user", "template", "accepted_at", "ip_address", "user_agent"):
            self.assertIn(field, record_admin.readonly_fields)

    def test_consent_record_accepts_long_user_agent(self):
        user = User.objects.create_user(
            email="consent_test@example.com",
            password="StrongPass123",
            first_name="Consent",
            last_name="Tester",
        )
        template = ConsentTemplate.objects.create(
            code="privacy_test",
            version=1,
            title_es="Aviso de Privacidad",
            title_en="Privacy Notice",
            body_es="Texto de privacidad.",
            body_en="Privacy text.",
            published_at=timezone.now(),
            is_active=True,
        )
        long_ua = "Mozilla/5.0 " + ("A" * 400)
        record = ConsentRecord.objects.create(
            user=user,
            template=template,
            ip_address="127.0.0.1",
            user_agent=long_ua,
        )
        self.assertEqual(record.user_agent, long_ua)
        self.assertEqual(str(template), "privacy_test-v1")
