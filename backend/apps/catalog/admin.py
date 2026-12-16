from django.contrib import admin

from .models import Category, InventoryMovement, Product, ProductImage, ProductVariant


class ProductVariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 1


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "parent", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name", "slug")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "base_price", "is_active", "created_at")
    list_filter = ("is_active", "category")
    search_fields = ("name", "slug", "description")
    prepopulated_fields = {"slug": ("name",)}
    inlines = (ProductVariantInline, ProductImageInline)


@admin.register(ProductVariant)
class ProductVariantAdmin(admin.ModelAdmin):
    list_display = ("sku", "product", "size", "color", "price", "stock", "is_active")
    list_filter = ("size", "color", "is_active")
    search_fields = ("sku", "product__name", "color")


@admin.register(ProductImage)
class ProductImageAdmin(admin.ModelAdmin):
    list_display = ("product", "variant", "is_primary", "order")
    list_filter = ("is_primary",)
    search_fields = ("product__name", "variant__sku")


@admin.register(InventoryMovement)
class InventoryMovementAdmin(admin.ModelAdmin):
    list_display = (
        "variant",
        "movement_type",
        "quantity_delta",
        "previous_stock",
        "new_stock",
        "reference",
        "created_by",
        "created_at",
    )
    list_filter = ("movement_type", "created_at")
    search_fields = ("variant__sku", "reason", "reference")
    readonly_fields = (
        "variant",
        "movement_type",
        "quantity_delta",
        "previous_stock",
        "new_stock",
        "reason",
        "reference",
        "created_by",
        "created_at",
    )
