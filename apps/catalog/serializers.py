import re
from decimal import Decimal

from rest_framework import serializers

from .models import Category, InventoryMovement, Product, ProductImage, ProductVariant

HEX_COLOR_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ("id", "name", "slug", "parent", "is_active")
        read_only_fields = ("id",)

    def validate_parent(self, value):
        if value and self.instance and value.pk == self.instance.pk:
            raise serializers.ValidationError("Una categoría no puede ser su propia categoría padre.")
        return value


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ("id", "product", "variant", "image_url", "is_primary", "order")
        read_only_fields = ("id",)

    def validate_image_url(self, value):
        if not value.startswith(("https://", "http://")):
            raise serializers.ValidationError("La URL de imagen debe usar HTTP o HTTPS.")
        return value

    def validate(self, attrs):
        product = attrs.get("product", getattr(self.instance, "product", None))
        variant = attrs.get("variant", getattr(self.instance, "variant", None))
        if variant and product and variant.product_id != product.id:
            raise serializers.ValidationError(
                {"variant": "La variante seleccionada no pertenece al producto indicado."}
            )
        return attrs


class ProductVariantSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductVariant
        fields = (
            "id",
            "product",
            "sku",
            "size",
            "color",
            "color_hex",
            "price",
            "stock",
            "is_active",
        )
        read_only_fields = ("id",)

    def validate_sku(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("El SKU no puede estar vacío.")
        return value

    def validate_color(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("El color no puede estar vacío.")
        return value

    def validate_color_hex(self, value):
        if value and not HEX_COLOR_RE.match(value):
            raise serializers.ValidationError(
                "El código hex debe tener el formato #RRGGBB (ej. #1A2B3C)."
            )
        return value

    def validate_price(self, value):
        if value <= Decimal("0.00"):
            raise serializers.ValidationError("El precio debe ser mayor a 0.")
        return value

    def validate_stock(self, value):
        if value < 0:
            raise serializers.ValidationError("El stock no puede ser negativo.")
        return value

    def validate(self, attrs):
        product = attrs.get("product", getattr(self.instance, "product", None))
        size = attrs.get("size", getattr(self.instance, "size", None))
        color = attrs.get("color", getattr(self.instance, "color", None))

        if product and size and color:
            qs = ProductVariant.objects.filter(
                product=product, size=size, color__iexact=color
            )
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError(
                    "Ya existe una variante con esta combinación de producto, talla y color."
                )
        return attrs


class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    variants = ProductVariantSerializer(many=True, read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)

    class Meta:
        model = Product
        fields = (
            "id",
            "category",
            "category_name",
            "name",
            "slug",
            "description",
            "base_price",
            "is_active",
            "variants",
            "images",
            "created_at",
        )
        read_only_fields = ("id", "created_at")

    def validate_base_price(self, value):
        if value <= Decimal("0.00"):
            raise serializers.ValidationError("El precio base debe ser mayor a 0.")
        return value


class InventoryMovementSerializer(serializers.ModelSerializer):
    sku = serializers.CharField(source="variant.sku", read_only=True)
    created_by_email = serializers.EmailField(source="created_by.email", read_only=True)

    class Meta:
        model = InventoryMovement
        fields = (
            "id",
            "variant",
            "sku",
            "movement_type",
            "quantity_delta",
            "previous_stock",
            "new_stock",
            "reason",
            "reference",
            "created_by",
            "created_by_email",
            "created_at",
        )


class InventoryAdjustmentInputSerializer(serializers.Serializer):
    MANUAL_TYPES = (
        (InventoryMovement.MovementType.IN, "Entrada"),
        (InventoryMovement.MovementType.OUT, "Salida"),
        (InventoryMovement.MovementType.ADJUSTMENT, "Ajuste manual"),
    )

    variant_id = serializers.UUIDField()
    movement_type = serializers.ChoiceField(choices=MANUAL_TYPES)
    quantity_delta = serializers.IntegerField()
    reason = serializers.CharField(max_length=255)
    reference = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")

    def validate(self, attrs):
        mtype = attrs["movement_type"]
        delta = attrs["quantity_delta"]
        if delta == 0:
            raise serializers.ValidationError({"quantity_delta": "Debe ser distinto de 0."})
        if mtype == InventoryMovement.MovementType.IN and delta < 0:
            raise serializers.ValidationError(
                {"quantity_delta": "Una entrada debe tener variación positiva."}
            )
        if mtype == InventoryMovement.MovementType.OUT and delta > 0:
            raise serializers.ValidationError(
                {"quantity_delta": "Una salida debe tener variación negativa."}
            )
        if not attrs["reason"].strip():
            raise serializers.ValidationError({"reason": "El motivo es obligatorio."})
        return attrs
