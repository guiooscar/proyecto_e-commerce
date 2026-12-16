from abc import ABC, abstractmethod
from dataclasses import dataclass, field


@dataclass(frozen=True)
class PaymentInitiationResult:
    reference: str
    external_id: str
    status: str
    checkout_url: str
    checkout_params: dict = field(default_factory=dict)
    raw_response: dict = field(default_factory=dict)


@dataclass(frozen=True)
class WebhookEventData:
    event_id: str
    event_type: str
    reference: str
    external_id: str
    status: str
    amount_in_cents: int
    currency: str
    checksum: str
    raw_payload: dict = field(default_factory=dict)


class PaymentProvider(ABC):
    """Abstract base interface for decoupled payment gateway providers."""

    name: str

    @abstractmethod
    def initiate_payment(self, *, payment, redirect_url: str = "") -> PaymentInitiationResult:
        """Prepare or initiate a payment session for a backend-verified Payment."""

    @abstractmethod
    def verify_webhook(self, *, payload: dict, headers: dict) -> bool:
        """Verify cryptographic authenticity of an incoming webhook notification."""

    @abstractmethod
    def parse_webhook(self, *, payload: dict, headers: dict) -> WebhookEventData:
        """Normalize incoming webhook payload into WebhookEventData."""
