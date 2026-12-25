import math
import secrets
from datetime import timedelta
from pathlib import Path

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.serializers import UserPublicSerializer
from apps.payments.catalog import (
    AREA_SWITCH_COOLDOWN_DAYS,
    MAX_ACTIVE_ROUTES,
    PLAN_CATALOG,
    UNIVERSITY_SWITCH_FEE_MXN,
    compute_tax_breakdown,
    get_active_routes_for_user,
    get_active_subscription_for_user,
    get_all_active_slots_for_user,
    get_expired_routes_for_user,
    get_pending_route_slots_for_user,
    is_guide_folder_unlocked_for_user,
    resolve_route_label,
    user_has_full_vip_access,
    validate_route_pair,
)
from apps.payments.models import PaymentTransaction, UserRouteAccess
from apps.payments.serializers import (
    AssignRouteSlotSerializer,
    PaymentTransactionSerializer,
    SandboxCheckoutSerializer,
    SwitchRouteAreaSerializer,
    SwitchRouteUniversitySerializer,
    UserRouteAccessSerializer,
)

User = get_user_model()


def _generate_unique_folio(prefix: str = "EU") -> str:
    stamp = timezone.now().strftime("%Y%m%d")
    for _ in range(10):
        suffix = secrets.token_hex(3).upper()
        candidate = f"{prefix}-{stamp}-{suffix}"
        if not PaymentTransaction.objects.filter(folio=candidate).exists():
            return candidate
    return f"{prefix}-{stamp}-{secrets.token_hex(4).upper()}"


def _format_payment_details(method: str, validated: dict, folio: str) -> str:
    if method == "card":
        brand = (validated.get("card_brand") or "Tarjeta").strip()
        last4 = validated.get("card_last4") or "4242"
        holder = validated.get("card_holder") or ""
        return f"{brand} •••• {last4}" + (f" · {holder}" if holder else "")
    if method == "spei":
        return f"Transferencia SPEI · Clave rastreo {folio}"
    return f"OXXO Pay · Ref 9800-{folio[-6:]}"


def _grant_or_extend_route(
    user,
    university_id: str,
    area_id: str,
    plan_code: str,
    duration_days: int,
    tx,
    is_primary: bool,
    expires_at_cap=None,
):
    """Creates or extends an active UserRouteAccess row without duplicating active (university, area)."""
    now = timezone.now()
    existing = (
        UserRouteAccess.objects.select_for_update()
        .filter(
            user=user,
            university_id=university_id,
            area_id=area_id,
            expires_at__gt=now,
        )
        .order_by("-expires_at")
        .first()
    )
    if existing:
        next_expires = existing.expires_at + timedelta(days=duration_days)
        if expires_at_cap is not None:
            next_expires = min(next_expires, expires_at_cap)
        existing.expires_at = next_expires
        existing.plan_code = plan_code
        existing.source_transaction = tx
        update_fields = ["expires_at", "plan_code", "source_transaction", "updated_at"]
        if is_primary and not existing.is_primary:
            existing.is_primary = True
            update_fields.append("is_primary")
        existing.save(update_fields=update_fields)
        return existing

    target_expires = now + timedelta(days=duration_days)
    if expires_at_cap is not None:
        target_expires = min(target_expires, expires_at_cap)

    return UserRouteAccess.objects.create(
        user=user,
        university_id=university_id,
        area_id=area_id,
        plan_code=plan_code,
        is_primary=is_primary,
        source_transaction=tx,
        starts_at=now,
        expires_at=target_expires,
    )


