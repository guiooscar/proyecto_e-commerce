import re

from rest_framework import serializers

from .models import (
    Order,
    OrderItem,
    OrderStatusHistory,
    RefundRequest,
    Shipment,
    ShipmentEvent,
    ShippingAddress,
)

PHONE_RE = re.compile(r"^[+\d\s()-]{7,30}$")


class ShippingAddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShippingAddress
        fields = (
            "id",
            "recipient_name",
            "phone",
            "street_address",
            "city",
            "state",
            "postal_code",
            "country",
            "is_default",
            "created_at",
        )
        read_only_fields = ("id", "created_at")

    def validate_recipient_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("El nombre del destinatario es obligatorio.")
        return value

    def validate_phone(self, value):
        value = value.strip()
        if not PHONE_RE.match(value):
            raise serializers.ValidationError("El número de teléfono no tiene un formato válido.")
        return value

    def validate_street_address(self, value):
        value = value.strip()
        if len(value) < 5:
            raise serializers.ValidationError("La dirección debe ser más específica.")
        return value

    def validate_city(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("La ciudad es obligatoria.")
        return value


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = (
            "id",
            "variant",
            "product_name",
            "sku",
            "size",
            "color",
            "unit_price",
            "quantity",
            "subtotal",
        )


class OrderStatusHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderStatusHistory
        fields = ("id", "previous_status", "new_status", "reason", "created_at")


class ShipmentEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShipmentEvent
        fields = ("id", "status", "description", "location", "occurred_at")


class ShipmentSerializer(serializers.ModelSerializer):
    events = ShipmentEventSerializer(many=True, read_only=True)

    class Meta:
        model = Shipment
        fields = (
            "id",
            "carrier",
            "tracking_number",
            "status",
            "dispatched_at",
            "delivered_at",
            "notes",
            "events",
        )


class RefundRequestSerializer(serializers.ModelSerializer):
    payment_reference = serializers.CharField(
        source="payment.reference", read_only=True, allow_null=True
    )

    class Meta:
        model = RefundRequest
        fields = (
            "id",
            "payment",
            "payment_reference",
            "reason",
            "amount",
            "status",
            "resolution_notes",
            "processed_at",
            "created_at",
        )


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    status_history = OrderStatusHistorySerializer(many=True, read_only=True)
    shipment = ShipmentSerializer(read_only=True)
    refund_requests = RefundRequestSerializer(many=True, read_only=True)
    customer_email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = Order
        fields = (
            "id",
            "order_number",
            "customer_email",
            "status",
            "shipping_recipient_name",
            "shipping_phone",
            "shipping_street_address",
            "shipping_city",
            "shipping_state",
            "shipping_postal_code",
            "shipping_country",
            "subtotal",
            "discount_amount",
            "shipping_cost",
            "total_amount",
            "notes",
            "items",
            "status_history",
            "shipment",
            "refund_requests",
            "created_at",
            "updated_at",
        )


class CheckoutInputSerializer(serializers.Serializer):
    shipping_address_id = serializers.UUIDField()
    notes = serializers.CharField(required=False, allow_blank=True, default="")


class OrderCancelInputSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500)


class OrderTransitionInputSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.Status.choices)
    reason = serializers.CharField(required=False, allow_blank=True, default="", max_length=255)


class ShipmentUpsertInputSerializer(serializers.Serializer):
    carrier = serializers.CharField(max_length=120)
    tracking_number = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    status = serializers.ChoiceField(
        choices=Shipment.Status.choices, default=Shipment.Status.DISPATCHED
    )
    dispatched_at = serializers.DateTimeField(required=False, allow_null=True)
    notes = serializers.CharField(required=False, allow_blank=True, default="")


class ShipmentEventInputSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Shipment.Status.choices)
    description = serializers.CharField(max_length=255)
    location = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")


class RefundConfirmInputSerializer(serializers.Serializer):
    refund_request_id = serializers.UUIDField(required=False, allow_null=True)
    resolution_notes = serializers.CharField(required=False, allow_blank=True, default="")


class AdminDashboardStatsSerializer(serializers.Serializer):
    total_products = serializers.IntegerField(allow_null=True)
    active_products = serializers.IntegerField(allow_null=True)
    total_categories = serializers.IntegerField(allow_null=True)
    low_stock_variants = serializers.IntegerField(allow_null=True)
    total_orders = serializers.IntegerField(allow_null=True)
    pending_orders = serializers.IntegerField(allow_null=True)
    paid_orders = serializers.IntegerField(allow_null=True)
    total_sales = serializers.DecimalField(max_digits=14, decimal_places=2, allow_null=True)
