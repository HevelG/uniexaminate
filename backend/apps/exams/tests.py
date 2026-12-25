from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import EducationalRecordAccessLog, LoginLog, Profile, Role, StudentGroup
from apps.exams.models import ExamAttempt, ExamQuestion, StudentStudyGoal, StudyActivityEvent
from apps.payments.models import UserRouteAccess

User = get_user_model()


class ExamsDashboardApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.mentor_role = Role.objects.create(code="mentor", name_es="Mentor", name_en="Mentor")

        self.student = User.objects.create_user(
            email="student@examinateuni.mx",
            password="Password123!",
            first_name="Ana",
            last_name="López",
            is_verified=True,
        )
        self.other_student = User.objects.create_user(
            email="peer@examinateuni.mx",
            password="Password123!",
            first_name="Carlos",
            last_name="Ruiz",
            is_verified=True,
        )
        self.instructor = User.objects.create_user(
            email="mentor@examinateuni.mx",
            password="Password123!",
            first_name="Docente",
            last_name="Titular",
            role=self.mentor_role,
            is_verified=True,
        )

    def test_student_dashboard_initial_empty_state_has_no_fabricated_data(self):
        self.client.force_authenticate(user=self.student)
        url = reverse("exams:exams-student-dashboard")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()

        self.assertEqual(data["summary"]["total_attempts"], 0)
        self.assertEqual(data["summary"]["average_score_pct"], 0.0)
        self.assertEqual(data["suggested_action"]["kind"], "diagnostico")
        self.assertEqual(len(data["radar"]["axes"]), 5)
        self.assertEqual(data["engagement_history"]["days"], 126)
        self.assertTrue(all(cell["level"] == 0 for cell in data["engagement_history"]["history"]))

    def test_student_goal_and_exam_attempt_flow(self):
        self.client.force_authenticate(user=self.student)
        exam_date = (timezone.localdate() + timedelta(days=30)).isoformat()

        goal_res = self.client.patch(
            reverse("exams:exams-student-goal"),
            {
                "target_university": "ipn",
                "target_area_id": "ipn-iycfm",
                "target_career": "Ingeniería en Sistemas Computacionales",
                "exam_date": exam_date,
                "target_score_pct": 85,
                "daily_study_minutes": 90,
            },
            format="json",
        )
        self.assertEqual(goal_res.status_code, status.HTTP_200_OK)
        self.assertEqual(goal_res.json()["days_remaining"], 30)

        UserRouteAccess.objects.create(
            user=self.student,
            university_id="ipn",
            area_id="ipn-iycfm",
            plan_code="semestral-249",
            is_primary=True,
            expires_at=timezone.now() + timedelta(days=30),
        )

        attempt_res = self.client.post(
            reverse("exams:exams-attempts"),
            {
                "exam_mode": "simulador_120",
                "university_id": "ipn",
                "area_id": "ipn-iycfm",
                "title": "Simulador IPN IyCFM #1",
                "total_questions": 120,
                "correct_answers": 96,
                "duration_seconds": 7200,
                "timed_mode": True,
                "weak_topics": ["Límites trigonométricos", "Estequiometría"],
                "subject_breakdown": [
                    {"id": "matematicas", "name": "Matemáticas", "correct": 32, "total": 40},
                    {"id": "fisica", "name": "Física", "correct": 20, "total": 30},
                    {"id": "competencia-lectora", "name": "Competencia Lectora", "correct": 24, "total": 25},
                    {"id": "ingles", "name": "Inglés", "correct": 12, "total": 15},
                    {"id": "historia", "name": "Historia", "correct": 8, "total": 10},
                ],
            },
            format="json",
        )
        self.assertEqual(attempt_res.status_code, status.HTTP_201_CREATED)
        dashboard = attempt_res.json()["dashboard"]
        self.assertEqual(dashboard["summary"]["completed_simulators_120"], 1)
        self.assertEqual(dashboard["summary"]["average_score_pct"], 80.0)
        self.assertEqual(dashboard["summary"]["equivalent_120"], 96)

        axes = {axis["id"]: axis["score_pct"] for axis in dashboard["radar"]["axes"]}
        self.assertEqual(axes["matematicas"], 80.0)
        self.assertEqual(axes["comunicacion"], 96.0)
        self.assertEqual(axes["ciencias_exp"], 66.7)
        self.assertEqual(axes["sociales"], 80.0)
        self.assertEqual(axes["humanidades"], 80.0)

        achievements = {item["id"]: item["is_unlocked"] for item in dashboard["achievements"]}
        self.assertTrue(achievements["simulator_120"])
        self.assertTrue(achievements["target_80"])

    def test_activity_logging_and_real_heatmap(self):
        LoginLog.objects.create(user=self.student)
        self.client.force_authenticate(user=self.student)

        act_res = self.client.post(
            reverse("exams:exams-study-activity"),
            {
                "activity_type": "guide_pdf",
                "university_id": "unam",
                "area_id": "area-1",
                "subject_id": "matematicas",
                "resource_title": "Guía UNAM Área I - Matemáticas",
                "duration_seconds": 1200,
            },
            format="json",
        )
        self.assertEqual(act_res.status_code, status.HTTP_201_CREATED)

        dash_res = self.client.get(reverse("exams:exams-student-dashboard"))
        today_cell = dash_res.json()["engagement_history"]["history"][-1]
        self.assertEqual(today_cell["study_events_count"], 1)
        self.assertEqual(today_cell["logins_count"], 1)
        self.assertGreaterEqual(today_cell["level"], 2)

    def test_instructor_rbac_and_ferpa_logging_and_group_ops(self):
        # Regular student must be denied access to instructor endpoints
        self.client.force_authenticate(user=self.student)
        forbidden = self.client.get(reverse("exams:exams-instructor-progress"))
        self.assertEqual(forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Create attempt for student so metrics exist
        ExamAttempt.objects.create(
            user=self.student,
            exam_mode="diagnostico_simple",
            university_id="unam",
            area_id="area-2",
            title="Diagnóstico Simple Área II",
            total_questions=40,
            correct_answers=20,
            duration_seconds=1500,
            timed_mode=False,
        )

        # Instructor accesses group creation, assignment, and cohort analytics
        self.client.force_authenticate(user=self.instructor)
        group_res = self.client.post(
            reverse("exams:exams-instructor-groups"),
            {"name": "Grupo Piloto Área II"},
            format="json",
        )
        self.assertEqual(group_res.status_code, status.HTTP_201_CREATED)
        group_id = group_res.json()["id"]

        # Case-insensitive duplicate blocked
        dup_res = self.client.post(
            reverse("exams:exams-instructor-groups"),
            {"name": "grupo piloto área ii"},
            format="json",
        )
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Bulk assign both students
        assign_res = self.client.post(
            reverse("exams:exams-instructor-assign-group"),
            {"student_ids": [str(self.student.id), str(self.other_student.id)], "group_id": group_id},
            format="json",
        )
        self.assertEqual(assign_res.status_code, status.HTTP_200_OK)
        self.assertEqual(assign_res.json()["updated_count"], 2)

        # Fetch instructor cohort progress filtered by group (summary only, no bulk FERPA log)
        progress_res = self.client.get(
            reverse("exams:exams-instructor-progress-group", kwargs={"group_id": group_id})
        )
        self.assertEqual(progress_res.status_code, status.HTTP_200_OK)
        payload = progress_res.json()
        self.assertEqual(payload["cohort_kpis"]["total_students"], 2)
        self.assertEqual(payload["cohort_kpis"]["at_risk_count"], 1)  # student scored 50% (<60%)
        self.assertEqual(payload["pagination"]["total_count"], 2)
        self.assertEqual(payload["pending_whitelist_emails"], [])
        first_row = payload["students"][0]
        self.assertNotIn("radar", first_row)
        self.assertNotIn("score_progression", first_row)
        self.assertNotIn("attempts_history", first_row)
        self.assertNotIn("engagement_history", first_row)
        self.assertEqual(
            EducationalRecordAccessLog.objects.filter(accessor=self.instructor).count(),
            0,
        )

        # Inspecting individual student calls InstructorStudentDetailView and records FERPA log on demand
        detail_res = self.client.get(
            reverse("exams:exams-instructor-student-detail", kwargs={"student_id": self.student.id})
        )
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        detail = detail_res.json()
        self.assertIn("radar", detail)
        self.assertIn("score_progression", detail)
        self.assertIn("attempts_history", detail)
        self.assertIn("engagement_history", detail)
        self.assertEqual(len(detail["attempts_history"]), 1)

        # Verify FERPA audit log was recorded strictly for the inspected student
        self.assertEqual(
            EducationalRecordAccessLog.objects.filter(accessor=self.instructor, student=self.student).count(),
            1,
        )
        self.assertEqual(
            EducationalRecordAccessLog.objects.filter(accessor=self.instructor, student=self.other_student).count(),
            0,
        )

    def test_arco_data_export_includes_real_exam_attempts(self):
        ExamAttempt.objects.create(
            user=self.student,
            exam_mode="simulador_120",
            university_id="unam",
            area_id="area-1",
            title="Simulador UNAM Export",
            total_questions=120,
            correct_answers=102,
            duration_seconds=8400,
            timed_mode=True,
        )
        self.client.force_authenticate(user=self.student)
        res = self.client.get(reverse("api_v1:auth-export-data"))
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        exported = res.json()["exam_attempts"]
        self.assertEqual(len(exported), 1)
        self.assertEqual(exported[0]["title"], "Simulador UNAM Export")
        self.assertEqual(exported[0]["correct_answers"], 102)

    def test_exam_attempt_requires_active_matching_route(self):
        url = reverse("exams:exams-attempts")
        base_payload = {
            "exam_mode": "diagnostico_simple",
            "university_id": "unam",
            "area_id": "area-1",
            "title": "Diagnóstico UNAM Área I",
            "total_questions": 12,
            "correct_answers": 9,
            "duration_seconds": 300,
            "timed_mode": False,
        }

        # Sin sesión debe fallar
        anon_res = self.client.post(url, base_payload, format="json")
        self.assertEqual(anon_res.status_code, status.HTTP_401_UNAUTHORIZED)

        # Con sesión pero sin Ruta pagada debe bloquear incluso diagnóstico
        self.client.force_authenticate(user=self.student)
        no_route_res = self.client.post(url, base_payload, format="json")
        self.assertEqual(no_route_res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(no_route_res.json().get("code"), "route_locked")

        # Al activar UNAM Área I, esa Ruta sí permite guardar pero otras siguen bloqueadas
        UserRouteAccess.objects.create(
            user=self.student,
            university_id="unam",
            area_id="area-1",
            plan_code="semestral-249",
            is_primary=True,
            expires_at=timezone.now() + timedelta(days=30),
        )
        ok_res = self.client.post(url, base_payload, format="json")
        self.assertEqual(ok_res.status_code, status.HTTP_201_CREATED)

        other_area_res = self.client.post(
            url,
            {**base_payload, "exam_mode": "simulador_120", "area_id": "area-2", "title": "Simulador Área II"},
            format="json",
        )
        self.assertEqual(other_area_res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(other_area_res.json().get("code"), "route_locked")

        other_uni_res = self.client.post(
            url,
            {**base_payload, "university_id": "ipn", "area_id": "ipn-iycfm", "title": "Simulador IPN"},
            format="json",
        )
        self.assertEqual(other_uni_res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(other_uni_res.json().get("code"), "route_locked")

    @override_settings(PAID_WHITELIST={"pending.vip@examinateuni.mx", "student@examinateuni.mx"})
    def test_instructor_ferpa_directory_opt_out_and_whitelist_privacy(self):
        Profile.objects.create(user=self.student, is_directory_hidden=True)
        superuser = User.objects.create_superuser(
            email="admin@examinateuni.mx",
            password="Password123!",
            first_name="Admin",
            last_name="Root",
        )

        # Mentor cannot see opted-out student or pending_whitelist_emails
        self.client.force_authenticate(user=self.instructor)
        mentor_res = self.client.get(reverse("exams:exams-instructor-progress"))
        self.assertEqual(mentor_res.status_code, status.HTTP_200_OK)
        mentor_data = mentor_res.json()
        visible_ids = {s["id"] for s in mentor_data["students"]}
        self.assertNotIn(str(self.student.id), visible_ids)
        self.assertIn(str(self.other_student.id), visible_ids)
        self.assertEqual(mentor_data["pending_whitelist_emails"], [])

        # Mentor detail access on opted-out student is blocked
        detail_blocked = self.client.get(
            reverse("exams:exams-instructor-student-detail", kwargs={"student_id": self.student.id})
        )
        self.assertEqual(detail_blocked.status_code, status.HTTP_403_FORBIDDEN)

        # Superuser can see both and receives pending_whitelist_emails
        self.client.force_authenticate(user=superuser)
        admin_res = self.client.get(reverse("exams:exams-instructor-progress"))
        self.assertEqual(admin_res.status_code, status.HTTP_200_OK)
        admin_data = admin_res.json()
        admin_visible_ids = {s["id"] for s in admin_data["students"]}
        self.assertIn(str(self.student.id), admin_visible_ids)
        self.assertEqual(admin_data["pending_whitelist_emails"], ["pending.vip@examinateuni.mx"])

    def test_instructor_invalid_uuids_and_staff_exclusion(self):
        staff_user = User.objects.create_user(
            email="staff@examinateuni.mx",
            password="Password123!",
            first_name="Staff",
            last_name="User",
            is_staff=True,
        )
        group = StudentGroup.objects.create(name="Grupo Validación")
        self.client.force_authenticate(user=self.instructor)

        bad_progress = self.client.get(
            reverse("exams:exams-instructor-progress-group", kwargs={"group_id": "not-a-uuid"})
        )
        self.assertEqual(bad_progress.status_code, status.HTTP_400_BAD_REQUEST)

        bad_student_uuid = self.client.post(
            reverse("exams:exams-instructor-assign-group"),
            {"student_ids": ["not-a-uuid"], "group_id": str(group.id)},
            format="json",
        )
        self.assertEqual(bad_student_uuid.status_code, status.HTTP_400_BAD_REQUEST)

        bad_group_uuid = self.client.post(
            reverse("exams:exams-instructor-assign-group"),
            {"student_ids": [str(self.student.id)], "group_id": "invalid-group"},
            format="json",
        )
        self.assertEqual(bad_group_uuid.status_code, status.HTTP_400_BAD_REQUEST)

        assign_staff = self.client.post(
            reverse("exams:exams-instructor-assign-group"),
            {"student_ids": [str(staff_user.id)], "group_id": str(group.id)},
            format="json",
        )
        self.assertEqual(assign_staff.status_code, status.HTTP_200_OK)
        self.assertEqual(assign_staff.json()["updated_count"], 0)
        staff_user.refresh_from_db()
        self.assertIsNone(staff_user.student_group)

    def test_radar_aliases_normalization_and_no_area_fallback(self):
        ExamAttempt.objects.create(
            user=self.student,
            exam_mode="examen_personalizado",
            university_id="exani2",
            area_id="exani2-salud",
            title="Simulador EXANI-II",
            total_questions=120,
            correct_answers=90,
            subject_breakdown=[
                {"id": "premedicina", "name": "Premedicina", "correct": 30, "total": 40},
                {"id": "ciencias-experimentales", "name": "Ciencias Experimentales", "correct": 8, "total": 10},
                {"id": "aritmetica", "name": "Aritmética", "correct": 9, "total": 10},
                {"id": "matematicas-financieras", "name": "Mat. Fin.", "correct": 6, "total": 10},
                {"id": "ciencias-sociales", "name": "Ciencias Sociales", "correct": 8, "total": 10},
                {"id": "psicologia", "name": "Psicología", "correct": 7, "total": 10},
                {"id": "ingles-diagnostico", "name": "Inglés Diagnóstico", "correct": 12, "total": 15},
                {"id": "comprension-lectora", "name": "Comprensión Lectora", "correct": 5, "total": 8},
                {"id": "redaccion-indirecta", "name": "Redacción Indirecta", "correct": 5, "total": 7},
            ],
        )
        ExamAttempt.objects.create(
            user=self.student,
            exam_mode="simulador_120",
            university_id="ipn",
            area_id="ipn-cmb",
            title="Simulador IPN",
            total_questions=120,
            correct_answers=96,
            subject_breakdown=[
                {"id": "competencia-lectora", "name": "Competencia Lectora", "correct": 10, "total": 12},
                {"id": "competencia-escrita", "name": "Competencia Escrita", "correct": 10, "total": 13},
            ],
        )
        # Attempt without subject_breakdown and without subject_id must NOT pollute humanidades
        ExamAttempt.objects.create(
            user=self.student,
            exam_mode="diagnostico_simple",
            university_id="unam",
            area_id="area-2",
            title="Diagnóstico sin desglose",
            total_questions=40,
            correct_answers=10,
        )

        self.client.force_authenticate(user=self.student)
        res = self.client.get(reverse("exams:exams-student-dashboard"))
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        radar = res.json()["radar"]
        axes = {a["id"]: a for a in radar["axes"]}
        subjects = {s["id"]: s for s in radar["subjects"]}

        self.assertEqual(axes["ciencias_exp"]["answered_questions"], 50)
        self.assertEqual(axes["ciencias_exp"]["score_pct"], 76.0)
        self.assertEqual(axes["matematicas"]["answered_questions"], 20)
        self.assertEqual(axes["matematicas"]["score_pct"], 75.0)
        self.assertEqual(axes["sociales"]["answered_questions"], 20)
        self.assertEqual(axes["sociales"]["score_pct"], 75.0)
        self.assertEqual(axes["humanidades"]["answered_questions"], 15)
        self.assertEqual(axes["humanidades"]["score_pct"], 80.0)
        self.assertEqual(axes["comunicacion"]["answered_questions"], 40)

        # Transversal subjects merged without duplicates
        self.assertIn("comprension-lectora", subjects)
        self.assertNotIn("competencia-lectora", subjects)
        self.assertEqual(subjects["comprension-lectora"]["answered"], 20)
        self.assertIn("redaccion-indirecta", subjects)
        self.assertNotIn("competencia-escrita", subjects)
        self.assertEqual(subjects["redaccion-indirecta"]["answered"], 20)

    def test_instructor_exam_filter_isolates_attempts_and_excludes_default_unam(self):
        # Student has NO goal and only IPN attempts -> should NOT appear when filtering exam_id=unam
        ExamAttempt.objects.create(
            user=self.student,
            exam_mode="simulador_120",
            university_id="ipn",
            area_id="ipn-iycfm",
            title="IPN 50%",
            total_questions=120,
            correct_answers=60,
        )
        # other_student has UNAM 100% and IPN 50%
        ExamAttempt.objects.create(
            user=self.other_student,
            exam_mode="simulador_120",
            university_id="unam",
            area_id="area-1",
            title="UNAM 100%",
            total_questions=120,
            correct_answers=120,
        )
        ExamAttempt.objects.create(
            user=self.other_student,
            exam_mode="simulador_120",
            university_id="ipn",
            area_id="ipn-iycfm",
            title="IPN 50%",
            total_questions=120,
            correct_answers=60,
        )

        self.client.force_authenticate(user=self.instructor)
        unam_res = self.client.get(reverse("exams:exams-instructor-progress"), {"exam_id": "unam"})
        self.assertEqual(unam_res.status_code, status.HTTP_200_OK)
        unam_students = {s["id"]: s for s in unam_res.json()["students"]}
        self.assertNotIn(str(self.student.id), unam_students)
        self.assertIn(str(self.other_student.id), unam_students)
        self.assertEqual(unam_students[str(self.other_student.id)]["summary"]["average_score_pct"], 100.0)

        ipn_res = self.client.get(reverse("exams:exams-instructor-progress"), {"exam_id": "ipn"})
        self.assertEqual(ipn_res.status_code, status.HTTP_200_OK)
        ipn_students = {s["id"]: s for s in ipn_res.json()["students"]}
        self.assertEqual(ipn_students[str(self.student.id)]["summary"]["average_score_pct"], 50.0)
        self.assertEqual(ipn_students[str(self.other_student.id)]["summary"]["average_score_pct"], 50.0)

    def test_goal_coherence_weighted_metrics_and_heatmap_no_120_cap(self):
        self.client.force_authenticate(user=self.student)

        # Mismatched university & area rejected with 400
        bad_goal = self.client.patch(
            reverse("exams:exams-student-goal"),
            {"target_university": "ipn", "target_area_id": "area-1"},
            format="json",
        )
        self.assertEqual(bad_goal.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid IPN goal produces readable suggested_action label (not raw slug)
        ok_goal = self.client.patch(
            reverse("exams:exams-student-goal"),
            {"target_university": "ipn", "target_area_id": "ipn-iycfm"},
            format="json",
        )
        self.assertEqual(ok_goal.status_code, status.HTTP_200_OK)

        empty_dash = self.client.get(reverse("exams:exams-student-dashboard")).json()
        self.assertNotIn("(ipn-iycfm)", empty_dash["suggested_action"]["description"])
        self.assertIn("IyCFM", empty_dash["suggested_action"]["description"])

        # Create 125 StudyActivityEvents within 126 days -> all 125 counted (not truncated at 120)
        events = [
            StudyActivityEvent(
                user=self.student,
                activity_type="guide_pdf",
                university_id="ipn",
                area_id="ipn-iycfm",
                resource_title=f"Guía {i}",
                duration_seconds=60,
            )
            for i in range(125)
        ]
        StudyActivityEvent.objects.bulk_create(events)

        # Pilot simulator with 24 questions does NOT count as simulators_120; average is weighted by questions
        ExamAttempt.objects.create(
            user=self.student,
            exam_mode="simulador_120",
            university_id="ipn",
            area_id="ipn-iycfm",
            title="Piloto 24",
            total_questions=24,
            correct_answers=24,
        )
        ExamAttempt.objects.create(
            user=self.student,
            exam_mode="practica_asignatura",
            university_id="ipn",
            area_id="ipn-iycfm",
            subject_id="matematicas",
            title="Práctica 16",
            total_questions=16,
            correct_answers=16,
        )
        ExamAttempt.objects.create(
            user=self.student,
            exam_mode="diagnostico_completo",
            university_id="ipn",
            area_id="ipn-iycfm",
            title="Diagnóstico 120",
            total_questions=120,
            correct_answers=60,
        )

        dash = self.client.get(reverse("exams:exams-student-dashboard")).json()
        self.assertEqual(dash["summary"]["guide_views_count"], 125)
        self.assertEqual(dash["summary"]["completed_simulators_120"], 0)
        # (24 + 16 + 60) / (24 + 16 + 120) = 100 / 160 = 62.5%
        self.assertEqual(dash["summary"]["average_score_pct"], 62.5)
        target_80 = next(a for a in dash["achievements"] if a["id"] == "target_80")
        self.assertIn("112/140", target_80["description"])

    def test_instructor_group_rename_and_delete_preserves_students(self):
        group = StudentGroup.objects.create(name="Grupo Original", created_by=self.instructor)
        other_group = StudentGroup.objects.create(name="Grupo Existente", created_by=self.instructor)
        self.student.student_group = group
        self.student.save(update_fields=["student_group"])

        detail_url = reverse("exams:exams-instructor-group-detail", kwargs={"group_id": group.id})

        # Student cannot rename or delete groups
        self.client.force_authenticate(user=self.student)
        self.assertEqual(
            self.client.patch(detail_url, {"name": "Intento Alumno"}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(detail_url).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Instructor renames group cleanly; duplicate name rejected; keeping same name allowed
        self.client.force_authenticate(user=self.instructor)
        dup_rename = self.client.patch(detail_url, {"name": "grupo existente"}, format="json")
        self.assertEqual(dup_rename.status_code, status.HTTP_400_BAD_REQUEST)

        same_rename = self.client.patch(detail_url, {"name": "Grupo Original"}, format="json")
        self.assertEqual(same_rename.status_code, status.HTTP_200_OK)

        ok_rename = self.client.patch(detail_url, {"name": "Grupo Renombrado"}, format="json")
        self.assertEqual(ok_rename.status_code, status.HTTP_200_OK)
        self.assertEqual(ok_rename.json()["name"], "Grupo Renombrado")
        self.assertEqual(ok_rename.json()["student_count"], 1)

        # Delete group detaches students without deleting student accounts
        del_res = self.client.delete(detail_url)
        self.assertEqual(del_res.status_code, status.HTTP_200_OK)
        self.assertTrue(del_res.json()["deleted"])
        self.assertEqual(del_res.json()["unassigned_count"], 1)
        self.assertFalse(StudentGroup.objects.filter(pk=group.id).exists())
        self.student.refresh_from_db()
        self.assertIsNone(self.student.student_group)

        # Missing group returns 404 on patch/delete/assign
        self.assertEqual(
            self.client.patch(detail_url, {"name": "Fantasma"}, format="json").status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(self.client.delete(detail_url).status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(
            self.client.post(
                reverse("exams:exams-instructor-assign-group"),
                {"student_ids": [str(self.student.id)], "group_id": str(group.id)},
                format="json",
            ).status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertTrue(StudentGroup.objects.filter(pk=other_group.id).exists())

    def test_per_route_study_goals_and_filtered_dashboard(self):
        self.client.force_authenticate(user=self.student)
        UserRouteAccess.objects.create(
            user=self.student,
            university_id="unam",
            area_id="area-2",
            plan_code="semestral-249",
            is_primary=True,
            expires_at=timezone.now() + timedelta(days=60),
        )
        UserRouteAccess.objects.create(
            user=self.student,
            university_id="exani2",
            area_id="exani2-salud",
            plan_code="semestral-249",
            is_primary=False,
            expires_at=timezone.now() + timedelta(days=60),
        )

        # Save independent goals for Route 1 (UNAM Área II) and Route 2 (EXANI-II Salud)
        unam_date = (timezone.localdate() + timedelta(days=45)).isoformat()
        exani_date = (timezone.localdate() + timedelta(days=75)).isoformat()
        r1 = self.client.patch(
            reverse("exams:exams-student-goal"),
            {
                "target_university": "unam",
                "target_area_id": "area-2",
                "target_career": "Médico Cirujano",
                "exam_date": unam_date,
                "target_score_pct": 92,
                "daily_study_minutes": 120,
            },
            format="json",
        )
        self.assertEqual(r1.status_code, status.HTTP_200_OK)

        r2 = self.client.patch(
            reverse("exams:exams-student-goal"),
            {
                "target_university": "exani2",
                "target_area_id": "exani2-salud",
                "target_career": "Cirujano Dentista",
                "exam_date": exani_date,
                "target_score_pct": 85,
                "daily_study_minutes": 60,
            },
            format="json",
        )
        self.assertEqual(r2.status_code, status.HTTP_200_OK)
        self.assertEqual(StudentStudyGoal.objects.filter(user=self.student).count(), 2)

        # Verify GET goal scoped per route preserves both goals independently
        get_unam = self.client.get(reverse("exams:exams-student-goal"), {"university_id": "unam", "area_id": "area-2"})
        self.assertEqual(get_unam.status_code, status.HTTP_200_OK)
        self.assertEqual(get_unam.json()["target_career"], "Médico Cirujano")
        self.assertEqual(get_unam.json()["target_score_pct"], 92)

        get_exani = self.client.get(
            reverse("exams:exams-student-goal"),
            {"university_id": "exani2", "area_id": "exani2-salud"},
        )
        self.assertEqual(get_exani.status_code, status.HTTP_200_OK)
        self.assertEqual(get_exani.json()["target_career"], "Cirujano Dentista")
        self.assertEqual(get_exani.json()["target_score_pct"], 85)

        # Record separate attempts & study events per route
        ExamAttempt.objects.create(
            user=self.student,
            exam_mode="simulador_120",
            university_id="unam",
            area_id="area-2",
            title="Simulador UNAM II",
            total_questions=120,
            correct_answers=108,
            weak_topics=["Genética mendeliana"],
        )
        ExamAttempt.objects.create(
            user=self.student,
            exam_mode="diagnostico_completo",
            university_id="exani2",
            area_id="exani2-salud",
            title="Diagnóstico EXANI Salud",
            total_questions=40,
            correct_answers=20,
            weak_topics=["Anatomía cardíaca"],
        )
        StudyActivityEvent.objects.create(
            user=self.student,
            activity_type="guide_pdf",
            university_id="unam",
            area_id="area-2",
            resource_title="Guía Biología UNAM II",
            duration_seconds=300,
        )

        # Filtered dashboard UNAM Área II only returns UNAM attempts, guides & Médico Cirujano goal
        dash_unam = self.client.get(
            reverse("exams:exams-student-dashboard"),
            {"university_id": "unam", "area_id": "area-2"},
        ).json()
        self.assertEqual(dash_unam["goal"]["target_career"], "Médico Cirujano")
        self.assertEqual(dash_unam["summary"]["total_attempts"], 1)
        self.assertEqual(dash_unam["summary"]["average_score_pct"], 90.0)
        self.assertEqual(dash_unam["summary"]["guide_views_count"], 1)
        self.assertEqual(dash_unam["attempts_history"][0]["title"], "Simulador UNAM II")

        # Filtered dashboard EXANI-II Salud only returns EXANI-II attempts & Cirujano Dentista goal
        dash_exani = self.client.get(
            reverse("exams:exams-student-dashboard"),
            {"university_id": "exani2", "area_id": "exani2-salud"},
        ).json()
        self.assertEqual(dash_exani["goal"]["target_career"], "Cirujano Dentista")
        self.assertEqual(dash_exani["summary"]["total_attempts"], 1)
        self.assertEqual(dash_exani["summary"]["average_score_pct"], 50.0)
        self.assertEqual(dash_exani["summary"]["guide_views_count"], 0)
        self.assertEqual(dash_exani["attempts_history"][0]["title"], "Diagnóstico EXANI Salud")
        self.assertEqual(dash_exani["weak_topics"][0]["topic"], "Anatomía cardíaca")

        # Instructor endpoints still resolve prefetch study_goals without error
        self.client.force_authenticate(user=self.instructor)
        cohort_res = self.client.get(reverse("exams:exams-instructor-progress"))
        self.assertEqual(cohort_res.status_code, status.HTTP_200_OK)
        detail_res = self.client.get(
            reverse("exams:exams-instructor-student-detail", kwargs={"student_id": self.student.id})
        )
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)

    def test_generate_secure_exam_session_and_import_command(self):
        import json
        import tempfile
        from io import StringIO
        from django.core.management import call_command

        # Prepare synthetic curated JSONL matching cubeta_a_texto.jsonl structure (enough questions for 120 simulator)
        sample_subjects = [
            ("matematicas", "Matemáticas", 30, "16.1.0.0.- Derivadas"),
            ("espanol", "Español", 20, "1.1.0.0.- Referencial"),
            ("fisica", "Física", 18, "1.1.0.0.- Mecánica"),
            ("quimica", "Química", 15, "1.1.0.0.- Enlaces"),
            ("biologia", "Biología", 15, "1.1.0.0.- Célula"),
            ("historia-universal", "Historia Universal", 15, "1.1.0.0.- Revoluciones"),
            ("historia-mexico", "Historia de México", 15, "1.1.0.0.- Independencia"),
            ("literatura", "Literatura", 12, "1.1.0.0.- Géneros"),
            ("geografia", "Geografía", 12, "1.1.0.0.- Relieve"),
            ("filosofia", "Filosofía", 12, "1.1.0.0.- Lógica"),
        ]

        with tempfile.NamedTemporaryFile(mode="w", suffix=".jsonl", delete=False, encoding="utf-8") as tmp:
            tmp_path = tmp.name
            for sid, label, qty, tema in sample_subjects:
                areas = ["area-4"] if sid == "filosofia" else ["area-1", "area-2", "area-3", "area-4"]
                for i in range(qty):
                    rec = {
                        "source_key": f"9{i:05d}",
                        "subject_id": sid,
                        "subject_label": label,
                        "areas": areas,
                        "source_modes": ["formativo"],
                        "tema": tema,
                        "learning_outcome": f"Resultado de aprendizaje {i}",
                        "stem": f"Pregunta segura {sid} #{i}",
                        "options": ["Opción A", "Opción B", "Opción C", "Opción D"],
                        "correct_index": i % 4,
                        "explanation": f"Explicación real {sid} #{i}",
                        "option_feedbacks": ["F1", "F2", "F3", "F4"],
                        "sub_bucket": "A1_pure_text",
                        "paraphrase_status": "raw_demo",
                    }
                    tmp.write(json.dumps(rec, ensure_ascii=False) + "\n")

        try:
            stale_q = ExamQuestion.objects.create(
                university_id="unam",
                source_key="999999",
                subject_id="matematicas",
                subject_name="Matemáticas",
                areas=["area-1"],
                stem="Reactivo obsoleto movido a Cubeta B",
                options=["A", "B", "C", "D"],
                correct_index=0,
            )
            out = StringIO()
            call_command("import_questions_bank", file=tmp_path, sync_missing_inactive=True, stdout=out)
            self.assertIn("164 creadas", out.getvalue())
            self.assertIn("1 desactivadas", out.getvalue())
            stale_q.refresh_from_db()
            self.assertFalse(stale_q.is_active)
            self.assertEqual(ExamQuestion.objects.filter(is_active=True).count(), 164)
        finally:
            import os
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)

        url = reverse("exams:exams-generate-session")
        # Unauthenticated rejected
        anon_res = self.client.post(url, {"examMode": "simulador_120", "universityId": "unam", "areaId": "area-1"}, format="json")
        self.assertEqual(anon_res.status_code, status.HTTP_401_UNAUTHORIZED)

        # Authenticated WITHOUT route access rejected 403
        self.client.force_authenticate(user=self.student)
        locked_res = self.client.post(
            url,
            {"examMode": "simulador_120", "universityId": "unam", "areaId": "area-1"},
            format="json",
        )
        self.assertEqual(locked_res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(locked_res.json()["code"], "route_locked")

        # Unlock UNAM area-1 for student
        UserRouteAccess.objects.create(
            user=self.student,
            university_id="unam",
            area_id="area-1",
            plan_code="semestral-249",
            is_primary=True,
            expires_at=timezone.now() + timedelta(days=30),
        )

        # 120 simulator returns 120 unique real questions and zero missingAllocations
        sim_res = self.client.post(
            url,
            {"examMode": "simulador_120", "universityId": "unam", "areaId": "area-1", "timedMode": True},
            format="json",
        )
        self.assertEqual(sim_res.status_code, status.HTTP_200_OK)
        sim_data = sim_res.json()
        self.assertEqual(len(sim_data["questions"]), 120)
        self.assertEqual(sim_data["missingAllocations"], [])
        self.assertEqual(sim_data["bankOrigin"], "database")
        self.assertEqual(len({q["id"] for q in sim_data["questions"]}), 120)
        self.assertEqual(sim_data["durationLimitSeconds"], 120 * 90)

        # 40 diagnostic returns 40 proportional unique questions
        diag_res = self.client.post(
            url,
            {"examMode": "diagnostico_completo", "universityId": "unam", "areaId": "area-1"},
            format="json",
        )
        self.assertEqual(diag_res.status_code, status.HTTP_200_OK)
        diag_data = diag_res.json()
        self.assertEqual(len(diag_data["questions"]), 40)
        self.assertEqual(len({q["id"] for q in diag_data["questions"]}), 40)

        # Subject drill returns 12 questions of selected subject
        drill_res = self.client.post(
            url,
            {"examMode": "practica_asignatura", "universityId": "unam", "areaId": "area-1", "subjectId": "matematicas"},
            format="json",
        )
        self.assertEqual(drill_res.status_code, status.HTTP_200_OK)
        drill_data = drill_res.json()
        self.assertEqual(len(drill_data["questions"]), 12)
        self.assertTrue(drill_data["instantFeedbackAllowed"])
        self.assertTrue(all(q["subjectId"] == "matematicas" for q in drill_data["questions"]))
        self.assertTrue(all(q["topic"] == "Derivadas" for q in drill_data["questions"]))

        # Locked EXANI-II route still denied even though UNAM is unlocked, until EXANI route granted
        denied_exani = self.client.post(
            url,
            {"examMode": "examen_personalizado", "universityId": "exani2", "areaId": "exani2-ing"},
            format="json",
        )
        self.assertEqual(denied_exani.status_code, status.HTTP_403_FORBIDDEN)

        UserRouteAccess.objects.create(
            user=self.student,
            university_id="exani2",
            area_id="exani2-ing",
            plan_code="semestral-249",
            is_primary=False,
            expires_at=timezone.now() + timedelta(days=30),
        )
        # Hybrid EXANI-II session fulfills calculo (16.*) + fisica from DB, and flags transversal missing modules cleanly
        exani_res = self.client.post(
            url,
            {"examMode": "examen_personalizado", "universityId": "exani2", "areaId": "exani2-ing"},
            format="json",
        )
        self.assertEqual(exani_res.status_code, status.HTTP_200_OK)
        exani_data = exani_res.json()
        self.assertEqual(exani_data["bankOrigin"], "hybrid")
        missing_ids = {m["id"] for m in exani_data["missingAllocations"]}
        self.assertIn("comprension-lectora", missing_ids)
        calc_questions = [q for q in exani_data["questions"] if q["assignedSubjectId"] == "calculo"]
        self.assertEqual(len(calc_questions), 24)
        self.assertNotIn("calculo", missing_ids)
        self.assertGreater(len([q for q in exani_data["questions"] if q["assignedSubjectId"] == "fisica"]), 0)

        # Verify all missed topics (> 12) are preserved without truncation in dashboard weak_topics
        many_weak_topics = [f"Matemáticas · Tema de repaso {i}" for i in range(16)]
        ExamAttempt.objects.create(
            user=self.student,
            exam_mode="simulador_120",
            university_id="unam",
            area_id="area-1",
            title="Simulador Completo Weak Topics",
            total_questions=120,
            correct_answers=90,
            weak_topics=many_weak_topics,
        )
        dash_res = self.client.get(
            reverse("exams:exams-student-dashboard"),
            {"university_id": "unam", "area_id": "area-1"},
        )
        self.assertEqual(dash_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(dash_res.json()["weak_topics"]), 16)

    def test_reading_and_private_media_delivery(self):
        import json
        import tempfile
        from io import StringIO
        from pathlib import Path
        from django.core.exceptions import ValidationError
        from django.core.management import call_command

        tiny_png = (
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
            b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\rIDATx\x9cc`\x00\x00\x00"
            b"\x02\x00\x01\xe2!\xbc3\x00\x00\x00\x00IEND\xaeB`\x82"
        )

        with tempfile.TemporaryDirectory() as tmp_media_root:
            rel_stem = Path("unam/fisica/990101_stem.png")
            rel_opt = Path("unam/fisica/990101_opt_a.png")
            rel_exp = Path("unam/fisica/990101_exp.png")
            for rel in (rel_stem, rel_opt, rel_exp):
                full_path = Path(tmp_media_root) / rel
                full_path.parent.mkdir(parents=True, exist_ok=True)
                full_path.write_bytes(tiny_png)

            with tempfile.NamedTemporaryFile(mode="w", suffix=".jsonl", delete=False, encoding="utf-8") as tmp_jsonl:
                jsonl_path = tmp_jsonl.name
                tmp_jsonl.write(
                    json.dumps(
                        {
                            "source_key": "990101",
                            "subject_id": "fisica",
                            "subject_label": "Física",
                            "areas": ["area-1"],
                            "tema": "Lectura y Gráfica",
                            "reading_title": "Lectura base de cinemática",
                            "reading_text": "Un móvil describe trayectoria rectilínea con $v(t) = 3t^2$.",
                            "stem": "Analiza la gráfica $x(t)$ y determina la aceleración en $t = 2$.",
                            "stem_image": "unam/fisica/990101_stem.png",
                            "options": ["", "b", "c", "d"],
                            "option_images": [
                                "unam/fisica/990101_opt_a.png",
                                "unam/fisica/990101_opt_a.png",
                                "unam/fisica/990101_opt_a.png",
                                "unam/fisica/990101_opt_a.png",
                            ],
                            "correct_index": 0,
                            "explanation": "La derivada segunda arroja $a(t) = 6t$.",
                            "explanation_image": "unam/fisica/990101_exp.png",
                            "sub_bucket": "B1_formula_render",
                        },
                        ensure_ascii=False,
                    )
                    + "\n"
                )
                # Row with invalid traversal image path must be skipped cleanly without aborting valid rows
                tmp_jsonl.write(
                    json.dumps(
                        {
                            "source_key": "990102",
                            "subject_id": "fisica",
                            "subject_label": "Física",
                            "areas": ["area-1"],
                            "stem": "Intento de traversal",
                            "stem_image": "../../etc/passwd.png",
                            "options": ["A", "B", "C", "D"],
                            "correct_index": 0,
                        },
                        ensure_ascii=False,
                    )
                    + "\n"
                )

            try:
                out = StringIO()
                err = StringIO()
                call_command("import_questions_bank", file=jsonl_path, stdout=out, stderr=err)
                self.assertIn("1 creadas", out.getvalue())
                self.assertIn("1 omitidas", out.getvalue())
            finally:
                import os

                if os.path.exists(jsonl_path):
                    os.unlink(jsonl_path)

            q = ExamQuestion.objects.get(university_id="unam", subject_id="fisica", source_key="990101")
            self.assertEqual(q.reading_title, "Lectura base de cinemática")
            self.assertEqual(q.stem_image, "unam/fisica/990101_stem.png")

            # Validation rejects path traversal on direct model clean()
            q_bad = ExamQuestion(
                university_id="unam",
                subject_id="fisica",
                source_key="990199",
                subject_name="Física",
                stem="Test",
                stem_image="../outside.png",
                options=["A", "B", "C", "D"],
                correct_index=0,
            )
            with self.assertRaises(ValidationError):
                q_bad.clean()

            with override_settings(PRIVATE_REACTIVOS_ROOT=Path(tmp_media_root)):
                UserRouteAccess.objects.create(
                    user=self.student,
                    university_id="unam",
                    area_id="area-1",
                    plan_code="semestral-249",
                    is_primary=True,
                    expires_at=timezone.now() + timedelta(days=30),
                )

                # Session builder serializes reading fields and authenticated API URLs (never OS paths)
                self.client.force_authenticate(user=self.student)
                sess_res = self.client.post(
                    reverse("exams:exams-generate-session"),
                    {
                        "examMode": "practica_asignatura",
                        "universityId": "unam",
                        "areaId": "area-1",
                        "subjectId": "fisica",
                    },
                    format="json",
                )
                self.assertEqual(sess_res.status_code, status.HTTP_200_OK)
                q_payload = sess_res.json()["questions"][0]
                self.assertEqual(q_payload["readingTitle"], "Lectura base de cinemática")
                self.assertIn("$v(t) = 3t^2$", q_payload["readingText"])
                self.assertTrue(q_payload["stemImageUrl"].startswith(f"/exams/assets/{q.id}/stem/"))
                self.assertEqual(len(q_payload["optionImageUrls"]), 4)
                self.assertTrue(q_payload["explanationImageUrl"].startswith(f"/exams/assets/{q.id}/explanation/"))
                self.assertNotIn(str(tmp_media_root), json.dumps(q_payload))

                stem_url = f"/api/v1{q_payload['stemImageUrl']}"
                opt0_url = f"/api/v1{q_payload['optionImageUrls'][0]}"
                exp_url = f"/api/v1{q_payload['explanationImageUrl']}"

                # Valid unlocked route retrieves PNG with strict cache & nosniff headers
                img_res = self.client.get(stem_url)
                self.assertEqual(img_res.status_code, status.HTTP_200_OK)
                self.assertEqual(img_res["Content-Type"], "image/png")
                self.assertEqual(img_res["X-Content-Type-Options"], "nosniff")
                self.assertIn("no-store", img_res["Cache-Control"])
                self.assertEqual(b"".join(img_res.streaming_content), tiny_png)
                img_res.close()

                opt_res = self.client.get(opt0_url)
                self.assertEqual(opt_res.status_code, status.HTTP_200_OK)
                opt_res.close()

                exp_res = self.client.get(exp_url)
                self.assertEqual(exp_res.status_code, status.HTTP_200_OK)
                exp_res.close()

                # Sync images into DB, then verify asset still serves with empty disk directory
                sync_out = StringIO()
                call_command("sync_question_assets_to_db", assets_dir=str(tmp_media_root), stdout=sync_out)
                self.assertIn("Sincronizadas 6 imágenes", sync_out.getvalue())

                self.client.force_authenticate(user=self.student)
                with tempfile.TemporaryDirectory() as empty_dir:
                    with override_settings(PRIVATE_REACTIVOS_ROOT=Path(empty_dir)):
                        db_res = self.client.get(stem_url)
                        self.assertEqual(db_res.status_code, status.HTTP_200_OK)
                        self.assertEqual(db_res["Content-Type"], "image/png")
                        self.assertEqual(db_res["X-Content-Type-Options"], "nosniff")
                        self.assertEqual(db_res.content, tiny_png)

                # Student requesting scoped IPN route they do NOT own gets 403
                ipn_denied = self.client.get(f"/api/v1/exams/assets/{q.id}/stem/?university_id=ipn&area_id=ipn-ing")
                self.assertEqual(ipn_denied.status_code, status.HTTP_403_FORBIDDEN)

                # Invalid slot or inactive question returns 404
                bad_slot = self.client.get(f"/api/v1/exams/assets/{q.id}/hack/")
                self.assertEqual(bad_slot.status_code, status.HTTP_404_NOT_FOUND)

                # Peer user with zero routes is denied 403
                self.client.force_authenticate(user=self.other_student)
                peer_denied = self.client.get(stem_url)
                self.assertEqual(peer_denied.status_code, status.HTTP_403_FORBIDDEN)

                # Anonymous user is rejected 401
                self.client.force_authenticate(user=None)
                anon_denied = self.client.get(stem_url)
                self.assertEqual(anon_denied.status_code, status.HTTP_401_UNAUTHORIZED)

                # Deactivated question returns 404 even for owner
                q.is_active = False
                q.save(update_fields=["is_active"])
                self.client.force_authenticate(user=self.student)
                inactive_res = self.client.get(stem_url)
                self.assertEqual(inactive_res.status_code, status.HTTP_404_NOT_FOUND)

    def test_route_exam_structure_weighted_projection_and_attempt_reports(self):
        self.client.force_authenticate(user=self.student)
        # 1. UNAM Area IV has 10 subjects (adds Filosofía), Area I has 9 subjects
        unam_a1 = self.client.get(
            reverse("exams:exams-student-dashboard"),
            {"university_id": "unam", "area_id": "area-1"},
        ).json()
        unam_a4 = self.client.get(
            reverse("exams:exams-student-dashboard"),
            {"university_id": "unam", "area_id": "area-4"},
        ).json()
        self.assertEqual(len(unam_a1["radar"]["exam_structure"]["subjects"]), 9)
        self.assertEqual(len(unam_a4["radar"]["exam_structure"]["subjects"]), 10)
        self.assertTrue(any(s["id"] == "filosofia" for s in unam_a4["radar"]["exam_structure"]["subjects"]))
        self.assertFalse(any(s["id"] == "filosofia" for s in unam_a1["radar"]["exam_structure"]["subjects"]))

        # 2. Record a UNAM Area I attempt with breakdown and weak topics -> serialized in attempts_history + grouped by subject
        ExamAttempt.objects.create(
            user=self.student,
            exam_mode="diagnostico_completo",
            university_id="unam",
            area_id="area-1",
            title="Diagnóstico · Área I",
            total_questions=40,
            correct_answers=28,
            weak_topics=[
                "Matemáticas · Derivadas sucesivas de una función",
                "Física · Ley de Ohm",
                "Estructura atómica",
            ],
            subject_breakdown=[
                {"id": "matematicas", "name": "Matemáticas", "correct": 4, "total": 10},
                {"id": "fisica", "name": "Física", "correct": 4, "total": 8},
                {"id": "espanol", "name": "Español", "correct": 6, "total": 6},
            ],
        )
        unam_after = self.client.get(
            reverse("exams:exams-student-dashboard"),
            {"university_id": "unam", "area_id": "area-1"},
        ).json()
        struct_unam = unam_after["radar"]["exam_structure"]
        self.assertEqual(struct_unam["official_scale"], 120)
        by_id = {s["id"]: s for s in struct_unam["subjects"]}
        self.assertEqual(by_id["matematicas"]["accuracy_pct"], 40.0)
        self.assertEqual(by_id["matematicas"]["official_questions"], 26)
        self.assertEqual(by_id["matematicas"]["lost_hits"], 15.6)
        self.assertEqual(by_id["matematicas"]["weak_topics"][0]["topic"], "Derivadas sucesivas de una función")
        self.assertEqual(by_id["quimica"]["weak_topics"][0]["topic"], "Estructura atómica")
        self.assertEqual(struct_unam["unmatched_weak_topics"], [])
        self.assertFalse(by_id["biologia"]["is_evaluated"])
        # Highest lost_hits subject (Matemáticas) becomes suggested_action
        self.assertEqual(unam_after["suggested_action"]["subject_id"], "matematicas")
        # Attempt report carries full subject_breakdown
        attempt_rep = unam_after["attempts_history"][0]
        self.assertEqual(len(attempt_rep["subject_breakdown"]), 3)
        self.assertEqual(attempt_rep["official_scale"], 120)

        # 3. IPN route exposes 8 IPN subjects and scale 140
        ipn_dash = self.client.get(
            reverse("exams:exams-student-dashboard"),
            {"university_id": "ipn", "area_id": "ipn-iycfm"},
        ).json()
        ipn_struct = ipn_dash["radar"]["exam_structure"]
        self.assertEqual(ipn_struct["official_scale"], 140)
        self.assertEqual(len(ipn_struct["subjects"]), 8)
        self.assertTrue(any(s["id"] == "ingles" for s in ipn_struct["subjects"]))

        # 4. EXANI-II mixes 3 transversals + evaluated custom modules + separates Inglés B1
        ExamAttempt.objects.create(
            user=self.student,
            exam_mode="examen_personalizado",
            university_id="exani2",
            area_id="exani2-salud",
            title="Simulación EXANI Salud",
            total_questions=138,
            correct_answers=100,
            subject_breakdown=[
                {"id": "comprension-lectora", "name": "Comprensión Lectora", "correct": 24, "total": 30},
                {"id": "redaccion-indirecta", "name": "Redacción Indirecta", "correct": 21, "total": 30},
                {"id": "pensamiento-matematico", "name": "Pensamiento Matemático", "correct": 18, "total": 30},
                {"id": "biologia", "name": "Biología", "correct": 18, "total": 24},
                {"id": "quimica", "name": "Química", "correct": 19, "total": 24},
                {"id": "ingles-diagnostico", "name": "Inglés B1", "correct": 20, "total": 30},
            ],
        )
        exani_dash = self.client.get(
            reverse("exams:exams-student-dashboard"),
            {"university_id": "exani2", "area_id": "exani2-salud"},
        ).json()
        ex_struct = exani_dash["radar"]["exam_structure"]
        self.assertEqual(ex_struct["official_scale"], 138)
        ex_ids = [s["id"] for s in ex_struct["subjects"]]
        self.assertEqual(
            ex_ids,
            ["comprension-lectora", "redaccion-indirecta", "pensamiento-matematico", "biologia", "quimica"],
        )
        self.assertEqual(len(ex_struct["diagnostic_subjects"]), 1)
        self.assertEqual(ex_struct["diagnostic_subjects"][0]["id"], "ingles-diagnostico")



