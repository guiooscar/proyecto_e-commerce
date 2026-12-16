from rest_framework import permissions


class DjangoModelPermissionsOrAnonReadOnly(permissions.DjangoModelPermissionsOrAnonReadOnly):
    """
    Permite acceso de solo lectura (GET, HEAD, OPTIONS) autenticado o anónimo,
    y exige permisos de modelo de Django (mediante grupos o permisos de usuario) para escritura.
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
    """Clase de permiso reutilizable que verifica un codename de permiso específico en Django."""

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
    """Clase de permiso reutilizable que verifica pertenencia a alguno de los grupos de Django permitidos."""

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
