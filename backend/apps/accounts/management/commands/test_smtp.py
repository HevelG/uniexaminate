from django.conf import settings
from django.core.mail import send_mail
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Send a test email using the configured email backend."

    def add_arguments(self, parser):
        parser.add_argument("--to", required=True, help="Destination email address.")
        parser.add_argument(
            "--subject",
            default="SMTP connectivity test",
            help="Email subject (optional).",
        )
        parser.add_argument(
            "--message",
            default="SMTP test email from UniEXAMínate.",
            help="Plain text message body (optional).",
        )

    def handle(self, *args, **options):
        recipient = options["to"]
        subject = options["subject"]
        message = options["message"]

        if not settings.DEBUG and (
            not settings.EMAIL_HOST or not settings.EMAIL_HOST_USER or not settings.EMAIL_HOST_PASSWORD
        ):
            raise CommandError(
                "EMAIL_HOST, EMAIL_HOST_USER, and EMAIL_HOST_PASSWORD must be set when DEBUG=False to send email."
            )

        self.stdout.write(
            f"EMAIL_BACKEND={settings.EMAIL_BACKEND} "
            f"EMAIL_HOST={settings.EMAIL_HOST or '(empty)'} "
            f"EMAIL_PORT={settings.EMAIL_PORT} "
            f"TLS={settings.EMAIL_USE_TLS} "
            f"SSL={settings.EMAIL_USE_SSL} "
            f"FROM={settings.DEFAULT_FROM_EMAIL}"
        )

        try:
            send_mail(
                subject,
                message,
                settings.DEFAULT_FROM_EMAIL,
                [recipient],
                fail_silently=False,
            )
        except Exception as exc:
            raise CommandError(f"Failed to send test email: {exc}") from exc

        self.stdout.write(self.style.SUCCESS("Test email dispatched. Check delivery/backend output."))
