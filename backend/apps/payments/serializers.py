import math
import re
from datetime import timedelta
from django.utils import timezone
from rest_framework import serializers

from apps.payments.catalog import (
    AREA_SWITCH_COOLDOWN_DAYS,
    MAX_ACTIVE_ROUTES,
    MAX_ADDON_ROUTES_PER_CHECKOUT,
    PUBLIC_PLAN_CODES,
    ROUTE_CATALOG,
    resolve_route_label,
    validate_route_pair,
)
from apps.payments.models import PaymentTransaction, UserRouteAccess


class RoutePairSerializer(serializers.Serializer):
    """Validates one {university_id, area_id} pair."""

    university_id = serializers.ChoiceField(
        choices=list(ROUTE_CATALOG.keys()),
        error_messages={
            "required": "Selecciona una universidad válida para tu plan de acceso.",
            "null": "Selecciona una universidad válida para tu plan de acceso.",
            "invalid_choice": "La universidad '{input}' no es válida para tu plan de acceso.",
        },
    )
    area_id = serializers.CharField(
        max_length=48,
        error_messages={
            "required": "Selecciona un área válida para tu plan de acceso.",
            "blank": "Selecciona un área válida para tu plan de acceso.",
            "null": "Selecciona un área válida para tu plan de acceso.",
            "max_length": "El identificador del área es demasiado largo.",
        },
    )

    def validate(self, attrs):
        try:
            uni, area = validate_route_pair(attrs.get("university_id"), attrs.get("area_id"))
        except ValueError as exc:
            raise serializers.ValidationError({"area_id": str(exc)})
        attrs["university_id"] = uni
        attrs["area_id"] = area
        return attrs


class UserRouteAccessSerializer(serializers.ModelSerializer):
    """Serializes unlocked route entitlement and 30-day area switch eligibility."""

    university_label = serializers.SerializerMethodField()
    area_label = serializers.SerializerMethodField()
    route_label = serializers.SerializerMethodField()
    is_assigned = serializers.SerializerMethodField()
    days_remaining = serializers.SerializerMethodField()
    can_switch_area_free = serializers.SerializerMethodField()
    next_free_area_switch_at = serializers.SerializerMethodField()

    class Meta:
        model = UserRouteAccess
        fields = (
            "id",
            "university_id",
            "university_label",
            "area_id",
            "area_label",
            "route_label",
            "is_assigned",
            "plan_code",
            "is_primary",
            "starts_at",
            "expires_at",
            "days_remaining",
            "last_area_switch_at",
            "can_switch_area_free",
            "next_free_area_switch_at",
        )

    def get_is_assigned(self, obj):
        return bool(obj.university_id and obj.area_id)

    def get_university_label(self, obj):
        if not obj.university_id:
            return "Por asignar"
        return ROUTE_CATALOG.get(obj.university_id, {}).get("label", obj.university_id.upper())

    def get_area_label(self, obj):
        if not obj.area_id:
            return "Selecciona universidad y área en Simulador"
        return ROUTE_CATALOG.get(obj.university_id, {}).get("areas", {}).get(obj.area_id, obj.area_id)

    def get_route_label(self, obj):
        if not (obj.university_id and obj.area_id):
            return "Plan de acceso por asignar"
        return resolve_route_label(obj.university_id, obj.area_id)

    def get_days_remaining(self, obj):
        now = timezone.now()
        if obj.expires_at <= now:
            return 0
        return max(1, math.ceil((obj.expires_at - now).total_seconds() / 86400))

    def get_can_switch_area_free(self, obj):
        if not obj.last_area_switch_at:
            return True
        return timezone.now() >= obj.last_area_switch_at + timedelta(days=AREA_SWITCH_COOLDOWN_DAYS)

    def get_next_free_area_switch_at(self, obj):
        if not obj.last_area_switch_at:
            return None
        next_dt = obj.last_area_switch_at + timedelta(days=AREA_SWITCH_COOLDOWN_DAYS)
        if timezone.now() >= next_dt:
            return None
        return next_dt.isoformat()


