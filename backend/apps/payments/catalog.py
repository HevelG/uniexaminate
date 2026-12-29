from datetime import timedelta
from decimal import Decimal
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.exams.permissions import is_teacher_or_vip_user

PLAN_CATALOG = {
    "mensual-49": {
        "code": "mensual-49",
        "name": "Plan de acceso Mensual",
        "total_mxn": Decimal("49.00"),
        "addon_total_mxn": Decimal("34.00"),  # 30% DTO redondeado hacia abajo ($34.30 -> $34)
        "duration_days": 30,
        "billing_label": "Pago único · 30 días de acceso",
        "is_public": True,
    },
    "semestral-249": {
        "code": "semestral-249",
        "name": "Plan de acceso Semestral",
        "total_mxn": Decimal("249.00"),
        "addon_total_mxn": Decimal("174.00"),  # 30% DTO redondeado hacia abajo ($174.30 -> $174)
        "duration_days": 180,
        "billing_label": "Pago único · 6 meses continuos",
        "is_public": True,
    },
    "anual-469": {
        "code": "anual-469",
        "name": "Plan de acceso Anual",
        "total_mxn": Decimal("469.00"),
        "addon_total_mxn": Decimal("328.00"),  # 30% DTO redondeado hacia abajo ($328.30 -> $328)
        "duration_days": 365,
        "billing_label": "Pago único · 12 meses continuos",
        "is_public": True,
    },
}

PUBLIC_PLAN_CODES = ("mensual-49", "semestral-249", "anual-469")
UNIVERSITY_SWITCH_FEE_MXN = Decimal("29.00")
AREA_SWITCH_COOLDOWN_DAYS = 30

ROUTE_CATALOG = {
    "unam": {
        "label": "UNAM",
        "areas": {
            "area-1": "Área I · Ciencias Físico-Matemáticas e Ingenierías",
            "area-2": "Área II · Ciencias Biológicas, Químicas y de la Salud",
            "area-3": "Área III · Ciencias Sociales",
            "area-4": "Área IV · Humanidades y de las Artes",
        },
    },
    "ipn": {
        "label": "IPN",
        "areas": {
            "ipn-iycfm": "Área 1 · Ingeniería y Ciencias Físico-Matemáticas (IyCFM)",
            "ipn-cmb": "Área 2 · Ciencias Médico-Biológicas (CMB)",
            "ipn-csa": "Área 3 · Ciencias Sociales y Administrativas (CSA)",
        },
    },
    "exani2": {
        "label": "EXANI-II",
        "areas": {
            "exani2-ing": "Perfil Ingenierías y Exactas",
            "exani2-salud": "Perfil Ciencias de la Salud",
            "exani2-sociales": "Perfil Económico-Administrativo",
            "exani2-humanidades": "Perfil Humanidades y Artes",
        },
    },
}

MAX_ACTIVE_ROUTES = sum(len(uni["areas"]) for uni in ROUTE_CATALOG.values())  # 4 UNAM + 3 IPN + 4 EXANI-II = 11
MAX_ADDON_ROUTES_PER_CHECKOUT = max(0, MAX_ACTIVE_ROUTES - 1)


def validate_route_pair(university_id: str, area_id: str) -> tuple[str, str]:
    uni = (university_id or "").strip().lower()
    area = (area_id or "").strip().lower()
    if uni not in ROUTE_CATALOG:
        raise ValueError(f"Universidad inválida para el plan de acceso: '{university_id}'.")
    areas = ROUTE_CATALOG[uni]["areas"]
    if area not in areas:
        raise ValueError(f"El área '{area_id}' no pertenece a {ROUTE_CATALOG[uni]['label']}.")
    return uni, area


def resolve_route_label(university_id: str, area_id: str) -> str:
    uni = ROUTE_CATALOG.get((university_id or "").lower())
    if not uni:
        return f"{university_id} · {area_id}"
    area_name = uni["areas"].get(area_id, area_id)
    return f"{uni['label']} · {area_name}"


def compute_tax_breakdown(total_mxn: Decimal):
    """Computes subtotal and 16% IVA from tax-inclusive MXN price."""
    subtotal = (total_mxn / Decimal("1.16")).quantize(Decimal("0.01"))
    tax = total_mxn - subtotal
    return subtotal, tax


def get_active_subscription_for_user(user):
    """Returns latest active non-expired completed transaction, prioritizing base plans over add-ons."""
    if not user or not getattr(user, "is_authenticated", False):
        return None
    from apps.payments.models import PaymentTransaction

    now = timezone.now()
    base_qs = (
        PaymentTransaction.objects.filter(
            user=user,
            status="completed",
            expires_at__gt=now,
        )
        .exclude(transaction_kind="university_switch")
    )
    primary_tx = (
        base_qs.filter(transaction_kind__in=("subscription_initial", "bundle"))
        .order_by("-expires_at", "-created_at")
        .first()
    )
    if primary_tx is not None:
        return primary_tx
    return base_qs.order_by("-expires_at", "-created_at").first()


def get_active_routes_for_user(user, lock: bool = False):
    """Returns assigned active non-expired UserRouteAccess rows ordered primary first."""
    if not user or not getattr(user, "is_authenticated", False):
        return []
    from apps.payments.models import UserRouteAccess

    now = timezone.now()
    qs = (
        UserRouteAccess.objects.filter(user=user, expires_at__gt=now)
        .exclude(university_id="")
        .exclude(area_id="")
    )
    if lock:
        qs = qs.select_for_update()
    return list(qs.order_by("-is_primary", "-expires_at", "university_id", "area_id"))


