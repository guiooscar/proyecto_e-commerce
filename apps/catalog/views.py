from rest_framework import viewsets

from apps.users.permissions import DjangoModelPermissionsOrAnonReadOnly

from .filters import ProductFilter
from .models import Category, Product, ProductImage, ProductVariant
from .serializers import (
    CategorySerializer,
    ProductImageSerializer,
    ProductSerializer,
    ProductVariantSerializer,
)


def _can_manage_catalog(user) -> bool:
    if not user or not user.is_authenticated:
        return False
    return user.is_superuser or user.has_perm("catalog.change_product")


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = (DjangoModelPermissionsOrAnonReadOnly,)
    search_fields = ("name", "slug")
    ordering_fields = ("name", "created_at")
    lookup_field = "slug"

    def get_queryset(self):
        qs = Category.objects.all()
        if not _can_manage_catalog(self.request.user):
            qs = qs.filter(is_active=True)
        return qs


class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer
    permission_classes = (DjangoModelPermissionsOrAnonReadOnly,)
    filterset_class = ProductFilter
    search_fields = ("name", "description", "variants__sku")
    ordering_fields = ("base_price", "created_at", "name")
    lookup_field = "slug"

    def get_queryset(self):
        qs = (
            Product.objects.select_related("category")
            .prefetch_related("variants", "images")
            .distinct()
        )
        if not _can_manage_catalog(self.request.user):
            qs = qs.filter(is_active=True)
        return qs


class ProductVariantViewSet(viewsets.ModelViewSet):
    serializer_class = ProductVariantSerializer
    permission_classes = (DjangoModelPermissionsOrAnonReadOnly,)
    filterset_fields = ("product", "size", "color", "is_active")
    search_fields = ("sku", "color", "product__name")
    ordering_fields = ("price", "stock", "created_at")

    def get_queryset(self):
        qs = ProductVariant.objects.select_related("product")
        if not _can_manage_catalog(self.request.user):
            qs = qs.filter(is_active=True, product__is_active=True)
        return qs


class ProductImageViewSet(viewsets.ModelViewSet):
    serializer_class = ProductImageSerializer
    permission_classes = (DjangoModelPermissionsOrAnonReadOnly,)
    filterset_fields = ("product", "variant", "is_primary")
    ordering_fields = ("order", "is_primary")

    def get_queryset(self):
        qs = ProductImage.objects.select_related("product", "variant")
        if not _can_manage_catalog(self.request.user):
            qs = qs.filter(product__is_active=True)
        return qs
