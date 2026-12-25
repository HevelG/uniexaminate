import uuid
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("exams", "0004_examquestion_explanation_image_and_more"),
    ]

    operations = [
        migrations.CreateModel(
            name="ExamQuestionAsset",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                (
                    "slot",
                    models.CharField(
                        choices=[
                            ("stem", "Enunciado"),
                            ("explanation", "Explicación"),
                            ("option-0", "Opción A"),
                            ("option-1", "Opción B"),
                            ("option-2", "Opción C"),
                            ("option-3", "Opción D"),
                        ],
                        max_length=16,
                    ),
                ),
                ("content_type", models.CharField(default="image/png", max_length=64)),
                ("original_filename", models.CharField(blank=True, default="", max_length=255)),
                ("data", models.BinaryField()),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "question",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="assets",
                        to="exams.examquestion",
                    ),
                ),
            ],
            options={
                "verbose_name": "Exam Question Asset",
                "verbose_name_plural": "Exam Question Assets",
                "constraints": [
                    models.UniqueConstraint(fields=("question", "slot"), name="unique_asset_per_question_slot"),
                ],
            },
        ),
    ]
