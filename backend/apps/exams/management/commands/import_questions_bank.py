import json
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.exams.models import ExamQuestion, normalize_option_images_list, normalize_private_asset_path


class Command(BaseCommand):
    help = "Importa o actualiza reactivos curados desde un archivo JSONL en el banco privado de ExamQuestion."

    def add_arguments(self, parser):
        default_path = Path(settings.BASE_DIR).parent / "Banco_Reactivos_Trabajo" / "extracted" / "cubeta_a_texto.jsonl"
        parser.add_argument(
            "--file",
            type=str,
            default=str(default_path),
            help="Ruta al archivo JSONL de reactivos curados (por defecto cubeta_a_texto.jsonl).",
        )
        parser.add_argument(
            "--university",
            type=str,
            default="unam",
            help="Identificador de universidad origen de los reactivos (por defecto: unam).",
        )
        parser.add_argument(
            "--paraphrase-status",
            type=str,
            default="raw_demo",
            choices=("raw_demo", "paraphrased_ready"),
            help="Estado de parafraseo para asignar al lote importado.",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Valida y cuenta registros sin escribir cambios en la base de datos.",
        )
        parser.add_argument(
            "--sync-missing-inactive",
            action="store_true",
            help="Marca is_active=False en reactivos existentes de esa universidad que no vengan en el JSONL.",
        )

    def handle(self, *args, **options):
        jsonl_path = Path(options["file"]).resolve()
        if not jsonl_path.exists():
            raise CommandError(f"No se encontró el archivo fuente: {jsonl_path}")

        university_id = (options["university"] or "unam").strip().lower()
        paraphrase_status = options["paraphrase_status"]
        dry_run = bool(options["dry_run"])
        sync_missing_inactive = bool(options["sync_missing_inactive"])

        parsed_rows = []
        skipped = 0
        with jsonl_path.open("r", encoding="utf-8") as fh:
            for line_no, raw_line in enumerate(fh, 1):
                line = raw_line.strip()
                if not line:
                    continue
                try:
                    data = json.loads(line)
                except json.JSONDecodeError as exc:
                    raise CommandError(f"JSON inválido en línea {line_no}: {exc}") from exc

                source_key = str(data.get("source_key") or "").strip()
                subject_id = str(data.get("subject_id") or "").strip().lower()
                stem = str(data.get("stem") or "").strip()
                options_list = data.get("options") or []
                correct_index = data.get("correct_index")

                try:
                    stem_image = normalize_private_asset_path(data.get("stem_image") or "")
                    explanation_image = normalize_private_asset_path(data.get("explanation_image") or "")
                    option_images = normalize_option_images_list(data.get("option_images") or [])
                except ValidationError as exc:
                    skipped += 1
                    self.stderr.write(
                        self.style.WARNING(f"Línea {line_no} ({source_key}): ruta multimedia inválida ({exc}).")
                    )
                    continue

                options_clean = (
                    [str(o or "").strip() for o in options_list] if isinstance(options_list, list) else []
                )
                has_valid_options = (
                    len(options_clean) == 4
                    and all(
                        bool(options_clean[idx]) or (len(option_images) == 4 and bool(option_images[idx]))
                        for idx in range(4)
                    )
                )

                if (
                    not source_key
                    or not subject_id
                    or (not stem and not stem_image)
                    or not has_valid_options
                    or not isinstance(correct_index, int)
                    or not 0 <= correct_index <= 3
                ):
                    skipped += 1
                    continue

                parsed_rows.append(
                    {
                        "university_id": university_id,
                        "source_key": source_key,
                        "subject_id": subject_id,
                        "subject_name": str(data.get("subject_label") or subject_id)[:120],
                        "areas": [str(a).strip().lower() for a in (data.get("areas") or []) if str(a).strip()],
                        "source_modes": [str(m).strip().lower() for m in (data.get("source_modes") or []) if str(m).strip()],
                        "topic": str(data.get("tema") or "")[:255],
                        "learning_outcome": str(data.get("learning_outcome") or ""),
                        "reading_title": str(data.get("reading_title") or "").strip()[:255],
                        "reading_text": str(data.get("reading_text") or "").strip(),
                        "stem": stem,
                        "stem_image": stem_image,
                        "options": options_clean,
                        "option_images": option_images,
                        "correct_index": correct_index,
                        "explanation": str(data.get("explanation") or "").strip(),
                        "explanation_image": explanation_image,
                        "option_feedbacks": [str(f).strip() for f in (data.get("option_feedbacks") or [])],
                        "sub_bucket": str(data.get("sub_bucket") or "A1_pure_text")[:40],
                        "paraphrase_status": str(data.get("paraphrase_status") or paraphrase_status)[:32],
                        "source_file": str(data.get("source_file") or "")[:255],
                        "is_active": bool(data.get("is_active", True)),
                    }
                )

        if dry_run:
            self.stdout.write(
                self.style.SUCCESS(
                    f"[DRY-RUN] Validadas {len(parsed_rows)} preguntas desde {jsonl_path.name} (omitidas: {skipped})."
                )
            )
            return

        existing_map = {
            (obj.university_id, obj.subject_id, obj.source_key): obj
            for obj in ExamQuestion.objects.filter(university_id=university_id)
        }

        to_create = []
        to_update = []
        incoming_keys = set()
        for row in parsed_rows:
            key = (row["university_id"], row["subject_id"], row["source_key"])
            incoming_keys.add(key)
            existing = existing_map.get(key)
            if existing is None:
                to_create.append(ExamQuestion(**row))
            else:
                for field, value in row.items():
                    setattr(existing, field, value)
                to_update.append(existing)

        to_deactivate_pks = []
        if sync_missing_inactive:
            to_deactivate_pks = [
                obj.pk
                for key, obj in existing_map.items()
                if key not in incoming_keys and obj.is_active
            ]

        with transaction.atomic():
            if to_create:
                ExamQuestion.objects.bulk_create(to_create, batch_size=500)
            if to_update:
                ExamQuestion.objects.bulk_update(
                    to_update,
                    fields=[
                        "subject_name",
                        "areas",
                        "source_modes",
                        "topic",
                        "learning_outcome",
                        "reading_title",
                        "reading_text",
                        "stem",
                        "stem_image",
                        "options",
                        "option_images",
                        "correct_index",
                        "explanation",
                        "explanation_image",
                        "option_feedbacks",
                        "sub_bucket",
                        "paraphrase_status",
                        "source_file",
                        "is_active",
                    ],
                    batch_size=500,
                )
            if to_deactivate_pks:
                ExamQuestion.objects.filter(pk__in=to_deactivate_pks).update(is_active=False)

        self.stdout.write(
            self.style.SUCCESS(
                f"Importación completada ({university_id.upper()}): {len(to_create)} creadas, "
                f"{len(to_update)} actualizadas, {len(to_deactivate_pks)} desactivadas, {skipped} omitidas."
            )
        )
