from django.contrib import admin

from apps.exams.models import ExamAttempt, ExamQuestion, StudentStudyGoal, StudyActivityEvent


@admin.register(StudentStudyGoal)
class StudentStudyGoalAdmin(admin.ModelAdmin):
    list_display = ("user", "target_university", "target_area_id", "exam_date", "target_score_pct", "updated_at")
    search_fields = ("user__email", "user__first_name", "user__last_name", "target_career")
    list_filter = ("target_university", "target_area_id")


@admin.register(ExamAttempt)
class ExamAttemptAdmin(admin.ModelAdmin):
    list_display = ("user", "exam_mode", "university_id", "area_id", "title", "correct_answers", "total_questions", "score_percent", "created_at")
    search_fields = ("user__email", "title", "subject_id")
    list_filter = ("exam_mode", "university_id", "area_id", "timed_mode")
    readonly_fields = ("score_percent",)


@admin.register(StudyActivityEvent)
class StudyActivityEventAdmin(admin.ModelAdmin):
    list_display = ("user", "activity_type", "university_id", "area_id", "resource_title", "duration_seconds", "created_at")
    search_fields = ("user__email", "resource_title", "subject_id")
    list_filter = ("activity_type", "university_id")


@admin.register(ExamQuestion)
class ExamQuestionAdmin(admin.ModelAdmin):
    list_display = ("source_key", "university_id", "subject_id", "paraphrase_status", "sub_bucket", "is_active", "updated_at")
    search_fields = ("source_key", "stem", "topic", "subject_id")
    list_filter = ("university_id", "subject_id", "paraphrase_status", "sub_bucket", "is_active")
