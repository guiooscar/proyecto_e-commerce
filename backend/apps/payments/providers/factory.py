from django.conf import settings

from .base import PaymentProvider
from .fake import FakePaymentProvider
from .wompi import WompiProvider


class UnsupportedProviderError(ValueError):
    """Se lanza cuando se solicita un proveedor de pagos desconocido."""


PROVIDERS: dict[str, type[PaymentProvider]] = {
    WompiProvider.name: WompiProvider,
    FakePaymentProvider.name: FakePaymentProvider,
}


def get_payment_provider(provider_name: str | None = None) -> PaymentProvider:
    name = (provider_name or getattr(settings, "PAYMENT_PROVIDER", "wompi")).lower().strip()
    if name == FakePaymentProvider.name and not getattr(
        settings, "ALLOW_FAKE_PAYMENT_PROVIDER", False
    ):
        raise UnsupportedProviderError(
            "El proveedor simulado está deshabilitado en este entorno."
        )
    provider_cls = PROVIDERS.get(name)
    if not provider_cls:
        raise UnsupportedProviderError(f"Proveedor de pagos no soportado: '{name}'.")
    return provider_cls()
