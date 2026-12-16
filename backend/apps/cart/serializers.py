from decimal import Decimal

from rest_framework import serializers

from .models import Cart, CartItem


class CartItemSerializer(serializers.ModelSerializer):
    variant_id = serializers.UUIDField(source="variant.id", read_only=True)
    product_name = serializers.CharField(source="variant.product.name", read_only=True)
    product_slug = serializers.CharField(source="variant.product.slug", read_only=True)
    sku = serializers.CharField(source="variant.sku", read_only=True)
    size = serializers.CharField(source="variant.size", read_only=True)
    color = serializers.CharField(source="variant.color", read_only=True)
    image_url = serializers.SerializerMethodField()
    unit_price = serializers.DecimalField(
        source="variant.price", max_digits=10, decimal_places=2, read_only=True
    )
    subtotal = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = CartItem
        fields = (
            "id",
            "variant_id",
            "product_name",
            "product_slug",
            "sku",
            "size",
            "color",
            "image_url",
            "unit_price",
            "quantity",
            "subtotal",
        )

    def get_image_url(self, obj) -> str | None:
        variant_images = list(obj.variant.images.all())
        if variant_images:
            primary = next((img for img in variant_images if img.is_primary), variant_images[0])
            return primary.image_url

        product_images = list(obj.variant.product.images.all())
        if product_images:
            primary = next((img for img in product_images if img.is_primary), product_images[0])
            return primary.image_url
        return None


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    total_items = serializers.SerializerMethodField()
    total_amount = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ("id", "items", "total_items", "total_amount", "updated_at")

    def get_total_items(self, obj) -> int:
        return sum(item.quantity for item in obj.items.all())

    def get_total_amount(self, obj) -> str:
        total = sum((item.subtotal for item in obj.items.all()), Decimal("0.00"))
        return str(total.quantize(Decimal("0.01")))


class AddCartItemInputSerializer(serializers.Serializer):
    variant_id = serializers.UUIDField()
    quantity = serializers.IntegerField(min_value=1, default=1)


class UpdateCartItemInputSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=0)