class PaymentTransactionSerializer(serializers.ModelSerializer):
    """Read serializer for transaction ledger and receipts."""

    method_label = serializers.CharField(source="get_payment_method_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    kind_label = serializers.CharField(source="get_transaction_kind_display", read_only=True)
    is_active_now = serializers.SerializerMethodField()
    days_remaining = serializers.SerializerMethodField()

    class Meta:
        model = PaymentTransaction
        fields = (
            "id",
            "folio",
            "transaction_kind",
            "kind_label",
            "plan_code",
            "plan_name",
            "routes_summary",
            "payment_method",
            "method_label",
            "payment_details",
            "currency",
            "subtotal_mxn",
            "tax_mxn",
            "total_mxn",
            "duration_days",
            "status",
            "status_label",
            "is_sandbox",
            "is_active_now",
            "days_remaining",
            "starts_at",
            "expires_at",
            "created_at",
        )

    def get_is_active_now(self, obj):
        return obj.status == "completed" and obj.expires_at > timezone.now()

    def get_days_remaining(self, obj):
        now = timezone.now()
        if obj.status != "completed" or obj.expires_at <= now:
            return 0
        return max(1, math.ceil((obj.expires_at - now).total_seconds() / 86400))


class _PaymentMethodValidationMixin:
    def validate_payment_method_fields(self, attrs):
        method = attrs.get("payment_method")
        if method == "card":
            holder = (attrs.get("card_holder") or "").strip()
            last4 = (attrs.get("card_last4") or "").strip()
            if len(holder) < 3:
                raise serializers.ValidationError({"card_holder": "Ingresa el nombre completo del titular de la tarjeta."})
            if not re.fullmatch(r"\d{4}", last4):
                raise serializers.ValidationError({"card_last4": "Los últimos 4 dígitos de la tarjeta deben ser numéricos."})
            attrs["card_holder"] = holder
            attrs["card_last4"] = last4
        return attrs


class SandboxCheckoutSerializer(_PaymentMethodValidationMixin, serializers.Serializer):
    """Validates checkout for initial plan (1 Ruta) + up to 3 add-ons (30% off) OR posterior add-on purchase."""

    plan_code = serializers.ChoiceField(
        choices=list(PUBLIC_PLAN_CODES),
        error_messages={
            "required": "Elige un plan de acceso válido.",
            "null": "Elige un plan de acceso válido.",
            "invalid_choice": "El plan seleccionado ('{input}') no está disponible.",
        },
    )
    checkout_mode = serializers.ChoiceField(
        choices=("initial", "addon"),
        default="initial",
        error_messages={
            "invalid_choice": "La modalidad de compra seleccionada ('{input}') no es válida.",
        },
    )
    primary_route = RoutePairSerializer(required=False, allow_null=True)
    addon_routes = RoutePairSerializer(many=True, required=False)
    route_quantity = serializers.IntegerField(
        min_value=1,
        max_value=MAX_ACTIVE_ROUTES,
        required=False,
        allow_null=True,
        error_messages={
            "min_value": "Debes elegir al menos 1 plan de acceso.",
            "max_value": f"Puedes adquirir máximo {MAX_ACTIVE_ROUTES} planes de acceso simultáneamente.",
            "invalid": "Cantidad de planes de acceso inválida.",
        },
    )
    payment_method = serializers.ChoiceField(
        choices=("card", "spei", "oxxo"),
        error_messages={
            "required": "Selecciona un método de pago (Tarjeta, SPEI u OXXO).",
            "null": "Selecciona un método de pago (Tarjeta, SPEI u OXXO).",
            "invalid_choice": "El método de pago '{input}' no es válido.",
        },
    )
    card_holder = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=120,
        error_messages={"max_length": "El nombre del titular no puede exceder 120 caracteres."},
    )
    card_last4 = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=4,
        error_messages={"max_length": "Los últimos 4 dígitos de la tarjeta deben tener exactamente 4 números."},
    )
    card_brand = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=32,
        error_messages={"max_length": "La marca de tarjeta no es válida."},
    )

    def validate(self, attrs):
        self.validate_payment_method_fields(attrs)
        mode = attrs.get("checkout_mode", "initial")
        primary = attrs.get("primary_route")
        addons = attrs.get("addon_routes") or []
        route_quantity = attrs.get("route_quantity")

        if route_quantity is not None and not primary and not addons:
            if mode == "addon" and route_quantity > MAX_ADDON_ROUTES_PER_CHECKOUT:
                raise serializers.ValidationError({
                    "route_quantity": f"Puedes agregar hasta {MAX_ADDON_ROUTES_PER_CHECKOUT} planes de acceso adicionales (máximo {MAX_ACTIVE_ROUTES} en total con 30% de descuento)."
                })
            return attrs

        if len(addons) > MAX_ADDON_ROUTES_PER_CHECKOUT:
            raise serializers.ValidationError({
                "addon_routes": f"Puedes agregar hasta {MAX_ADDON_ROUTES_PER_CHECKOUT} planes de acceso adicionales (máximo {MAX_ACTIVE_ROUTES} en total con 30% de descuento)."
            })

        seen = set()
        if mode == "initial":
            if not primary:
                raise serializers.ValidationError({"primary_route": "Debes elegir la cantidad de planes o tu acceso principal."})
            seen.add((primary["university_id"], primary["area_id"]))
        else:
            if not addons:
                raise serializers.ValidationError({"addon_routes": "Selecciona la cantidad o el acceso adicional con 30% de descuento."})

        dedup_addons = []
        for item in addons:
            pair = (item["university_id"], item["area_id"])
            if pair in seen:
                raise serializers.ValidationError({"addon_routes": "No puedes seleccionar dos veces la misma Universidad y Área en el mismo pedido."})
            seen.add(pair)
            dedup_addons.append(item)
        attrs["addon_routes"] = dedup_addons
        return attrs


