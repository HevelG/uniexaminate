from django.contrib import admin

from apps.payments.models import PaymentTransaction, UserRouteAccess


@admin.register(PaymentTransaction)
class PaymentTransactionAdmin(admin.ModelAdmin):
    list_display = ("folio", "user", "transaction_kind", "plan_name", "payment_method", "total_mxn", "status", "expires_at")
    search_fields = ("folio", "user__email", "plan_code")
    list_filter = ("transaction_kind", "plan_code", "payment_method", "status", "is_sandbox")
    readonly_fields = (
        "id",
        "folio",
        "user",
        "transaction_kind",
        "plan_code",
        "plan_name",
        "routes_summary",
        "payment_method",
        "payment_details",
        "currency",
        "subtotal_mxn",
        "tax_mxn",
        "total_mxn",
        "duration_days",
        "is_sandbox",
        "starts_at",
        "expires_at",
        "created_at",
    )


@admin.register(UserRouteAccess)
class UserRouteAccessAdmin(admin.ModelAdmin):
    list_display = ("user", "university_id", "area_id", "plan_code", "is_primary", "expires_at", "last_area_switch_at")
    search_fields = ("user__email", "university_id", "area_id")
    list_filter = ("university_id", "is_primary", "plan_code")
    readonly_fields = ("id", "source_transaction", "created_at", "updated_at")