def get_pending_route_slots_for_user(user, lock: bool = False):
    """Returns unassigned (pending) active UserRouteAccess slots ordered primary first."""
    if not user or not getattr(user, "is_authenticated", False):
        return []
    from django.db.models import Q
    from apps.payments.models import UserRouteAccess

    now = timezone.now()
    qs = UserRouteAccess.objects.filter(user=user, expires_at__gt=now).filter(
        Q(university_id="") | Q(area_id="")
    )
    if lock:
        qs = qs.select_for_update()
    return list(qs.order_by("-is_primary", "-expires_at", "created_at"))


def get_all_active_slots_for_user(user, lock: bool = False):
    """Returns all active UserRouteAccess records (both assigned and pending slots)."""
    if not user or not getattr(user, "is_authenticated", False):
        return []
    from apps.payments.models import UserRouteAccess

    now = timezone.now()
    qs = UserRouteAccess.objects.filter(user=user, expires_at__gt=now)
    if lock:
        qs = qs.select_for_update()
    return list(qs.order_by("-is_primary", "-expires_at", "created_at"))


def get_expired_routes_for_user(user):
    """Returns expired UserRouteAccess rows not currently covered by an active route."""
    if not user or not getattr(user, "is_authenticated", False):
        return []
    from apps.payments.models import UserRouteAccess

    now = timezone.now()
    active_pairs = set(
        UserRouteAccess.objects.filter(user=user, expires_at__gt=now).values_list("university_id", "area_id")
    )
    expired_qs = UserRouteAccess.objects.filter(user=user, expires_at__lte=now).order_by(
        "-expires_at", "-is_primary", "university_id", "area_id"
    )
    seen_pairs = set(active_pairs)
    result = []
    for route in expired_qs:
        pair = (route.university_id, route.area_id)
        if pair in seen_pairs:
            continue
        seen_pairs.add(pair)
        result.append(route)
    return result


def user_has_full_vip_access(user) -> bool:
    if not user or not getattr(user, "is_authenticated", False):
        return False
    if is_teacher_or_vip_user(user):
        return True
    paid_whitelist = getattr(settings, "PAID_WHITELIST", set())
    return bool(user.email and user.email.lower() in paid_whitelist)


def resolve_guide_folder_scope(folder_name: str):
    """Maps a folder under backend/private_guias/ to (university_id, area_id_or_none)."""
    folder = (folder_name or "").strip().lower()
    if folder == "unam":
        return ("unam", None)
    if folder == "ipn":
        return ("ipn", None)
    if folder in ROUTE_CATALOG["unam"]["areas"]:
        return ("unam", folder)
    if folder in ROUTE_CATALOG["ipn"]["areas"]:
        return ("ipn", folder)
    if folder == "exani-ii":
        return ("exani2", None)
    return None


def is_route_unlocked_for_user(user, university_id: str, area_id: str | None = None) -> bool:
    """Returns True when the user has VIP access or an active matching Ruta for (university, area)."""
    if not user or not getattr(user, "is_authenticated", False):
        return False
    if user_has_full_vip_access(user):
        return True

    req_uni = (university_id or "").strip().lower()
    req_area = (area_id or "").strip().lower() or None
    if req_uni not in ROUTE_CATALOG:
        return False

    for route in get_active_routes_for_user(user):
        if route.university_id != req_uni:
            continue
        if req_area is None or route.area_id == req_area:
            return True
    return False


def is_guide_folder_unlocked_for_user(user, folder_name: str) -> tuple[bool, tuple[str, str | None] | None]:
    scope = resolve_guide_folder_scope(folder_name)
    if scope is None:
        return False, None
    req_uni, req_area = scope
    return is_route_unlocked_for_user(user, req_uni, req_area), scope


VIP_DEFAULT_ROUTE_SLOTS = 3


def ensure_vip_route_slots(user, required_slots: int = VIP_DEFAULT_ROUTE_SLOTS) -> int:
    """Grants up to `required_slots` active unassigned route slots for verified VIP_EMAILS_WHITELIST users."""
    if not user or not getattr(user, "is_authenticated", False):
        return 0
    if not getattr(user, "is_active", False) or not getattr(user, "is_verified", False):
        return 0
    if getattr(user, "account_status", "active") != "active":
        return 0

    vip_emails = getattr(settings, "VIP_EMAILS_WHITELIST", set())
    email_norm = (getattr(user, "email", "") or "").strip().lower()
    if not email_norm or email_norm not in vip_emails:
        return 0

    from apps.payments.models import UserRouteAccess

    now = timezone.now()
    # Check quickly outside a transaction if the user already has enough active slots
    active_count = UserRouteAccess.objects.filter(user=user, expires_at__gt=now).count()
    if active_count >= required_slots:
        return 0

    created = 0
    with transaction.atomic():
        active_qs = UserRouteAccess.objects.select_for_update().filter(user=user, expires_at__gt=now)
        active_slots = list(active_qs)
        missing = max(0, int(required_slots) - len(active_slots))
        if missing <= 0:
            return 0
        has_primary = any(slot.is_primary for slot in active_slots)
        expires_at = now + timedelta(days=3650)
        for idx in range(missing):
            UserRouteAccess.objects.create(
                user=user,
                university_id="",
                area_id="",
                plan_code="anual-399",
                is_primary=(not has_primary and idx == 0),
                starts_at=now,
                expires_at=expires_at,
            )
            created += 1
    return created
