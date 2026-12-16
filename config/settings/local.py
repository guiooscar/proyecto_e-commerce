from . import base as _base

globals().update(
    {name: getattr(_base, name) for name in dir(_base) if name.isupper()}
)

DEBUG = True
ALLOW_FAKE_PAYMENT_PROVIDER = True

if not _base.CORS_ALLOWED_ORIGINS:
    CORS_ALLOWED_ORIGINS = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
