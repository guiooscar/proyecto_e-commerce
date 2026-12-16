import hashlib
from decimal import Decimal

import pytest
from django.conf import settings
from rest_framework import status
from rest_framework.test import APIClient

from apps.orders.models import Order
from apps.payments.models import Payment, PaymentWebhookEvent
from apps.payments.providers.fake import FakePaymentProvider
from apps.users.models import User


def _build_wompi_webhook_payload(
    *,
    tx_id: str,
    tx_status: str,
    amount_in_cents: int,
    currency: str,
    reference: str,
    timestamp: int = 1700000000,
    secret: str | None = None,
) -> tuple[dict, str]:
    events_secret = secret if secret is not None else settings.WOMPI_EVENTS_SECRET
    raw = f"{tx_id}{tx_status}{amount_in_cents}{timestamp}{events_secret}"
    checksum = hashlib.sha256(raw.encode("utf-8")).hexdigest()
    payload = {
        "event": "transaction.updated",
        "data": {
            "transaction": {
                "id": tx_id,
                "amount_in_cents": amount_in_cents,
                "reference": reference,
                "currency": currency,
                "status": tx_status,
            }
        },
        "signature": {
            "checksum": checksum,
            "properties": [
                "transaction.id",
                "transaction.status",
                "transaction.amount_in_cents",
            ],
        },
        "timestamp": timestamp,
    }
    return payload, checksum


def _create_pending_order(user, total_amount="150000.00") -> Order:
    return Order.objects.create(
        user=user,
        shipping_recipient_name="Ana Gómez",
        shipping_phone="3001234567",
        shipping_street_address="Cra 7 #45-10",
        shipping_city="Bogotá",
        shipping_country="Colombia",
        subtotal=Decimal(total_amount),
        shipping_cost=Decimal("0.00"),
        total_amount=Decimal(total_amount),
    )


@pytest.mark.django_db
def test_wompi_initiate_and_approved_webhook_marks_order_paid():
    user = User.objects.create_user(email="wompi_ok@example.com", password="Password123!")
    order = _create_pending_order(user, "150000.00")

    client = APIClient()
    client.force_authenticate(user=user)

    # El backend ignora cualquier precio alterado enviado y usa order.total_amount
    init_res = client.post(
        "/api/payments/initiate/",
        {
            "order_number": order.order_number,
            "provider": "wompi",
            "amount": "1.00",
        },
        format="json",
    )
    assert init_res.status_code == status.HTTP_201_CREATED
    assert Decimal(init_res.data["amount"]) == Decimal("150000.00")
    assert init_res.data["currency"] == "COP"
    assert "checkout.wompi.co" in init_res.data["checkout_url"]
    reference = init_res.data["reference"]

    payload, checksum = _build_wompi_webhook_payload(
        tx_id="1234-wompi-approved",
        tx_status="APPROVED",
        amount_in_cents=15000000,
        currency="COP",
        reference=reference,
    )
    webhook_client = APIClient()
    wh_res = webhook_client.post(
        "/api/payments/webhooks/wompi/",
        payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=checksum,
    )
    assert wh_res.status_code == status.HTTP_200_OK
    assert wh_res.data["duplicate"] is False

    payment = Payment.objects.get(reference=reference)
    order.refresh_from_db()
    assert payment.status == Payment.Status.APPROVED
    assert payment.paid_at is not None
    assert payment.external_id == "1234-wompi-approved"
    assert order.status == Order.Status.PAID


@pytest.mark.django_db
def test_wompi_declined_webhook_keeps_order_pending():
    user = User.objects.create_user(email="wompi_dec@example.com", password="Password123!")
    order = _create_pending_order(user, "80000.00")

    client = APIClient()
    client.force_authenticate(user=user)
    init_res = client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "wompi"},
        format="json",
    )
    reference = init_res.data["reference"]

    payload, checksum = _build_wompi_webhook_payload(
        tx_id="1234-wompi-declined",
        tx_status="DECLINED",
        amount_in_cents=8000000,
        currency="COP",
        reference=reference,
    )
    wh_res = APIClient().post(
        "/api/payments/webhooks/wompi/",
        payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=checksum,
    )
    assert wh_res.status_code == status.HTTP_200_OK

    payment = Payment.objects.get(reference=reference)
    order.refresh_from_db()
    assert payment.status == Payment.Status.DECLINED
    assert payment.paid_at is None
    assert order.status == Order.Status.PENDING


@pytest.mark.django_db
def test_fake_provider_pending_webhook_and_duplicate_idempotency():
    user = User.objects.create_user(email="fake_pend@example.com", password="Password123!")
    order = _create_pending_order(user, "50000.00")

    client = APIClient()
    client.force_authenticate(user=user)
    init_res = client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "fake"},
        format="json",
    )
    assert init_res.status_code == status.HTTP_201_CREATED
    reference = init_res.data["reference"]

    sig = FakePaymentProvider.sign_payload(
        reference=reference,
        status="PENDING",
        amount_in_cents=5000000,
        currency="COP",
    )
    payload = {
        "event_id": f"evt-pending-{reference}",
        "reference": reference,
        "external_id": init_res.data["external_id"],
        "status": "PENDING",
        "amount_in_cents": 5000000,
        "currency": "COP",
    }

    wh_client = APIClient()
    first = wh_client.post(
        "/api/payments/webhooks/fake/",
        payload,
        format="json",
        HTTP_X_FAKE_SIGNATURE=sig,
    )
    assert first.status_code == status.HTTP_200_OK
    assert first.data["duplicate"] is False

    # El evento duplicado debe ser idempotente
    second = wh_client.post(
        "/api/payments/webhooks/fake/",
        payload,
        format="json",
        HTTP_X_FAKE_SIGNATURE=sig,
    )
    assert second.status_code == status.HTTP_200_OK
    assert second.data["duplicate"] is True
    assert PaymentWebhookEvent.objects.filter(event_id=f"evt-pending-{reference}").count() == 1


@pytest.mark.django_db
def test_invalid_webhook_signature_and_amount_mismatch_are_rejected():
    user = User.objects.create_user(email="wompi_sec@example.com", password="Password123!")
    order = _create_pending_order(user, "120000.00")

    client = APIClient()
    client.force_authenticate(user=user)
    init_res = client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "wompi"},
        format="json",
    )
    reference = init_res.data["reference"]

    # 1. Firma inválida
    bad_payload, _ = _build_wompi_webhook_payload(
        tx_id="tx-forged",
        tx_status="APPROVED",
        amount_in_cents=12000000,
        currency="COP",
        reference=reference,
        secret="wrong_secret",
    )
    bad_sig_res = APIClient().post(
        "/api/payments/webhooks/wompi/",
        bad_payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=bad_payload["signature"]["checksum"],
    )
    assert bad_sig_res.status_code == status.HTTP_401_UNAUTHORIZED
    assert PaymentWebhookEvent.objects.count() == 0

    # 2. Firma válida pero amount_in_cents alterado
    mismatch_payload, mismatch_checksum = _build_wompi_webhook_payload(
        tx_id="tx-mismatch",
        tx_status="APPROVED",
        amount_in_cents=100,
        currency="COP",
        reference=reference,
    )
    mismatch_res = APIClient().post(
        "/api/payments/webhooks/wompi/",
        mismatch_payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=mismatch_checksum,
    )
    assert mismatch_res.status_code == status.HTTP_400_BAD_REQUEST
    order.refresh_from_db()
    assert order.status == Order.Status.PENDING
    assert PaymentWebhookEvent.objects.count() == 0
