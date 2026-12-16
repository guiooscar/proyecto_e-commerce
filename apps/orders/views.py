from drf_spectacular.utils import extend_schema
from rest_framework import permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Order, ShippingAddress
from .serializers import CheckoutInputSerializer, OrderSerializer, ShippingAddressSerializer
from .services import (
    EmptyCartError,
    InsufficientStockError,
    InvalidShippingAddressError,
    OrderServiceError,
    create_order_from_cart,
)


class ShippingAddressViewSet(viewsets.ModelViewSet):
    serializer_class = ShippingAddressSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return ShippingAddress.objects.none()
        return ShippingAddress.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class OrderViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = (permissions.IsAuthenticated,)
    lookup_field = "order_number"

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Order.objects.none()
        return Order.objects.filter(user=self.request.user).prefetch_related("items")


class CheckoutView(APIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = CheckoutInputSerializer

    @extend_schema(request=CheckoutInputSerializer, responses={201: OrderSerializer})
    def post(self, request):
        serializer = CheckoutInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            order = create_order_from_cart(
                user=request.user,
                shipping_address_id=serializer.validated_data["shipping_address_id"],
                notes=serializer.validated_data.get("notes", ""),
            )
        except InvalidShippingAddressError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except (EmptyCartError, InsufficientStockError, OrderServiceError) as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)
