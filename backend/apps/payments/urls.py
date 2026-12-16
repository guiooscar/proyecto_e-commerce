from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import InitiatePaymentView, PaymentViewSet, PaymentWebhookView

router = DefaultRouter()
router.register("", PaymentViewSet, basename="payment")

urlpatterns = [
    path("initiate/", InitiatePaymentView.as_view(), name="payment-initiate"),
    path("webhooks/<str:provider>/", PaymentWebhookView.as_view(), name="payment-webhook"),
    path("", include(router.urls)),
]
