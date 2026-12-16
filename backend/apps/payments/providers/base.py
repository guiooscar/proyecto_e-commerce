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
    """Interfaz base abstracta para proveedores de pasarela de pago desacoplados."""

    name: str

    @abstractmethod
    def initiate_payment(self, *, payment, redirect_url: str = "") -> PaymentInitiationResult:
        """Prepara o inicia una sesión de pago para un Payment verificado en backend."""

    @abstractmethod
    def verify_webhook(self, *, payload: dict, headers: dict) -> bool:
        """Verifica la autenticidad criptográfica de una notificación webhook entrante."""

    @abstractmethod
    def parse_webhook(self, *, payload: dict, headers: dict) -> WebhookEventData:
        """Normaliza el payload del webhook entrante en WebhookEventData."""
