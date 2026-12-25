import os

from django.conf import settings
from rest_framework import permissions


def get_instructor_emails():
    """Returns normalized email whitelist allowed to access instructor views."""
    collaborators = {str(e).strip().lower() for e in getattr(settings, "COLLABORATOR_WHITELIST", set()) if str(e).strip()}
    vip_settings = getattr(settings, "VIP_EMAILS_WHITELIST", None)
    if vip_settings is None:
        vip_env = os.getenv("VIP_EMAILS_WHITELIST") or ""
        vip_emails = {email.strip().lower() for email in vip_env.split(",") if email.strip()}
    else:
        vip_emails = {str(email).strip().lower() for email in vip_settings if str(email).strip()}
    return collaborators.union(vip_emails)


def is_teacher_or_vip_user(user, instructor_emails=None) -> bool:
    """Single source of truth for Instructor/Mentor/VIP authorization."""
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser or user.is_staff:
        return True
    if user.role_id is not None and user.role.code.lower() in {"mentor", "dev"}:
        return True
    whitelist = instructor_emails if instructor_emails is not None else get_instructor_emails()
    if user.email and user.email.lower() in whitelist:
        return True
    return False


class IsTeacherOrVip(permissions.BasePermission):
    """Allows access only to verified instructors, mentors, devs, or VIP admins."""

    def has_permission(self, request, view):
        return is_teacher_or_vip_user(request.user)
