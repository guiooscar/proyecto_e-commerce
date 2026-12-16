import hashlib
import hmac
from urllib.parse import urlencode

from django.conf import settings

from .base import PaymentInitiationResult, PaymentProvider, WebhookEventData


def _resolve_dotted_path(data: dict, dotted_path: str):
    current = data
    for part in dotted_path.split("."):
        if not isinstance(current, dict) or part not in current:
            return None
        current = current[part]
    return current


class WompiProvider(PaymentProvider):
    """Proveedor de pagos Wompi Colombia (sandbox/producción configurable por variables de entorno)."""

    name = "wompi"

    STATUS_MAP = {
        "APPROVED": "APPROVED",
        "DECLINED": "DECLINED",
        "VOIDED": "VOIDED",
        "ERROR": "ERROR",
        "PENDING": "PENDING",
    }

    def _amount_in_cents(self, payment) -> int:
        return int((payment.amount * 100).to_integral_value())

    def build_integrity_signature(
        self, *, reference: str, amount_in_cents: int, currency: str
    ) -> str:
        integrity_secret = getattr(settings, "WOMPI_INTEGRITY_SECRET", "")
        raw = f"{reference}{amount_in_cents}{currency}{integrity_secret}"
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    def initiate_payment(self, *, payment, redirect_url: str = "") -> PaymentInitiationResult:
        amount_in_cents = self._amount_in_cents(payment)
        integrity = self.build_integrity_signature(
            reference=payment.reference,
            amount_in_cents=amount_in_cents,
            currency=payment.currency,
        )
        public_key = getattr(settings, "WOMPI_PUBLIC_KEY", "")
        checkout_base = getattr(
            settings, "WOMPI_CHECKOUT_URL", "https://checkout.wompi.co/p/"
        )

        params = {
            "public-key": public_key,
            "currency": payment.currency,
            "amount-in-cents": str(amount_in_cents),
            "reference": payment.reference,
            "signature:integrity": integrity,
        }
        if redirect_url:
            params["redirect-url"] = redirect_url

        checkout_url = f"{checkout_base}?{urlencode(params)}"
        return PaymentInitiationResult(
            reference=payment.reference,
            external_id="",
            status="PENDING",
            checkout_url=checkout_url,
            checkout_params=params,
            raw_response={
                "mode": "sandbox" if "sandbox" in getattr(settings, "WOMPI_BASE_URL", "") else "live",
                "amount_in_cents": amount_in_cents,
                "currency": payment.currency,
                "reference": payment.reference,
            },
        )

    def verify_webhook(self, *, payload: dict, headers: dict) -> bool:
        events_secret = getattr(settings, "WOMPI_EVENTS_SECRET", "")
        if not events_secret or not isinstance(payload, dict):
            return False

        signature_obj = payload.get("signature") or {}
        properties = signature_obj.get("properties")
        body_checksum = (signature_obj.get("checksum") or "").strip().lower()
        header_checksum = (
            headers.get("X-Event-Checksum") or headers.get("x-event-checksum") or ""
        ).strip().lower()

        received_checksum = header_checksum or body_checksum
        if not properties or not isinstance(properties, list) or not received_checksum:
            return False
        if header_checksum and body_checksum and not hmac.compare_digest(header_checksum, body_checksum):
            return False

        data = payload.get("data") or {}
        timestamp = payload.get("timestamp")
        if timestamp is None:
            return False

        parts = []
        for prop in properties:
            value = _resolve_dotted_path(data, prop)
            if value is None:
                return False
            parts.append(str(value))

        raw = f"{''.join(parts)}{timestamp}{events_secret}"
        expected_checksum = hashlib.sha256(raw.encode("utf-8")).hexdigest().lower()
        return hmac.compare_digest(expected_checksum, received_checksum)

    def parse_webhook(self, *, payload: dict, headers: dict) -> WebhookEventData:
        event_type = payload.get("event", "")
        timestamp = payload.get("timestamp", "")
        data = payload.get("data") or {}
        tx = data.get("transaction") or {}
        signature_obj = payload.get("signature") or {}

        tx_id = str(tx.get("id", ""))
        raw_status = str(tx.get("status", "PENDING")).upper()
        normalized_status = self.STATUS_MAP.get(raw_status, "ERROR")
        reference = str(tx.get("reference", ""))
        amount_in_cents = int(tx.get("amount_in_cents", 0))
        currency = str(tx.get("currency", ""))
        checksum = (
            headers.get("X-Event-Checksum")
            or headers.get("x-event-checksum")
            or signature_obj.get("checksum")
            or ""
        )

        event_id = f"{event_type}:{tx_id}:{raw_status}:{timestamp}"
        return WebhookEventData(
            event_id=event_id,
            event_type=event_type,
            reference=reference,
            external_id=tx_id,
            status=normalized_status,
            amount_in_cents=amount_in_cents,
            currency=currency,
            checksum=str(checksum),
            raw_payload=payload,
        )
