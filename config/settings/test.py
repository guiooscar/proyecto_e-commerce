from .base import *  # noqa: F401, F403

DEBUG = False

# Use in-memory SQLite for fast automated tests when no MySQL daemon is running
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
    **REST_FRAMEWORK,  # noqa: F405
    "DEFAULT_THROTTLE_RATES": {
        "anon": "1000/minute",
        "user": "1000/minute",
        "auth": "1000/minute",
    },
}

# Isolated test secrets for payment providers
WOMPI_PUBLIC_KEY = "pub_test_wompi_key"
WOMPI_PRIVATE_KEY = "prv_test_wompi_key"
WOMPI_INTEGRITY_SECRET = "test_integrity_secret"
WOMPI_EVENTS_SECRET = "test_events_secret"
FAKE_PAYMENT_WEBHOOK_SECRET = "test_fake_webhook_secret"
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
