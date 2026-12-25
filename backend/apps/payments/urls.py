from django.urls import path

from apps.payments.views import (
    AssignRouteSlotView,
    PaymentsHistoryView,
    ProtectedGuidePdfView,
    SandboxCheckoutView,
    SwitchRouteAreaView,
    SwitchRouteUniversityView,
)

urlpatterns = [
    path("history/", PaymentsHistoryView.as_view(), name="payments-history"),
    path("checkout/", SandboxCheckoutView.as_view(), name="payments-sandbox-checkout"),
    path("routes/assign/", AssignRouteSlotView.as_view(), name="payments-route-assign"),
    path("routes/<uuid:route_id>/switch-area/", SwitchRouteAreaView.as_view(), name="payments-route-switch-area"),
    path(
        "routes/<uuid:route_id>/switch-university/",
        SwitchRouteUniversityView.as_view(),
        name="payments-route-switch-university",
    ),
    path("guides/<path:guide_path>", ProtectedGuidePdfView.as_view(), name="payments-guide-stream"),
]
