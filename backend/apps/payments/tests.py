import tempfile
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import Role
from apps.payments.catalog import get_active_subscription_for_user
from apps.payments.models import PaymentTransaction, UserRouteAccess

User = get_user_model()


class PaymentsSandboxTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email="comprador@examinateuni.mx",
            password="StrongPass123!",
            first_name="Luis",
            last_name="Pérez",
            is_verified=True,
        )
        self.second_user = User.objects.create_user(
            email="comprador2@examinateuni.mx",
            password="StrongPass123!",
            first_name="Ana",
            last_name="López",
            is_verified=True,
        )
        mentor_role = Role.objects.create(code="mentor", name_es="Mentor", name_en="Mentor")
        self.mentor = User.objects.create_user(
            email="mentor@examinateuni.mx",
            password="StrongPass123!",
            first_name="Guía",
            last_name="Docente",
            role=mentor_role,
            is_verified=True,
        )

    def test_unauthenticated_cannot_checkout_read_history_or_stream_guides(self):
        self.assertEqual(
            self.client.get(reverse("payments:payments-history")).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.post(reverse("payments:payments-sandbox-checkout"), {}, format="json").status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.get(reverse("payments:payments-guide-stream", kwargs={"guide_path": "area-1/Guia_Estudio_Area_I.pdf"})).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_bundle_checkout_rounded_down_30pct_addon_and_catalog_routes_cap(self):
        self.client.force_authenticate(user=self.user)

        # Annual plan ($469) + 1 Add-on ($328) = $797.00 MXN (2 rutas activas)
        res_annual = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "anual-469",
                "checkout_mode": "initial",
                "primary_route": {"university_id": "unam", "area_id": "area-4"},
                "addon_routes": [{"university_id": "ipn", "area_id": "ipn-csa"}],
                "payment_method": "spei",
            },
            format="json",
        )
        self.assertEqual(res_annual.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(res_annual.json()["transaction"]["total_mxn"]), Decimal("797.00"))  # 469 + 328

        # Semestral ($249) + 1 Add-on ($174) = $423.00 MXN (4 rutas activas acum.)
        res = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "semestral-249",
                "checkout_mode": "initial",
                "primary_route": {"university_id": "unam", "area_id": "area-1"},
                "addon_routes": [{"university_id": "ipn", "area_id": "ipn-iycfm"}],
                "payment_method": "card",
                "card_holder": "Luis Pérez",
                "card_last4": "4242",
                "card_brand": "Visa",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        tx = res.json()["transaction"]
        self.assertEqual(Decimal(tx["total_mxn"]), Decimal("423.00"))  # 249 + 174
        self.assertEqual(Decimal(tx["subtotal_mxn"]) + Decimal(tx["tax_mxn"]), Decimal("423.00"))
        self.assertEqual(len(res.json()["user"]["unlocked_routes"]), 4)

        # Completar las 7 rutas restantes del catálogo completo (4 UNAM + 3 IPN + 4 EXANI-II = 11)
        res_rest = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "mensual-49",
                "checkout_mode": "addon",
                "addon_routes": [
                    {"university_id": "unam", "area_id": "area-2"},
                    {"university_id": "unam", "area_id": "area-3"},
                    {"university_id": "ipn", "area_id": "ipn-cmb"},
                    {"university_id": "exani2", "area_id": "exani2-ing"},
                    {"university_id": "exani2", "area_id": "exani2-salud"},
                    {"university_id": "exani2", "area_id": "exani2-sociales"},
                    {"university_id": "exani2", "area_id": "exani2-humanidades"},
                ],
                "payment_method": "oxxo",
            },
            format="json",
        )
        self.assertEqual(res_rest.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(res_rest.json()["user"]["unlocked_routes"]), 11)

        # Intentar agregar una 12va Ruta excediendo el catálogo completo debe rechazarse
        res_twelfth = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "mensual-49",
                "checkout_mode": "addon",
                "route_quantity": 1,
                "payment_method": "oxxo",
            },
            format="json",
        )
        self.assertEqual(res_twelfth.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(UserRouteAccess.objects.filter(user=self.user).count(), 11)

        # Renovar una Ruta existente sin agregar nuevas sí está permitido dentro del tope de 11
        res_renew = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "mensual-49",
                "checkout_mode": "initial",
                "primary_route": {"university_id": "unam", "area_id": "area-1"},
                "payment_method": "spei",
            },
            format="json",
        )
        self.assertEqual(res_renew.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(res_renew.json()["user"]["unlocked_routes"]), 11)

        # Usuario con < 11 rutas sí puede adquirir add-on posterior mensual ($34 MXN)
        self.client.force_authenticate(user=self.second_user)
        self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "semestral-249",
                "checkout_mode": "initial",
                "primary_route": {"university_id": "unam", "area_id": "area-1"},
                "payment_method": "spei",
            },
            format="json",
        )
        res_addon = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "mensual-49",
                "checkout_mode": "addon",
                "addon_routes": [{"university_id": "exani2", "area_id": "exani2-ing"}],
                "payment_method": "oxxo",
            },
            format="json",
        )
        self.assertEqual(res_addon.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(res_addon.json()["transaction"]["total_mxn"]), Decimal("34.00"))
        self.assertEqual(len(res_addon.json()["user"]["unlocked_routes"]), 2)

    def test_addon_arbitrage_blocked_primary_promotion_and_subscription_priority(self):
        self.client.force_authenticate(user=self.user)

        # Compra plan Mensual (30 días) como Ruta principal
        res_base = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "mensual-49",
                "checkout_mode": "initial",
                "primary_route": {"university_id": "unam", "area_id": "area-1"},
                "payment_method": "spei",
            },
            format="json",
        )
        self.assertEqual(res_base.status_code, status.HTTP_201_CREATED)
        base_tx_id = res_base.json()["transaction"]["id"]

        # Intentar montar un add-on Anual (365 días) o Semestral (180 días) sobre plan Mensual debe rechazarse
        res_annual_addon = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "anual-469",
                "checkout_mode": "addon",
                "addon_routes": [{"university_id": "ipn", "area_id": "ipn-iycfm"}],
                "payment_method": "spei",
            },
            format="json",
        )
        self.assertEqual(res_annual_addon.status_code, status.HTTP_400_BAD_REQUEST)

        # Comprar add-on Mensual (30 días) sí funciona y su expiración se acota a la Ruta principal
        res_monthly_addon = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "mensual-49",
                "checkout_mode": "addon",
                "addon_routes": [{"university_id": "ipn", "area_id": "ipn-iycfm"}],
                "payment_method": "spei",
            },
            format="json",
        )
        self.assertEqual(res_monthly_addon.status_code, status.HTTP_201_CREATED)
        primary_route = UserRouteAccess.objects.get(user=self.user, university_id="unam", area_id="area-1")
        addon_route = UserRouteAccess.objects.get(user=self.user, university_id="ipn", area_id="ipn-iycfm")
        self.assertFalse(addon_route.is_primary)
        self.assertLessEqual(addon_route.expires_at, primary_route.expires_at)

        # get_active_subscription_for_user prioriza subscription_initial/bundle sobre route_addon
        active_sub = get_active_subscription_for_user(self.user)
        self.assertIsNotNone(active_sub)
        self.assertEqual(str(active_sub.id), str(base_tx_id))

        # Extender la Ruta add-on comprándola como Ruta principal promueve is_primary=True
        res_promote = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "semestral-249",
                "checkout_mode": "initial",
                "primary_route": {"university_id": "ipn", "area_id": "ipn-iycfm"},
                "payment_method": "spei",
            },
            format="json",
        )
        self.assertEqual(res_promote.status_code, status.HTTP_201_CREATED)
        addon_route.refresh_from_db()
        self.assertTrue(addon_route.is_primary)

        # Si ninguna Ruta primaria está activa (solo queda una add-on), comprar nuevo add-on falla
        UserRouteAccess.objects.filter(user=self.user).update(is_primary=False)
        res_no_primary = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "mensual-49",
                "checkout_mode": "addon",
                "addon_routes": [{"university_id": "exani2", "area_id": "exani2-ing"}],
                "payment_method": "spei",
            },
            format="json",
        )
        self.assertEqual(res_no_primary.status_code, status.HTTP_400_BAD_REQUEST)

    def test_guide_pdf_route_locking_oracle_prevention_and_path_traversal_protection(self):
        self.client.force_authenticate(user=self.user)

        # Before purchasing anything, PDF returns 403 route_locked
        denied = self.client.get(
            reverse("payments:payments-guide-stream", kwargs={"guide_path": "area-1/Guia_Estudio_Area_I.pdf"})
        )
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(denied.json()["code"], "route_locked")

        # Purchase UNAM Area I ($49)
        self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "mensual-49",
                "checkout_mode": "initial",
                "primary_route": {"university_id": "unam", "area_id": "area-1"},
                "payment_method": "spei",
            },
            format="json",
        )

        # Owned route PDF streams inline cleanly
        with tempfile.TemporaryDirectory() as tmp_guides:
            pdf_file = Path(tmp_guides) / "area-1" / "Guia_Estudio_Area_I.pdf"
            pdf_file.parent.mkdir(parents=True, exist_ok=True)
            pdf_file.write_bytes(b"%PDF-1.4\n%test-pdf\n")
            ipn_pdf = Path(tmp_guides) / "ipn-iycfm" / "Guia_Estudio_IPN_IyCFM.pdf"
            ipn_pdf.parent.mkdir(parents=True, exist_ok=True)
            ipn_pdf.write_bytes(b"%PDF-1.4\n%test-ipn-pdf\n")
            with override_settings(PRIVATE_GUIDES_ROOT=Path(tmp_guides)):
                ok_res = self.client.get(
                    reverse("payments:payments-guide-stream", kwargs={"guide_path": "area-1/Guia_Estudio_Area_I.pdf"})
                )
                self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
                self.assertEqual(ok_res["Content-Type"], "application/pdf")
                self.assertIn("inline", ok_res["Content-Disposition"])
                ok_res.close()

                # Nonexistent file inside unlocked folder returns 404
                missing_unlocked = self.client.get(
                    reverse("payments:payments-guide-stream", kwargs={"guide_path": "area-1/no_existe.pdf"})
                )
                self.assertEqual(missing_unlocked.status_code, status.HTTP_404_NOT_FOUND)

                # Nonexistent file inside LOCKED folder must return 403 (not 404), closing enumeration oracle
                missing_locked = self.client.get(
                    reverse("payments:payments-guide-stream", kwargs={"guide_path": "area-2/no_existe.pdf"})
                )
                self.assertEqual(missing_locked.status_code, status.HTTP_403_FORBIDDEN)
                self.assertEqual(missing_locked.json()["code"], "route_locked")

                # Other UNAM area or IPN still blocked (403)
                blocked_area2 = self.client.get(
                    reverse("payments:payments-guide-stream", kwargs={"guide_path": "area-2/Guia_Estudio_Area_II.pdf"})
                )
                self.assertEqual(blocked_area2.status_code, status.HTTP_403_FORBIDDEN)

                blocked_ipn = self.client.get(
                    reverse("payments:payments-guide-stream", kwargs={"guide_path": "ipn-iycfm/Guia_Estudio_IPN_IyCFM.pdf"})
                )
                self.assertEqual(blocked_ipn.status_code, status.HTTP_403_FORBIDDEN)

                # Path traversal attempt fails cleanly (404)
                traversal = self.client.get(
                    reverse("payments:payments-guide-stream", kwargs={"guide_path": "../db.sqlite3"})
                )
                self.assertEqual(traversal.status_code, status.HTTP_404_NOT_FOUND)

                # Mentor VIP accesses all guides freely
                self.client.force_authenticate(user=self.mentor)
                mentor_ok = self.client.get(
                    reverse("payments:payments-guide-stream", kwargs={"guide_path": "ipn-iycfm/Guia_Estudio_IPN_IyCFM.pdf"})
                )
                self.assertEqual(mentor_ok.status_code, status.HTTP_200_OK)
                mentor_ok.close()

    def test_area_switch_once_per_30_days_and_paid_university_switch(self):
        self.client.force_authenticate(user=self.user)
        checkout = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "semestral-249",
                "checkout_mode": "initial",
                "primary_route": {"university_id": "unam", "area_id": "area-1"},
                "payment_method": "spei",
            },
            format="json",
        )
        route_id = checkout.json()["user"]["unlocked_routes"][0]["id"]

        # First free area switch succeeds
        sw1 = self.client.post(
            reverse("payments:payments-route-switch-area", kwargs={"route_id": route_id}),
            {"new_area_id": "area-2"},
            format="json",
        )
        self.assertEqual(sw1.status_code, status.HTTP_200_OK)
        self.assertEqual(sw1.json()["route"]["area_id"], "area-2")

        # Second area switch within 30 days blocked
        sw2 = self.client.post(
            reverse("payments:payments-route-switch-area", kwargs={"route_id": route_id}),
            {"new_area_id": "area-3"},
            format="json",
        )
        self.assertEqual(sw2.status_code, status.HTTP_400_BAD_REQUEST)

        # Switching university always costs $29 MXN, uses plan_code='switch-29', and resets area switch
        sw_uni = self.client.post(
            reverse("payments:payments-route-switch-university", kwargs={"route_id": route_id}),
            {
                "new_university_id": "ipn",
                "new_area_id": "ipn-cmb",
                "payment_method": "card",
                "card_holder": "Luis Pérez",
                "card_last4": "4242",
                "card_brand": "Visa",
            },
            format="json",
        )
        self.assertEqual(sw_uni.status_code, status.HTTP_200_OK)
        tx_data = sw_uni.json()["transaction"]
        self.assertEqual(Decimal(tx_data["total_mxn"]), Decimal("29.00"))
        self.assertEqual(tx_data["plan_code"], "switch-29")
        PaymentTransaction.objects.get(pk=tx_data["id"]).full_clean()
        self.assertEqual(sw_uni.json()["route"]["university_id"], "ipn")
        self.assertEqual(sw_uni.json()["route"]["area_id"], "ipn-cmb")
        self.assertTrue(UserRouteAccess.objects.filter(user=self.user, university_id="ipn", area_id="ipn-cmb").exists())

    def test_days_remaining_uses_ceil_for_partial_days(self):
        self.client.force_authenticate(user=self.user)
        checkout = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "mensual-49",
                "checkout_mode": "initial",
                "primary_route": {"university_id": "unam", "area_id": "area-1"},
                "payment_method": "spei",
            },
            format="json",
        )
        self.assertEqual(checkout.status_code, status.HTTP_201_CREATED)
        self.assertEqual(checkout.json()["transaction"]["days_remaining"], 30)
        self.assertEqual(checkout.json()["user"]["unlocked_routes"][0]["days_remaining"], 30)

        # Con 2 horas restantes debe reportar 1 día restante (ceil), no 0 ni truncado
        route = UserRouteAccess.objects.get(user=self.user, university_id="unam", area_id="area-1")
        route.expires_at = timezone.now() + timedelta(hours=2)
        route.save(update_fields=["expires_at"])

        history = self.client.get(reverse("payments:payments-history"))
        self.assertEqual(history.status_code, status.HTTP_200_OK)
        self.assertEqual(history.json()["active_routes"][0]["days_remaining"], 1)

    def test_history_reports_expired_routes_and_clears_after_renewal(self):
        self.client.force_authenticate(user=self.user)
        checkout = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "mensual-49",
                "checkout_mode": "initial",
                "primary_route": {"university_id": "unam", "area_id": "area-1"},
                "payment_method": "spei",
            },
            format="json",
        )
        self.assertEqual(checkout.status_code, status.HTTP_201_CREATED)
        self.assertNotIn("Sandbox", checkout.json()["transaction"]["payment_details"])

        route = UserRouteAccess.objects.get(user=self.user, university_id="unam", area_id="area-1")
        route.expires_at = timezone.now() - timedelta(days=2)
        route.save(update_fields=["expires_at"])

        expired_history = self.client.get(reverse("payments:payments-history"))
        self.assertEqual(expired_history.status_code, status.HTTP_200_OK)
        payload = expired_history.json()
        self.assertEqual(len(payload["active_routes"]), 0)
        self.assertEqual(len(payload["expired_routes"]), 1)
        self.assertEqual(payload["expired_routes"][0]["university_id"], "unam")
        self.assertEqual(payload["expired_routes"][0]["area_id"], "area-1")
        self.assertEqual(payload["expired_routes"][0]["days_remaining"], 0)

        # Renovar la Ruta vuelve a moverla a active_routes y la quita de expired_routes
        renew_res = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "mensual-49",
                "checkout_mode": "initial",
                "primary_route": {"university_id": "unam", "area_id": "area-1"},
                "payment_method": "oxxo",
            },
            format="json",
        )
        self.assertEqual(renew_res.status_code, status.HTTP_201_CREATED)
        self.assertNotIn("Sandbox", renew_res.json()["transaction"]["payment_details"])

        renewed_history = self.client.get(reverse("payments:payments-history")).json()
        self.assertEqual(len(renewed_history["active_routes"]), 1)
        self.assertEqual(len(renewed_history["expired_routes"]), 0)

    def test_drf_validation_errors_are_localized_in_spanish(self):
        self.client.force_authenticate(user=self.user)

        bad_plan = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "inexistente",
                "checkout_mode": "initial",
                "primary_route": {"university_id": "unam", "area_id": "area-1"},
                "payment_method": "spei",
            },
            format="json",
        )
        self.assertEqual(bad_plan.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("no está disponible", str(bad_plan.json()["plan_code"]))

        missing_primary = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "mensual-49",
                "checkout_mode": "initial",
                "payment_method": "spei",
            },
            format="json",
        )
        self.assertEqual(missing_primary.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("acceso principal", str(missing_primary.json()["primary_route"]))

        bad_card = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "mensual-49",
                "checkout_mode": "initial",
                "primary_route": {"university_id": "unam", "area_id": "area-1"},
                "payment_method": "card",
                "card_holder": "Luis Pérez",
                "card_last4": "12ab",
            },
            format="json",
        )
        self.assertEqual(bad_card.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("numéricos", str(bad_card.json()["card_last4"]))

    def test_quantity_slot_checkout_and_assign_later(self):
        self.client.force_authenticate(user=self.second_user)

        # Compra de 2 Rutas sin asignar (Semestral $249 + Add-on $174 = $423 MXN)
        buy_res = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "semestral-249",
                "checkout_mode": "initial",
                "route_quantity": 2,
                "payment_method": "spei",
            },
            format="json",
        )
        self.assertEqual(buy_res.status_code, status.HTTP_201_CREATED)
        payload = buy_res.json()
        self.assertEqual(Decimal(payload["transaction"]["total_mxn"]), Decimal("423.00"))
        self.assertFalse(payload["user"]["has_full_catalog_access"])
        self.assertEqual(len(payload["user"]["unlocked_routes"]), 0)
        self.assertEqual(len(payload["user"]["pending_route_slots"]), 2)

        # Mientras no se asigne la primera Ruta, las guías protegidas siguen bloqueadas (403)
        denied = self.client.get(
            reverse("payments:payments-guide-stream", kwargs={"guide_path": "area-1/Guia_Estudio_Area_I.pdf"})
        )
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)

        # Asigna Ruta #1 -> UNAM Área I (consume el cupo primario)
        assign_1 = self.client.post(
            reverse("payments:payments-route-assign"),
            {"university_id": "unam", "area_id": "area-1"},
            format="json",
        )
        self.assertEqual(assign_1.status_code, status.HTTP_200_OK)
        self.assertTrue(assign_1.json()["assigned_route"]["is_primary"])
        self.assertEqual(len(assign_1.json()["user"]["unlocked_routes"]), 1)
        self.assertEqual(len(assign_1.json()["user"]["pending_route_slots"]), 1)

        # No permite asignar la misma Ruta duplicada sobre el 2do cupo
        dup = self.client.post(
            reverse("payments:payments-route-assign"),
            {"university_id": "unam", "area_id": "area-1"},
            format="json",
        )
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

        # Asigna Ruta #2 -> IPN IyCFM (consume el 2do cupo)
        assign_2 = self.client.post(
            reverse("payments:payments-route-assign"),
            {"university_id": "ipn", "area_id": "ipn-iycfm"},
            format="json",
        )
        self.assertEqual(assign_2.status_code, status.HTTP_200_OK)
        self.assertFalse(assign_2.json()["assigned_route"]["is_primary"])
        self.assertEqual(len(assign_2.json()["user"]["unlocked_routes"]), 2)
        self.assertEqual(len(assign_2.json()["user"]["pending_route_slots"]), 0)

        # Al agotar los cupos pendientes, intentar asignar otro falla con 400
        no_slots = self.client.post(
            reverse("payments:payments-route-assign"),
            {"university_id": "exani2", "area_id": "exani2-ing"},
            format="json",
        )
        self.assertEqual(no_slots.status_code, status.HTTP_400_BAD_REQUEST)

    def test_same_tier_addon_allowed_after_days_elapsed_when_at_least_30_days_left(self):
        self.client.force_authenticate(user=self.user)
        buy_res = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "semestral-249",
                "checkout_mode": "initial",
                "primary_route": {"university_id": "unam", "area_id": "area-1"},
                "payment_method": "spei",
            },
            format="json",
        )
        self.assertEqual(buy_res.status_code, status.HTTP_201_CREATED)

        # Han transcurrido 20 días (quedan 160 días >= 30): debe permitir 2ª Ruta Semestral al 30% ($174) sincronizada
        primary = UserRouteAccess.objects.get(user=self.user, university_id="unam", area_id="area-1")
        primary.expires_at = timezone.now() + timedelta(days=160)
        primary.save(update_fields=["expires_at"])

        addon_same_tier = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "semestral-249",
                "checkout_mode": "addon",
                "route_quantity": 1,
                "payment_method": "card",
                "card_holder": "Luis Pérez",
                "card_last4": "4242",
                "card_brand": "Visa",
            },
            format="json",
        )
        self.assertEqual(addon_same_tier.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(addon_same_tier.json()["transaction"]["total_mxn"]), Decimal("174.00"))
        addon_slot = UserRouteAccess.objects.filter(user=self.user, is_primary=False).first()
        self.assertIsNotNone(addon_slot)
        self.assertEqual(addon_slot.expires_at, primary.expires_at)

        # Si quedan < 30 días, rechaza Semestral add-on sugiriendo Mensual ($34)
        primary.expires_at = timezone.now() + timedelta(days=15)
        primary.save(update_fields=["expires_at"])
        too_late = self.client.post(
            reverse("payments:payments-sandbox-checkout"),
            {
                "plan_code": "semestral-249",
                "checkout_mode": "addon",
                "route_quantity": 1,
                "payment_method": "spei",
            },
            format="json",
        )
        self.assertEqual(too_late.status_code, status.HTTP_400_BAD_REQUEST)
