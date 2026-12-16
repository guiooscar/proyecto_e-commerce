import os

from django.core.exceptions import ImproperlyConfigured

from . import base as _base

globals().update(
    {name: getattr(_base, name) for name in dir(_base) if name.isupper()}
)

DEBUG = False
ALLOW_FAKE_PAYMENT_PROVIDER = False
CORS_ALLOW_ALL_ORIGINS = False

_env_secret = os.getenv("SECRET_KEY", "")
if not _env_secret or len(_env_secret) < 50:
    raise ImproperlyConfigured(
        "En producción SECRET_KEY debe configurarse por variable de entorno con al menos 50 caracteres."
    )
SECRET_KEY = _env_secret

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = os.getenv("SECURE_SSL_REDIRECT", "True").lower() == "true"
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"

SECURE_HSTS_SECONDS = int(os.getenv("SECURE_HSTS_SECONDS", "31536000"))
SECURE_HSTS_INCLUDE_SUBDOMAINS = (
    os.getenv("SECURE_HSTS_INCLUDE_SUBDOMAINS", "True").lower() == "true"
)
SECURE_HSTS_PRELOAD = os.getenv("SECURE_HSTS_PRELOAD", "True").lower() == "true"

CSRF_TRUSTED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CSRF_TRUSTED_ORIGINS", "").split(",")
    if origin.strip()
]
