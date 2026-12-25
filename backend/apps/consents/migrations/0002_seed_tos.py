from django.db import migrations
from django.utils import timezone


def seed_tos(apps, schema_editor):
    ConsentTemplate = apps.get_model("consents", "ConsentTemplate")

    defaults = {
        "title_es": "Términos y Condiciones",
        "title_en": "Terms and Conditions",
        "body_es": "Aceptas los Términos y Condiciones y el Aviso de Privacidad de UniEXAMínate.",
        "body_en": "You accept the UniEXAMínate Terms and Conditions and Privacy Policy.",
        "published_at": timezone.now(),
        "is_active": True,
    }

    ConsentTemplate.objects.update_or_create(
        code="tos",
        version=1,
        defaults=defaults,
    )


class Migration(migrations.Migration):
    dependencies = [
        ("consents", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_tos, migrations.RunPython.noop),
    ]
