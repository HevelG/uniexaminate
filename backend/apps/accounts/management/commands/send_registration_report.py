import logging
from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from django.core.mail import send_mail
from django.conf import settings
from apps.accounts.models import RegistrationAttempt

logger = logging.getLogger(__name__)

class Command(BaseCommand):
    help = 'Envía un reporte semanal de los intentos de registro a los administradores.'

    def handle(self, *args, **options):
        # Calcular el rango de tiempo: los últimos 7 días
        one_week_ago = timezone.now() - timedelta(days=7)
        attempts = RegistrationAttempt.objects.filter(created_at__gte=one_week_ago).order_by('-created_at')

        count = attempts.count()
        if count == 0:
            self.stdout.write(self.style.SUCCESS('No hubo intentos de registro en los últimos 7 días. No se enviará correo.'))
            return

        # Formatear el contenido del correo
        subject = f'Reporte Semanal: {count} Intentos de Registro en UniEXAMínate'
        
        message_body = f"Resumen de intentos de registro desde el {one_week_ago.strftime('%Y-%m-%d')}:\n\n"
        message_body += f"{'Fecha':<20} | {'Email':<35} | {'Éxito':<8} | {'Razón/Error'}\n"
        message_body += "-" * 90 + "\n"

        for attempt in attempts:
            status = "SÍ" if attempt.was_successful else "NO"
            reason = attempt.failure_reason if attempt.failure_reason else "N/A"
            date_str = attempt.created_at.strftime('%Y-%m-%d %H:%M')
            message_body += f"{date_str:<20} | {attempt.email:<35} | {status:<8} | {reason}\n"

        backend_url = getattr(settings, "BACKEND_URL", "http://localhost:8000").rstrip("/")
        message_body += f"\n\nPuedes ver más detalles en el panel de administración: {backend_url}/admin/accounts/registrationattempt/"

        recipient = getattr(settings, 'REPORT_RECIPIENT_EMAIL', settings.DEFAULT_FROM_EMAIL)

        try:
            send_mail(
                subject=subject,
                message=message_body,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[recipient],
                fail_silently=False,
            )
            self.stdout.write(self.style.SUCCESS(f'Reporte enviado exitosamente a {recipient}'))
        except Exception as e:
            logger.exception("Error al enviar el reporte semanal de registros.")
            self.stderr.write(self.style.ERROR(f'Error al enviar el reporte: {str(e)}'))
