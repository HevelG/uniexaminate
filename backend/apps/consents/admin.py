from django.contrib import admin

from apps.consents.models import ConsentRecord, ConsentTemplate


@admin.register(ConsentTemplate)
class ConsentTemplateAdmin(admin.ModelAdmin):
    list_display = ("code", "version", "title_es", "is_active", "published_at")
    list_filter = ("code", "is_active")
    search_fields = ("code", "title_es", "title_en")
    readonly_fields = ("id", "created_at", "updated_at")
    ordering = ("code", "-version")


@admin.register(ConsentRecord)
class ConsentRecordAdmin(admin.ModelAdmin):
    list_display = ("user", "template", "accepted_at", "ip_address")
    list_filter = ("template", "accepted_at")
    list_select_related = ("user", "template")
    search_fields = ("user__email", "template__code")
    readonly_fields = ("id", "user", "template", "accepted_at", "ip_address", "user_agent")
