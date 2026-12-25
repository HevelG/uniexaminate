from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.exams.models import ExamQuestion, ExamQuestionAsset, normalize_private_asset_path

CONTENT_TYPE_BY_EXT = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
}


class Command(BaseCommand):
    help = "Carga las imágenes privadas de los reactivos a la tabla ExamQuestionAsset dentro de la base de datos."

    def add_arguments(self, parser):
        parser.add_argument(
            "--assets-dir",
            type=str,
            default=str(settings.PRIVATE_REACTIVOS_ROOT),
            help="Directorio local raíz de private_reactivos (por defecto settings.PRIVATE_REACTIVOS_ROOT).",
        )
        parser.add_argument(
            "--university",
            type=str,
            default="",
            help="Filtrar opcionalmente por universidad (ej. unam).",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Verifica rutas y tamaños sin escribir en la base de datos.",
        )

    def handle(self, *args, **options):
        assets_root = Path(options["assets_dir"]).resolve()
        if not assets_root.is_dir():
            raise CommandError(f"No existe el directorio de imágenes: {assets_root}")

        qs = ExamQuestion.objects.all()
        uni = (options.get("university") or "").strip().lower()
        if uni:
            qs = qs.filter(university_id=uni)

        dry_run = bool(options.get("dry_run"))
        stored = 0
        missing = 0
        total_bytes = 0

        pending_pairs = []
        for question in qs.iterator(chunk_size=250):
            slots = []
            if question.stem_image:
                slots.append(("stem", question.stem_image))
            if question.explanation_image:
                slots.append(("explanation", question.explanation_image))
            if isinstance(question.option_images, list):
                for idx, rel in enumerate(question.option_images[:4]):
                    if rel:
                        slots.append((f"option-{idx}", rel))

            for slot, raw_rel in slots:
                try:
                    rel_clean = normalize_private_asset_path(raw_rel)
                except ValidationError:
                    missing += 1
                    continue
                target = (assets_root / rel_clean).resolve()
                try:
                    target.relative_to(assets_root)
                except ValueError:
                    missing += 1
                    continue
                if not target.is_file():
                    missing += 1
                    continue
                ext = target.suffix.lower()
                ctype = CONTENT_TYPE_BY_EXT.get(ext)
                if not ctype:
                    missing += 1
                    continue
                pending_pairs.append((question.id, slot, target, ctype))

        if dry_run:
            total_bytes = sum(p[2].stat().st_size for p in pending_pairs)
            self.stdout.write(
                self.style.SUCCESS(
                    f"[DRY-RUN] Listas para DB: {len(pending_pairs)} imágenes ({total_bytes / (1024*1024):.2f} MB). Faltantes: {missing}."
                )
            )
            return

        with transaction.atomic():
            for q_id, slot, target, ctype in pending_pairs:
                payload = target.read_bytes()
                total_bytes += len(payload)
                ExamQuestionAsset.objects.update_or_create(
                    question_id=q_id,
                    slot=slot,
                    defaults={
                        "content_type": ctype,
                        "original_filename": target.name[:255],
                        "data": payload,
                    },
                )
                stored += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Sincronizadas {stored} imágenes en ExamQuestionAsset ({total_bytes / (1024*1024):.2f} MB). Faltantes: {missing}."
            )
        )
