from django.contrib import admin

from .models import (
    Order,
    OrderItem,
    OrderStatusHistory,
    RefundRequest,
    Shipment,
    ShipmentEvent,
    ShippingAddress,
)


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


class OrderStatusHistoryInline(admin.TabularInline):
    model = OrderStatusHistory
    extra = 0
    readonly_fields = ("previous_status", "new_status", "changed_by", "reason", "created_at")


class ShipmentEventInline(admin.TabularInline):
    model = ShipmentEvent
    extra = 0
    readonly_fields = ("created_by", "created_at")


@admin.register(ShippingAddress)
class ShippingAddressAdmin(admin.ModelAdmin):
    list_display = ("recipient_name", "user", "city", "country", "is_default")
    list_filter = ("country", "is_default")
    search_fields = ("recipient_name", "user__email", "city", "street_address")


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("order_number", "user", "status", "total_amount", "stock_restored", "created_at")
    list_filter = ("status", "stock_restored", "created_at")
    search_fields = ("order_number", "user__email", "shipping_recipient_name")
    readonly_fields = (
        "order_number",
        "subtotal",
        "total_amount",
        "stock_restored",
        "created_at",
        "updated_at",
    )
    inlines = (OrderItemInline, OrderStatusHistoryInline)


@admin.register(Shipment)
class ShipmentAdmin(admin.ModelAdmin):
    list_display = ("order", "carrier", "tracking_number", "status", "dispatched_at", "delivered_at")
    list_filter = ("status", "carrier")
    search_fields = ("order__order_number", "tracking_number", "carrier")
    inlines = (ShipmentEventInline,)


@admin.register(RefundRequest)
class RefundRequestAdmin(admin.ModelAdmin):
    list_display = ("order", "amount", "status", "requested_by", "processed_by", "created_at")
    list_filter = ("status", "created_at")
    search_fields = ("order__order_number", "reason")
