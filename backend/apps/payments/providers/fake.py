import hashlib
import hmac
import uuid

from django.conf import settings

from .base import PaymentInitiationResult, PaymentProvider, WebhookEventData


class FakePaymentProvider(PaymentProvider):
    """Simulador de pagos local para pruebas automatizadas y desarrollo sin conexión."""

    name = "fake"

    STATUS_MAP = {
        "APPROVED": "APPROVED",
        "DECLINED": "DECLINED",
        "VOIDED": "VOIDED",
        "ERROR": "ERROR",
        "PENDING": "PENDING",
    }

    @staticmethod
    def sign_payload(
        *, reference: str, status: str, amount_in_cents: int, currency: str, secret: str | None = None
    ) -> str:
        key = (secret if secret is not None else getattr(settings, "FAKE_PAYMENT_WEBHOOK_SECRET", "")).encode("utf-8")
        message = f"{reference}:{status}:{amount_in_cents}:{currency}".encode("utf-8")
        return hmac.new(key, message, hashlib.sha256).hexdigest()

    def initiate_payment(self, *, payment, redirect_url: str = "") -> PaymentInitiationResult:
        external_id = f"fake_tx_{uuid.uuid4().hex[:12]}"
        amount_in_cents = int((payment.amount * 100).to_integral_value())
        checkout_url = f"https://fake-checkout.local/pay/{payment.reference}"
        return PaymentInitiationResult(
            reference=payment.reference,
            external_id=external_id,
            status="PENDING",
            checkout_url=checkout_url,
            checkout_params={
                "reference": payment.reference,
                "amount_in_cents": amount_in_cents,
                "currency": payment.currency,
                "redirect_url": redirect_url,
            },
            raw_response={"simulated": True, "external_id": external_id},
        )

    def verify_webhook(self, *, payload: dict, headers: dict) -> bool:
        secret = getattr(settings, "FAKE_PAYMENT_WEBHOOK_SECRET", "")
        if not secret or not isinstance(payload, dict):
            return False

        received_sig = (
            headers.get("X-Fake-Signature") or headers.get("x-fake-signature") or ""
        ).strip().lower()
        if not received_sig:
            return False

        try:
            expected_sig = self.sign_payload(
                reference=str(payload["reference"]),
                status=str(payload["status"]).upper(),
                amount_in_cents=int(payload["amount_in_cents"]),
                currency=str(payload["currency"]),
                secret=secret,
            ).lower()
        except (KeyError, TypeError, ValueError):
            return False

        return hmac.compare_digest(expected_sig, received_sig)

    def parse_webhook(self, *, payload: dict, headers: dict) -> WebhookEventData:
        raw_status = str(payload.get("status", "PENDING")).upper()
        normalized_status = self.STATUS_MAP.get(raw_status, "ERROR")
        event_id = str(
            payload.get("event_id")
            or f"fake.transaction:{payload.get('reference')}:{raw_status}"
        )
        checksum = (
            headers.get("X-Fake-Signature") or headers.get("x-fake-signature") or ""
        )
        return WebhookEventData(
            event_id=event_id,
            event_type="fake.transaction.updated",
            reference=str(payload.get("reference", "")),
            external_id=str(payload.get("external_id", "")),
            status=normalized_status,
            amount_in_cents=int(payload.get("amount_in_cents", 0)),
            currency=str(payload.get("currency", "")),
            checksum=str(checksum),
            raw_payload=payload,
        )