class PaymentsHistoryView(APIView):
    """Returns active routes, active subscription summary, and chronological transactions."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, *args, **kwargs):
        transactions = PaymentTransaction.objects.filter(user=request.user).order_by("-created_at")
        active_sub = get_active_subscription_for_user(request.user)
        active_routes = get_active_routes_for_user(request.user)
        pending_slots = get_pending_route_slots_for_user(request.user)
        expired_routes = get_expired_routes_for_user(request.user)
        user_data = UserPublicSerializer(request.user, context={"request": request}).data

        return Response(
            {
                "is_paid": bool(user_data.get("is_paid")),
                "has_full_catalog_access": user_has_full_vip_access(request.user),
                "active_subscription": PaymentTransactionSerializer(active_sub).data if active_sub else None,
                "active_routes": UserRouteAccessSerializer(active_routes, many=True).data,
                "pending_route_slots": UserRouteAccessSerializer(pending_slots, many=True).data,
                "expired_routes": UserRouteAccessSerializer(expired_routes, many=True).data,
                "transactions": PaymentTransactionSerializer(transactions, many=True).data,
            },
            status=status.HTTP_200_OK,
        )


class SandboxCheckoutView(APIView):
    """Processes initial plan + optional extra 30%-off Routes, supporting unassigned Route slots or explicit routes."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, *args, **kwargs):
        serializer = SandboxCheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data
        plan_code = data["plan_code"]
        checkout_mode = data["checkout_mode"]
        plan_meta = PLAN_CATALOG[plan_code]
        addon_routes = data.get("addon_routes") or []
        route_quantity = data.get("route_quantity")
        method = data["payment_method"]
        is_quantity_slot_mode = route_quantity is not None and not data.get("primary_route") and not addon_routes

        with transaction.atomic():
            locked_user = User.objects.select_for_update().get(pk=request.user.pk)
            now = timezone.now()
            existing_slots = get_all_active_slots_for_user(locked_user, lock=True)
            existing_assigned = [r for r in existing_slots if r.is_assigned]
            existing_pairs = {(r.university_id, r.area_id) for r in existing_assigned}

            if is_quantity_slot_mode:
                if len(existing_slots) + route_quantity > MAX_ACTIVE_ROUTES:
                    return Response(
                        {
                            "detail": (
                                f"Puedes mantener hasta {MAX_ACTIVE_ROUTES} planes de acceso activos simultáneamente. "
                                f"Ya cuentas con {len(existing_slots)} y este pedido agregaría {route_quantity}."
                            )
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )
            else:
                requested_pairs = []
                if checkout_mode == "initial":
                    pr = data["primary_route"]
                    requested_pairs.append((pr["university_id"], pr["area_id"]))
                for item in addon_routes:
                    requested_pairs.append((item["university_id"], item["area_id"]))

                new_pairs = [pair for pair in requested_pairs if pair not in existing_pairs]
                if len(existing_slots) + len(new_pairs) > MAX_ACTIVE_ROUTES:
                    return Response(
                        {
                            "detail": (
                                f"Puedes mantener hasta {MAX_ACTIVE_ROUTES} planes de acceso activos simultáneamente. "
                                f"Ya cuentas con {len(existing_slots)} y este pedido agregaría {len(new_pairs)} nuevo(s)."
                            )
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )

            duration_days = plan_meta["duration_days"]
            expires_at = now + timedelta(days=duration_days)
            addon_expires_cap = None

            if checkout_mode == "addon":
                primary_slots = [r for r in existing_slots if r.is_primary]
                if not primary_slots:
                    return Response(
                        {"detail": "Necesitas tener al menos 1 plan de acceso principal activo antes de adquirir un acceso adicional con 30% de descuento."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                if not is_quantity_slot_mode:
                    for item in addon_routes:
                        if (item["university_id"], item["area_id"]) in existing_pairs:
                            return Response(
                                {"detail": f"Ya tienes activo el acceso a {resolve_route_label(item['university_id'], item['area_id'])}."},
                                status=status.HTTP_400_BAD_REQUEST,
                            )

                primary_route = max(primary_slots, key=lambda r: r.expires_at)
                primary_plan_meta = PLAN_CATALOG.get(primary_route.plan_code) or {}
                primary_plan_days = int(primary_plan_meta.get("duration_days") or 30)
                primary_remaining_days = max(1, math.ceil((primary_route.expires_at - now).total_seconds() / 86400))

                if duration_days > primary_plan_days:
                    return Response(
                        {
                            "detail": (
                                f"Tu plan de acceso adicional ({plan_meta['name']}) no puede ser de mayor duración que tu plan principal "
                                f"({primary_plan_meta.get('name', primary_route.plan_code)}). Elige un plan compatible o inicia un nuevo plan principal."
                            )
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                if duration_days > 30 and primary_remaining_days < 30:
                    return Response(
                        {
                            "detail": (
                                f"A tu plan principal le quedan menos de 30 días ({primary_remaining_days} días). "
                                "Elige el Plan de acceso Mensual ($34 MXN) como acceso adicional o renueva tu plan principal."
                            )
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                addon_expires_cap = primary_route.expires_at
                expires_at = min(expires_at, addon_expires_cap)
                duration_days = max(1, math.ceil((expires_at - now).total_seconds() / 86400))
                qty_addons = route_quantity if is_quantity_slot_mode else len(addon_routes)
                total_mxn = plan_meta["addon_total_mxn"] * qty_addons
                tx_kind = "route_addon"
                plan_label = f"Acceso extra 30% DTO · {plan_meta['name']} ({qty_addons} plan{'es' if qty_addons > 1 else ''})"
            else:
                qty_addons = (route_quantity - 1) if is_quantity_slot_mode else len(addon_routes)
                base_mxn = plan_meta["total_mxn"]
                addons_mxn = plan_meta["addon_total_mxn"] * qty_addons
                total_mxn = base_mxn + addons_mxn
                tx_kind = "bundle" if qty_addons > 0 else "subscription_initial"
                total_routes_in_order = 1 + qty_addons
                plan_label = (
                    f"{plan_meta['name']} · {total_routes_in_order} planes de acceso (incl. 30% DTO)"
                    if qty_addons > 0
                    else f"{plan_meta['name']} · 1 plan de acceso"
                )

            subtotal_mxn, tax_mxn = compute_tax_breakdown(total_mxn)
            folio = _generate_unique_folio("EU")
            details = _format_payment_details(method, data, folio)

            summary_list = []
            if is_quantity_slot_mode:
                if checkout_mode == "initial":
                    summary_list.append({
                        "university_id": "",
                        "area_id": "",
                        "label": "Plan de acceso principal por asignar en Simulador",
                        "is_addon": False,
                        "is_assigned": False,
                    })
                    for idx in range(route_quantity - 1):
                        summary_list.append({
                            "university_id": "",
                            "area_id": "",
                            "label": f"Plan de acceso adicional #{idx + 1} por asignar en Simulador (30% DTO)",
                            "is_addon": True,
                            "is_assigned": False,
                        })
                else:
                    for idx in range(route_quantity):
                        summary_list.append({
                            "university_id": "",
                            "area_id": "",
                            "label": f"Plan de acceso adicional #{idx + 1} por asignar en Simulador (30% DTO)",
                            "is_addon": True,
                            "is_assigned": False,
                        })
            else:
                if checkout_mode == "initial":
                    pr = data["primary_route"]
                    summary_list.append({
                        "university_id": pr["university_id"],
                        "area_id": pr["area_id"],
                        "label": resolve_route_label(pr["university_id"], pr["area_id"]),
                        "is_addon": False,
                        "is_assigned": True,
                    })
                for item in addon_routes:
                    summary_list.append({
                        "university_id": item["university_id"],
                        "area_id": item["area_id"],
                        "label": resolve_route_label(item["university_id"], item["area_id"]),
                        "is_addon": True,
                        "is_assigned": True,
                    })

            tx = PaymentTransaction.objects.create(
                user=locked_user,
                folio=folio,
                transaction_kind=tx_kind,
                plan_code=plan_code,
                plan_name=plan_label,
                routes_summary=summary_list,
                payment_method=method,
                payment_details=details,
                currency="MXN",
                subtotal_mxn=subtotal_mxn,
                tax_mxn=tax_mxn,
                total_mxn=total_mxn,
                duration_days=duration_days,
                status="completed",
                is_sandbox=True,
                starts_at=now,
                expires_at=expires_at,
            )

            if is_quantity_slot_mode:
                if checkout_mode == "initial":
                    UserRouteAccess.objects.create(
                        user=locked_user,
                        university_id="",
                        area_id="",
                        plan_code=plan_code,
                        is_primary=True,
                        source_transaction=tx,
                        starts_at=now,
                        expires_at=expires_at,
                    )
                    for _ in range(route_quantity - 1):
                        UserRouteAccess.objects.create(
                            user=locked_user,
                            university_id="",
                            area_id="",
                            plan_code=plan_code,
                            is_primary=False,
                            source_transaction=tx,
                            starts_at=now,
                            expires_at=expires_at,
                        )
                else:
                    for _ in range(route_quantity):
                        UserRouteAccess.objects.create(
                            user=locked_user,
                            university_id="",
                            area_id="",
                            plan_code=plan_code,
                            is_primary=False,
                            source_transaction=tx,
                            starts_at=now,
                            expires_at=min(expires_at, addon_expires_cap) if addon_expires_cap else expires_at,
                        )
            else:
                if checkout_mode == "initial":
                    pr = data["primary_route"]
                    primary_obj = _grant_or_extend_route(
                        locked_user,
                        pr["university_id"],
                        pr["area_id"],
                        plan_code,
                        duration_days,
                        tx,
                        is_primary=True,
                    )
                    if primary_obj.expires_at > tx.expires_at:
                        tx.expires_at = primary_obj.expires_at
                        tx.duration_days = max(1, math.ceil((primary_obj.expires_at - now).total_seconds() / 86400))
                        tx.save(update_fields=["expires_at", "duration_days"])

                for item in addon_routes:
                    _grant_or_extend_route(
                        locked_user,
                        item["university_id"],
                        item["area_id"],
                        plan_code,
                        duration_days,
                        tx,
                        is_primary=False,
                        expires_at_cap=addon_expires_cap,
                    )

        user_data = UserPublicSerializer(locked_user, context={"request": request}).data
        return Response(
            {
                "detail": f"Acceso activado correctamente: {plan_label}.",
                "transaction": PaymentTransactionSerializer(tx).data,
                "user": user_data,
            },
            status=status.HTTP_201_CREATED,
        )


class AssignRouteSlotView(APIView):
    """Assigns a chosen (university_id, area_id) to an unassigned purchased Route slot."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, *args, **kwargs):
        serializer = AssignRouteSlotSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        university_id = serializer.validated_data["university_id"]
        area_id = serializer.validated_data["area_id"]
        requested_slot_id = serializer.validated_data.get("slot_id")

        with transaction.atomic():
            locked_user = User.objects.select_for_update().get(pk=request.user.pk)
            pending_slots = get_pending_route_slots_for_user(locked_user, lock=True)
            if not pending_slots:
                return Response(
                    {"detail": "No tienes planes de acceso por asignar. Puedes adquirir uno adicional en Inscripciones."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            target_slot = pending_slots[0]
            if requested_slot_id:
                matched = next((slot for slot in pending_slots if str(slot.id) == str(requested_slot_id)), None)
                if matched is None:
                    return Response(
                        {"detail": "El espacio de acceso indicado no está disponible o ya fue asignado."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                target_slot = matched

            active_assigned = get_active_routes_for_user(locked_user, lock=True)
            if any(r.university_id == university_id and r.area_id == area_id for r in active_assigned):
                return Response(
                    {"detail": f"Ya tienes activo el acceso a {resolve_route_label(university_id, area_id)}. Selecciona otro."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            target_slot.university_id = university_id
            target_slot.area_id = area_id
            target_slot.save(update_fields=["university_id", "area_id", "updated_at"])

        user_data = UserPublicSerializer(locked_user, context={"request": request}).data
        return Response(
            {
                "detail": f"Plan de acceso activado: {resolve_route_label(university_id, area_id)}.",
                "assigned_route": UserRouteAccessSerializer(target_slot).data,
                "user": user_data,
            },
            status=status.HTTP_200_OK,
        )


class SwitchRouteAreaView(APIView):
    """Allows 1 free Area switch per 30 days within the same University."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, route_id, *args, **kwargs):
        serializer = SwitchRouteAreaSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        requested_area = serializer.validated_data["new_area_id"]

        with transaction.atomic():
            locked_user = User.objects.select_for_update().get(pk=request.user.pk)
            route = get_object_or_404(UserRouteAccess.objects.select_for_update(), pk=route_id, user=locked_user)
            now = timezone.now()
            if route.expires_at <= now:
                return Response({"detail": "Este plan de acceso ya expiró."}, status=status.HTTP_400_BAD_REQUEST)

            try:
                uni, valid_area = validate_route_pair(route.university_id, requested_area)
            except ValueError as exc:
                return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

            if valid_area == route.area_id:
                return Response({"detail": "Ya tienes seleccionada esa misma área."}, status=status.HTTP_400_BAD_REQUEST)

            duplicate = UserRouteAccess.objects.filter(
                user=locked_user,
                university_id=uni,
                area_id=valid_area,
                expires_at__gt=now,
            ).exclude(pk=route.pk).exists()
            if duplicate:
                return Response({"detail": "Ya cuentas con acceso activo a esa área en otro plan."}, status=status.HTTP_400_BAD_REQUEST)

            if route.last_area_switch_at:
                next_allowed = route.last_area_switch_at + timedelta(days=AREA_SWITCH_COOLDOWN_DAYS)
                if now < next_allowed:
                    return Response(
                        {
                            "detail": f"Solo se permite 1 cambio gratuito de Área cada {AREA_SWITCH_COOLDOWN_DAYS} días. Disponible a partir del {next_allowed:%d/%m/%Y}.",
                            "next_free_area_switch_at": next_allowed.isoformat(),
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )

            route.area_id = valid_area
            route.last_area_switch_at = now
            route.save(update_fields=["area_id", "last_area_switch_at", "updated_at"])

        user_data = UserPublicSerializer(locked_user, context={"request": request}).data
        return Response(
            {
                "detail": f"Área actualizada gratuitamente a {resolve_route_label(uni, valid_area)}. Próximo cambio disponible en 30 días.",
                "route": UserRouteAccessSerializer(route).data,
                "user": user_data,
            },
            status=status.HTTP_200_OK,
        )


class SwitchRouteUniversityView(APIView):
    """Switches university + area on an active route for $29 MXN (fee from the first switch)."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, route_id, *args, **kwargs):
        serializer = SwitchRouteUniversitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        new_uni = data["new_university_id"]
        new_area = data["new_area_id"]

        with transaction.atomic():
            locked_user = User.objects.select_for_update().get(pk=request.user.pk)
            route = get_object_or_404(UserRouteAccess.objects.select_for_update(), pk=route_id, user=locked_user)
            now = timezone.now()
            if route.expires_at <= now:
                return Response({"detail": "Este plan de acceso ya expiró."}, status=status.HTTP_400_BAD_REQUEST)

            if new_uni == route.university_id:
                return Response(
                    {"detail": "El cambio pertenece a la misma universidad. Usa el cambio gratuito de Área (1 cada 30 días)."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            duplicate = UserRouteAccess.objects.filter(
                user=locked_user,
                university_id=new_uni,
                area_id=new_area,
                expires_at__gt=now,
            ).exclude(pk=route.pk).exists()
            if duplicate:
                return Response({"detail": "Ya tienes activo ese plan de acceso."}, status=status.HTTP_400_BAD_REQUEST)

            total_mxn = UNIVERSITY_SWITCH_FEE_MXN
            subtotal_mxn, tax_mxn = compute_tax_breakdown(total_mxn)
            folio = _generate_unique_folio("EUC")
            details = _format_payment_details(data["payment_method"], data, folio)
            new_label = resolve_route_label(new_uni, new_area)
            remaining_days = max(1, math.ceil((route.expires_at - now).total_seconds() / 86400))

            tx = PaymentTransaction.objects.create(
                user=locked_user,
                folio=folio,
                transaction_kind="university_switch",
                plan_code="switch-29",
                plan_name=f"Cambio de Universidad → {new_label}",
                routes_summary=[{"university_id": new_uni, "area_id": new_area, "label": new_label, "is_addon": False}],
                payment_method=data["payment_method"],
                payment_details=details,
                currency="MXN",
                subtotal_mxn=subtotal_mxn,
                tax_mxn=tax_mxn,
                total_mxn=total_mxn,
                duration_days=remaining_days,
                status="completed",
                is_sandbox=True,
                starts_at=now,
                expires_at=route.expires_at,
            )

            route.university_id = new_uni
            route.area_id = new_area
            route.last_area_switch_at = None
            route.save(update_fields=["university_id", "area_id", "last_area_switch_at", "updated_at"])

        user_data = UserPublicSerializer(locked_user, context={"request": request}).data
        return Response(
            {
                "detail": f"Universidad cambiada a {new_label} ($29.00 MXN).",
                "transaction": PaymentTransactionSerializer(tx).data,
                "route": UserRouteAccessSerializer(route).data,
                "user": user_data,
            },
            status=status.HTTP_200_OK,
        )


class ProtectedGuidePdfView(APIView):
    """Streams PDFs from backend/private_guias/ only if the user owns the corresponding active Ruta."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, guide_path, *args, **kwargs):
        cleaned = (guide_path or "").strip().lstrip("/")
        if not cleaned.lower().endswith(".pdf"):
            raise Http404("Archivo inválido.")

        private_guides_root = Path(settings.PRIVATE_GUIDES_ROOT).resolve()
        target_file = (private_guides_root / cleaned).resolve()
        try:
            rel_parts = target_file.relative_to(private_guides_root).parts
        except ValueError:
            raise Http404("Archivo inválido.")

        if not rel_parts:
            raise Http404("Guía no encontrada.")

        folder_name = rel_parts[0]
        allowed, scope = is_guide_folder_unlocked_for_user(request.user, folder_name)
        if not allowed:
            req_uni, req_area = scope or ("unam", None)
            return Response(
                {
                    "code": "route_locked",
                    "required_university": req_uni,
                    "required_area": req_area,
                    "detail": "Esta guía pertenece a un plan de acceso distinto al que tienes vigente.",
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        if len(rel_parts) < 2 or not target_file.is_file():
            raise Http404("Guía no encontrada.")

        file_handle = open(target_file, "rb")
        try:
            response = FileResponse(file_handle, content_type="application/pdf")
            response["Content-Disposition"] = f'inline; filename="{target_file.name}"'
            response["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
            response["X-Content-Type-Options"] = "nosniff"
            return response
        except Exception:
            file_handle.close()
            raise
