from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import AdminOrderViewSet, CheckoutView, OrderViewSet, ShippingAddressViewSet

router = DefaultRouter()
router.register("addresses", ShippingAddressViewSet, basename="shipping-address")
router.register("admin", AdminOrderViewSet, basename="admin-order")
router.register("", OrderViewSet, basename="order")

urlpatterns = [
    path("checkout/", CheckoutView.as_view(), name="order-checkout"),
    path("", include(router.urls)),
]
