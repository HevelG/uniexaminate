from django.contrib import admin
from apps.accounts.models import (
    EducationalRecordAccessLog,
    Institution,
    Profile,
    RecordAmendmentRequest,
    RegistrationAttempt,
    Role,
    StudentGroup,
    User,
)

@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ('email', 'first_name', 'last_name', 'role', 'institution', 'date_joined')
    list_filter = ('role', 'institution', 'is_active')
    search_fields = ('email', 'first_name', 'last_name')

    def change_view(self, request, object_id, form_url='', extra_context=None):
        # FERPA Trazabilidad para Administradores
        try:
            student = self.get_object(request, object_id)
            if student:
                x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
                ip = x_forwarded_for.split(',')[0] if x_forwarded_for else request.META.get('REMOTE_ADDR')
                EducationalRecordAccessLog.objects.create(
                    accessor=request.user,
                    student=student,
                    endpoint=request.path,
                    ip_address=ip,
                    justification="Consulta de perfil desde panel de administración"
                )
        except Exception:
            pass
        return super().change_view(request, object_id, form_url, extra_context)


@admin.register(RegistrationAttempt)
class RegistrationAttemptAdmin(admin.ModelAdmin):
    list_display = ('email', 'was_successful', 'created_at', 'ip_address')
    list_filter = ('was_successful', 'created_at')
    search_fields = ('email', 'failure_reason')

@admin.register(EducationalRecordAccessLog)
class EducationalRecordAccessLogAdmin(admin.ModelAdmin):
    list_display = ('accessor', 'student', 'accessed_at', 'ip_address', 'justification')
    list_filter = ('accessed_at',)
    search_fields = ('accessor__email', 'student__email', 'endpoint')
    readonly_fields = ('accessor', 'student', 'endpoint', 'ip_address', 'accessed_at', 'justification')

@admin.register(RecordAmendmentRequest)
class RecordAmendmentRequestAdmin(admin.ModelAdmin):
    list_display = ("student", "record_type", "status", "requested_at", "resolved_at")
    list_filter = ("status", "requested_at")
    search_fields = ("student__email", "record_type", "description")
    readonly_fields = ("requested_at",)


@admin.register(StudentGroup)
class StudentGroupAdmin(admin.ModelAdmin):
    list_display = ("name", "created_by", "created_at", "updated_at")
    search_fields = ("name", "created_by__email")
    readonly_fields = ("created_at", "updated_at")


admin.site.register(Role)
admin.site.register(Institution)
admin.site.register(Profile)
