from rest_framework import viewsets

from apps.users.permissions import DjangoModelPermissionsOrAnonReadOnly

from .filters import ProductFilter
from .models import Category, Product, ProductVariant
from .serializers import CategorySerializer, ProductSerializer, ProductVariantSerializer


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.filter(is_active=True)
    serializer_class = CategorySerializer
    permission_classes = (DjangoModelPermissionsOrAnonReadOnly,)
    lookup_field = "slug"


class ProductViewSet(viewsets.ModelViewSet):
    queryset = (
        Product.objects.filter(is_active=True)
        .select_related("category")
        .prefetch_related("variants", "images")
        .distinct()
    )
    serializer_class = ProductSerializer
    permission_classes = (DjangoModelPermissionsOrAnonReadOnly,)
    filterset_class = ProductFilter
    search_fields = ("name", "description", "variants__sku")
    ordering_fields = ("base_price", "created_at", "name")
    lookup_field = "slug"


class ProductVariantViewSet(viewsets.ModelViewSet):
    queryset = ProductVariant.objects.filter(is_active=True).select_related("product")
    serializer_class = ProductVariantSerializer
    permission_classes = (DjangoModelPermissionsOrAnonReadOnly,)
