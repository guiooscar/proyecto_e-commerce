from django.contrib.auth.models import Group, Permission
from django.core.management.base import BaseCommand

GROUP_PERMISSIONS = {
    "Customer": [],
    "CatalogManager": [
        "catalog.add_category",
        "catalog.change_category",
        "catalog.delete_category",
        "catalog.view_category",
        "catalog.add_product",
        "catalog.change_product",
        "catalog.delete_product",
        "catalog.view_product",
        "catalog.add_productvariant",
        "catalog.change_productvariant",
        "catalog.delete_productvariant",
        "catalog.view_productvariant",
        "catalog.add_productimage",
        "catalog.change_productimage",
        "catalog.delete_productimage",
        "catalog.view_productimage",
        "catalog.add_inventorymovement",
        "catalog.view_inventorymovement",
    ],
    "OrderManager": [
        "orders.view_order",
        "orders.change_order",
        "orders.view_orderstatushistory",
        "orders.add_shipment",
        "orders.change_shipment",
        "orders.view_shipment",
        "orders.add_shipmentevent",
        "orders.view_shipmentevent",
        "orders.view_refundrequest",
        "orders.change_refundrequest",
        "payments.view_payment",
        "catalog.view_inventorymovement",
    ],
    "Admin": [
        "catalog.add_category",
        "catalog.change_category",
        "catalog.delete_category",
        "catalog.view_category",
        "catalog.add_product",
        "catalog.change_product",
        "catalog.delete_product",
        "catalog.view_product",
        "catalog.add_productvariant",
        "catalog.change_productvariant",
        "catalog.delete_productvariant",
        "catalog.view_productvariant",
        "catalog.add_productimage",
        "catalog.change_productimage",
        "catalog.delete_productimage",
        "catalog.view_productimage",
        "catalog.add_inventorymovement",
        "catalog.view_inventorymovement",
        "orders.view_order",
        "orders.change_order",
        "orders.view_orderstatushistory",
        "orders.add_shipment",
        "orders.change_shipment",
        "orders.view_shipment",
        "orders.add_shipmentevent",
        "orders.view_shipmentevent",
        "orders.view_refundrequest",
        "orders.change_refundrequest",
        "payments.view_payment",
        "notifications.view_notificationlog",
        "users.view_user",
        "users.change_user",
    ],
}


class Command(BaseCommand):
    help = "Crea o actualiza los grupos base y sus permisos de Django."

    def handle(self, *args, **options):
        for group_name, perm_codenames in GROUP_PERMISSIONS.items():
            group, created = Group.objects.get_or_create(name=group_name)
            perms = []
            for full_codename in perm_codenames:
                app_label, codename = full_codename.split(".", 1)
                perm = Permission.objects.filter(
                    content_type__app_label=app_label, codename=codename
                ).first()
                if perm:
                    perms.append(perm)
            group.permissions.set(perms)
            status_label = "creado" if created else "actualizado"
            self.stdout.write(
                self.style.SUCCESS(f"Grupo '{group_name}' {status_label} ({len(perms)} permisos).")
            )