class AssignRouteSlotSerializer(RoutePairSerializer):
    """Validates assigning (university_id, area_id) to an unassigned purchased route slot."""

    slot_id = serializers.UUIDField(required=False, allow_null=True)


class SwitchRouteAreaSerializer(serializers.Serializer):
    """Validates switching area within the same university (1 free every 30 days)."""

    new_area_id = serializers.CharField(
        max_length=48,
        error_messages={
            "required": "Selecciona la nueva área a la que deseas cambiar.",
            "blank": "Selecciona la nueva área a la que deseas cambiar.",
            "null": "Selecciona la nueva área a la que deseas cambiar.",
            "max_length": "El identificador del área es demasiado largo.",
        },
    )


class SwitchRouteUniversitySerializer(_PaymentMethodValidationMixin, serializers.Serializer):
    """Validates paid ($29 MXN) replacement of university + area on an existing route."""

    new_university_id = serializers.ChoiceField(
        choices=list(ROUTE_CATALOG.keys()),
        error_messages={
            "required": "Selecciona la nueva universidad.",
            "null": "Selecciona la nueva universidad.",
            "invalid_choice": "La universidad seleccionada ('{input}') no es válida.",
        },
    )
    new_area_id = serializers.CharField(
        max_length=48,
        error_messages={
            "required": "Selecciona el área de la nueva universidad.",
            "blank": "Selecciona el área de la nueva universidad.",
            "null": "Selecciona el área de la nueva universidad.",
            "max_length": "El identificador del área es demasiado largo.",
        },
    )
    payment_method = serializers.ChoiceField(
        choices=("card", "spei", "oxxo"),
        default="card",
        error_messages={
            "invalid_choice": "El método de pago '{input}' no es válido.",
        },
    )
    card_holder = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=120,
        error_messages={"max_length": "El nombre del titular no puede exceder 120 caracteres."},
    )
    card_last4 = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=4,
        error_messages={"max_length": "Los últimos 4 dígitos de la tarjeta deben tener exactamente 4 números."},
    )
    card_brand = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=32,
        error_messages={"max_length": "La marca de tarjeta no es válida."},
    )

    def validate(self, attrs):
        self.validate_payment_method_fields(attrs)
        try:
            uni, area = validate_route_pair(attrs.get("new_university_id"), attrs.get("new_area_id"))
        except ValueError as exc:
            raise serializers.ValidationError({"new_area_id": str(exc)})
        attrs["new_university_id"] = uni
        attrs["new_area_id"] = area
        return attrs
