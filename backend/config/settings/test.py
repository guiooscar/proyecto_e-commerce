from . import base as _base

globals().update(
    {name: getattr(_base, name) for name in dir(_base) if name.isupper()}
)

DEBUG = False

# Usar SQLite en memoria para pruebas automatizadas rápidas cuando no hay demonio de MySQL activo
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": ":memory:",
    }
}

PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.MD5PasswordHasher",
]

ALLOW_FAKE_PAYMENT_PROVIDER = True
REST_FRAMEWORK = {
    **_base.REST_FRAMEWORK,
    "DEFAULT_THROTTLE_RATES": {
        "anon": "1000/minute",
        "user": "1000/minute",
        "auth": "1000/minute",
    },
}

# Secretos aislados de prueba para proveedores de pago
WOMPI_PUBLIC_KEY = "pub_test_wompi_key"
WOMPI_PRIVATE_KEY = "prv_test_wompi_key"
WOMPI_INTEGRITY_SECRET = "test_integrity_secret"
WOMPI_EVENTS_SECRET = "test_events_secret"
FAKE_PAYMENT_WEBHOOK_SECRET = "test_fake_webhook_secret"
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
