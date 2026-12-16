from drf_spectacular.utils import extend_schema
from rest_framework import status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.users.permissions import DjangoModelPermissionsOrAnonReadOnly, IsInGroup

from .filters import ProductFilter
from .models import Category, InventoryMovement, Product, ProductImage, ProductVariant
from .serializers import (
    CategorySerializer,
    InventoryAdjustmentInputSerializer,
    InventoryMovementSerializer,
    ProductImageSerializer,
    ProductSerializer,
    ProductVariantSerializer,
)
from .services import InsufficientStockError, InventoryError, adjust_variant_stock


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


class InventoryMovementViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = InventoryMovementSerializer
    permission_classes = (IsInGroup("Admin", "CatalogManager"),)
    filterset_fields = ("variant", "movement_type", "reference")
    search_fields = ("variant__sku", "reason", "reference")
    ordering_fields = ("created_at",)

    def get_queryset(self):
        return InventoryMovement.objects.select_related("variant", "created_by")


class InventoryAdjustView(APIView):
    permission_classes = (IsInGroup("Admin", "CatalogManager"),)
    serializer_class = InventoryAdjustmentInputSerializer

    @extend_schema(
        request=InventoryAdjustmentInputSerializer,
        responses={201: InventoryMovementSerializer},
    )
    def post(self, request):
        serializer = InventoryAdjustmentInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            movement = adjust_variant_stock(
                variant_id=serializer.validated_data["variant_id"],
                movement_type=serializer.validated_data["movement_type"],
                quantity_delta=serializer.validated_data["quantity_delta"],
                reason=serializer.validated_data["reason"],
                reference=serializer.validated_data.get("reference", ""),
                user=request.user,
            )
        except (InsufficientStockError, InventoryError) as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(InventoryMovementSerializer(movement).data, status=status.HTTP_201_CREATED)
