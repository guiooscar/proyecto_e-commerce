from .base import *  # noqa: F401, F403

DEBUG = True
ALLOW_FAKE_PAYMENT_PROVIDER = True

if not CORS_ALLOWED_ORIGINS:  # noqa: F405
    CORS_ALLOWED_ORIGINS = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
