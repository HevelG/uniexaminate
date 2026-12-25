"""
URL configuration for examinate_backend project.
"""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from apps.accounts.views import RecordAmendmentRequestView
from examinate_backend.views import HealthCheckView

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/v1/health/', HealthCheckView.as_view(), name='api-health'),
    path('api/v1/', include(('apps.accounts.urls', 'api_v1'), namespace='api_v1')),
    path('api/v1/exams/', include(('apps.exams.urls', 'exams'), namespace='exams')),
    path('api/v1/payments/', include(('apps.payments.urls', 'payments'), namespace='payments')),
    path('api/amendments/', RecordAmendmentRequestView.as_view(), name='record_amendments'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
elif getattr(settings, "SERVE_MEDIA", False):
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT, insecure=True)
