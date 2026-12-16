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
