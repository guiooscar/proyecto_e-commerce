from django.contrib import admin

from .models import Order, OrderItem, ShippingAddress


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = (
        "variant",
        "product_name",
        "sku",
        "size",
        "color",
        "unit_price",
        "quantity",
        "subtotal",
    )


@admin.register(ShippingAddress)
class ShippingAddressAdmin(admin.ModelAdmin):
    list_display = ("recipient_name", "user", "city", "country", "is_default")
    list_filter = ("country", "is_default")
    search_fields = ("recipient_name", "user__email", "city", "street_address")


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("order_number", "user", "status", "total_amount", "created_at")
    list_filter = ("status", "created_at")
    search_fields = ("order_number", "user__email", "shipping_recipient_name")
    readonly_fields = ("order_number", "subtotal", "total_amount", "created_at", "updated_at")
    inlines = (OrderItemInline,)
