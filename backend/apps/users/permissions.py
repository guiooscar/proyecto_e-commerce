from rest_framework import permissions


class DjangoModelPermissionsOrAnonReadOnly(permissions.DjangoModelPermissionsOrAnonReadOnly):
    """
    Allows unauthenticated/authenticated read-only access (GET, HEAD, OPTIONS),
    and enforces Django model permissions (via Groups/user_permissions) for writes.
    """

    perms_map = {
        "GET": [],
        "OPTIONS": [],
        "HEAD": [],
        "POST": ["%(app_label)s.add_%(model_name)s"],
        "PUT": ["%(app_label)s.change_%(model_name)s"],
        "PATCH": ["%(app_label)s.change_%(model_name)s"],
        "DELETE": ["%(app_label)s.delete_%(model_name)s"],
    }


class HasDjangoPermission(permissions.BasePermission):
    """Reusable permission class checking a specific Django permission codename."""

    def __init__(self, perm_codename: str):
        self.perm_codename = perm_codename

    def __call__(self):
        return self

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.has_perm(self.perm_codename)
        )


class IsInGroup(permissions.BasePermission):
    """Reusable permission class checking membership in one of the allowed Django Groups."""

    def __init__(self, *group_names: str):
        self.group_names = set(group_names)

    def __call__(self):
        return self

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        return request.user.groups.filter(name__in=self.group_names).exists()
