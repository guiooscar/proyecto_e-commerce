from rest_framework import serializers

from .models import Order, OrderItem, ShippingAddress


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


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = (
            "id",
            "order_number",
            "status",
            "shipping_recipient_name",
            "shipping_phone",
            "shipping_street_address",
            "shipping_city",
            "shipping_state",
            "shipping_postal_code",
            "shipping_country",
            "subtotal",
            "shipping_cost",
            "total_amount",
            "notes",
            "items",
            "created_at",
        )


class CheckoutInputSerializer(serializers.Serializer):
    shipping_address_id = serializers.UUIDField()
    notes = serializers.CharField(required=False, allow_blank=True, default="")
