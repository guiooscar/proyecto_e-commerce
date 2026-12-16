from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    CategoryViewSet,
    InventoryAdjustView,
    InventoryMovementViewSet,
    ProductImageViewSet,
    ProductVariantViewSet,
    ProductViewSet,
)

router = DefaultRouter()
router.register("categories", CategoryViewSet, basename="category")
router.register("products", ProductViewSet, basename="product")
router.register("variants", ProductVariantViewSet, basename="variant")
router.register("images", ProductImageViewSet, basename="image")
router.register("inventory/movements", InventoryMovementViewSet, basename="inventory-movement")

urlpatterns = [
    path("inventory/adjust/", InventoryAdjustView.as_view(), name="inventory-adjust"),
    path("", include(router.urls)),
]
