from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Utility placeholder (no demo records are seeded by default). Pass --create-sample to populate local dev QA data."

    def add_arguments(self, parser):
        parser.add_argument("--create-sample", action="store_true", help="Create sample instructor/student records for local UI QA.")

    def handle(self, *args, **options):
        if not options.get("create_sample"):
            self.stdout.write(self.style.WARNING("No se insertaron datos. Usa --create-sample únicamente en un entorno local de pruebas."))
            return

        from datetime import timedelta
        from django.contrib.auth import get_user_model
        from django.utils import timezone
        from apps.accounts.models import Role, StudentGroup
        from apps.exams.models import ExamAttempt, StudentStudyGoal, StudyActivityEvent

        User = get_user_model()
        mentor_role, _ = Role.objects.get_or_create(
            code="mentor",
            defaults={"name_es": "Mentor", "name_en": "Mentor"},
        )
        instructor, _ = User.objects.get_or_create(
            email="mentor.demo@examinateuni.mx",
            defaults={
                "first_name": "Docente",
                "last_name": "Demo",
                "username": "mentor_demo",
                "role": mentor_role,
                "is_verified": True,
            },
        )
        group, _ = StudentGroup.objects.get_or_create(name="Generación UNAM 2027 - Matutino", defaults={"created_by": instructor})
        student, created = User.objects.get_or_create(
            email="aspirante.demo@examinateuni.mx",
            defaults={
                "first_name": "Sofía",
                "last_name": "Hernández",
                "username": "sofia_unam",
                "student_group": group,
                "is_verified": True,
            },
        )
        if created:
            student.set_password("UniExamDemo123!")
            student.save()

        StudentStudyGoal.objects.update_or_create(
            user=student,
            target_university="unam",
            target_area_id="area-1",
            defaults={
                "target_career": "Ingeniería en Computación",
                "exam_date": timezone.localdate() + timedelta(days=95),
                "target_score_pct": 85,
                "daily_study_minutes": 90,
            },
        )

        if not ExamAttempt.objects.filter(user=student).exists():
            now = timezone.now()
            ExamAttempt.objects.create(
                user=student,
                exam_mode="diagnostico_completo",
                university_id="unam",
                area_id="area-1",
                title="Diagnóstico Completo Área I",
                total_questions=120,
                correct_answers=76,
                duration_seconds=5400,
                timed_mode=False,
                created_at=now - timedelta(days=12),
                weak_topics=["Cálculo diferencial e integral", "Ondas y óptica"],
                subject_breakdown=[
                    {"id": "matematicas", "name": "Matemáticas", "correct": 16, "total": 26},
                    {"id": "espanol", "name": "Español", "correct": 14, "total": 18},
                    {"id": "fisica", "name": "Física", "correct": 8, "total": 16},
                    {"id": "quimica", "name": "Química", "correct": 7, "total": 10},
                    {"id": "biologia", "name": "Biología", "correct": 7, "total": 10},
                    {"id": "historia-universal", "name": "Historia Universal", "correct": 6, "total": 10},
                    {"id": "historia-mexico", "name": "Historia de México", "correct": 6, "total": 10},
                    {"id": "literatura", "name": "Literatura", "correct": 6, "total": 10},
                    {"id": "geografia", "name": "Geografía", "correct": 6, "total": 10},
                ],
            )
            ExamAttempt.objects.create(
                user=student,
                exam_mode="simulador_120",
                university_id="unam",
                area_id="area-1",
                title="Simulador UNAM 120 · Área I",
                total_questions=120,
                correct_answers=94,
                duration_seconds=9300,
                timed_mode=True,
                created_at=now - timedelta(days=3),
                weak_topics=["Termodinámica", "Geometría analítica"],
                subject_breakdown=[
                    {"id": "matematicas", "name": "Matemáticas", "correct": 21, "total": 26},
                    {"id": "espanol", "name": "Español", "correct": 15, "total": 18},
                    {"id": "fisica", "name": "Física", "correct": 11, "total": 16},
                    {"id": "quimica", "name": "Química", "correct": 8, "total": 10},
                    {"id": "biologia", "name": "Biología", "correct": 8, "total": 10},
                    {"id": "historia-universal", "name": "Historia Universal", "correct": 8, "total": 10},
                    {"id": "historia-mexico", "name": "Historia de México", "correct": 8, "total": 10},
                    {"id": "literatura", "name": "Literatura", "correct": 8, "total": 10},
                    {"id": "geografia", "name": "Geografía", "correct": 7, "total": 10},
                ],
            )
            StudyActivityEvent.objects.create(
                user=student,
                activity_type="guide_pdf",
                university_id="unam",
                area_id="area-1",
                subject_id="fisica",
                resource_title="Guía Área I - Física",
                duration_seconds=1800,
                created_at=now - timedelta(days=5),
            )

        self.stdout.write(self.style.SUCCESS(f"Datos QA listos para {student.email} y {instructor.email}."))
