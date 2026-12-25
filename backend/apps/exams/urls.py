from django.urls import path

from apps.exams.views import (
    ExamAttemptListCreateView,
    ExamQuestionAssetView,
    GenerateExamSessionView,
    InstructorAssignStudentGroupView,
    InstructorStudentDetailView,
    InstructorStudentGroupView,
    InstructorStudentProgressView,
    StudentDashboardView,
    StudentStudyGoalView,
    StudyActivityCreateView,
)

urlpatterns = [
    path("student-dashboard/", StudentDashboardView.as_view(), name="exams-student-dashboard"),
    path("student-goal/", StudentStudyGoalView.as_view(), name="exams-student-goal"),
    path("generate-session/", GenerateExamSessionView.as_view(), name="exams-generate-session"),
    path(
        "assets/<uuid:question_id>/<str:slot>/",
        ExamQuestionAssetView.as_view(),
        name="exams-question-asset",
    ),
    path("attempts/", ExamAttemptListCreateView.as_view(), name="exams-attempts"),
    path("study-activity/", StudyActivityCreateView.as_view(), name="exams-study-activity"),
    path("instructor/students-progress/", InstructorStudentProgressView.as_view(), name="exams-instructor-progress"),
    path(
        "instructor/students-progress/<str:group_id>/",
        InstructorStudentProgressView.as_view(),
        name="exams-instructor-progress-group",
    ),
    path(
        "instructor/students/<uuid:student_id>/",
        InstructorStudentDetailView.as_view(),
        name="exams-instructor-student-detail",
    ),
    path("instructor/groups/", InstructorStudentGroupView.as_view(), name="exams-instructor-groups"),
    path(
        "instructor/groups/<uuid:group_id>/",
        InstructorStudentGroupView.as_view(),
        name="exams-instructor-group-detail",
    ),
    path("instructor/assign-group/", InstructorAssignStudentGroupView.as_view(), name="exams-instructor-assign-group"),
]
