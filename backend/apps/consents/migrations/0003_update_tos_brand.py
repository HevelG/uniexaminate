from django.db import migrations
from django.utils import timezone


def update_tos_brand(apps, schema_editor):
    ConsentTemplate = apps.get_model("consents", "ConsentTemplate")

    ConsentTemplate.objects.update_or_create(
        code="tos",
        version=1,
        defaults={
            "title_es": "Términos y Condiciones",
            "title_en": "Terms and Conditions",
            "body_es": "Aceptas los Términos y Condiciones y el Aviso de Privacidad de UniEXAMínate.",
            "body_en": "You accept the UniEXAMínate Terms and Conditions and Privacy Policy.",
            "published_at": timezone.now(),
            "is_active": True,
        },
    )


class Migration(migrations.Migration):
    dependencies = [
        ("consents", "0002_seed_tos"),
    ]

    operations = [
        migrations.RunPython(update_tos_brand, migrations.RunPython.noop),
    ]
