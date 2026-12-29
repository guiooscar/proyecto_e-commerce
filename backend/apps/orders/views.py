from decimal import Decimal

from django.db.models import Sum
from drf_spectacular.utils import extend_schema
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.catalog.models import Category, Product, ProductVariant
from apps.users.permissions import IsInGroup

from .filters import OrderFilter
from .models import Order, ShippingAddress
from .serializers import (
    AdminDashboardStatsSerializer,
    CheckoutInputSerializer,
    OrderCancelInputSerializer,
    OrderSerializer,
    OrderTransitionInputSerializer,
    RefundConfirmInputSerializer,
    RefundRequestSerializer,
    ShipmentEventInputSerializer,
    ShipmentEventSerializer,
    ShipmentSerializer,
    ShipmentUpsertInputSerializer,
    ShippingAddressSerializer,
)
from .services import (
    EmptyCartError,
    InsufficientStockError,
    InvalidOrderTransitionError,
    InvalidShippingAddressError,
    OrderNotFoundError,
    OrderServiceError,
    add_shipment_event,
    cancel_order,
    confirm_order_refund,
    create_order_from_cart,
    transition_order_status,
    upsert_order_shipment,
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
    filterset_class = OrderFilter
    ordering_fields = ("created_at", "total_amount")
    lookup_field = "order_number"

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Order.objects.none()
        return (
            Order.objects.filter(user=self.request.user)
            .select_related("user", "shipment")
            .prefetch_related("items", "status_history", "shipment__events", "refund_requests")
        )

    @extend_schema(request=OrderCancelInputSerializer, responses={200: OrderSerializer})
    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, order_number=None):
        serializer = OrderCancelInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            order = cancel_order(
                order_number=order_number,
                actor=request.user,
                reason=serializer.validated_data["reason"],
                is_admin=False,
            )
        except OrderNotFoundError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except (InvalidOrderTransitionError, OrderServiceError) as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(OrderSerializer(order).data, status=status.HTTP_200_OK)


class AdminOrderViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = (IsInGroup("Admin", "OrderManager"),)
    filterset_class = OrderFilter
    search_fields = ("order_number", "user__email", "shipping_recipient_name")
    ordering_fields = ("created_at", "total_amount", "status")
    lookup_field = "order_number"

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Order.objects.none()
        return (
            Order.objects.select_related("user", "shipment")
            .prefetch_related("items", "status_history", "shipment__events", "refund_requests")
        )

    @extend_schema(request=OrderTransitionInputSerializer, responses={200: OrderSerializer})
    @action(detail=True, methods=["post"], url_path="transition")
    def transition(self, request, order_number=None):
        serializer = OrderTransitionInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            order = transition_order_status(
                order_number=order_number,
                new_status=serializer.validated_data["status"],
                actor=request.user,
                reason=serializer.validated_data.get("reason", ""),
            )
        except OrderNotFoundError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except (InvalidOrderTransitionError, OrderServiceError) as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(OrderSerializer(order).data, status=status.HTTP_200_OK)

    @extend_schema(request=OrderCancelInputSerializer, responses={200: OrderSerializer})
    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, order_number=None):
        serializer = OrderCancelInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            order = cancel_order(
                order_number=order_number,
                actor=request.user,
                reason=serializer.validated_data["reason"],
                is_admin=True,
            )
        except OrderNotFoundError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except (InvalidOrderTransitionError, OrderServiceError) as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(OrderSerializer(order).data, status=status.HTTP_200_OK)

    @extend_schema(request=ShipmentUpsertInputSerializer, responses={200: ShipmentSerializer})
    @action(detail=True, methods=["post"], url_path="shipment")
    def shipment(self, request, order_number=None):
        serializer = ShipmentUpsertInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            shipment_obj = upsert_order_shipment(
                order_number=order_number,
                carrier=serializer.validated_data["carrier"],
                tracking_number=serializer.validated_data.get("tracking_number", ""),
                shipment_status=serializer.validated_data["status"],
                dispatched_at=serializer.validated_data.get("dispatched_at"),
                notes=serializer.validated_data.get("notes", ""),
                actor=request.user,
            )
        except OrderNotFoundError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        return Response(ShipmentSerializer(shipment_obj).data, status=status.HTTP_200_OK)

    @extend_schema(request=ShipmentEventInputSerializer, responses={201: ShipmentEventSerializer})
    @action(detail=True, methods=["post"], url_path="shipment-events")
    def shipment_events(self, request, order_number=None):
        serializer = ShipmentEventInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            event = add_shipment_event(
                order_number=order_number,
                event_status=serializer.validated_data["status"],
                description=serializer.validated_data["description"],
                location=serializer.validated_data.get("location", ""),
                actor=request.user,
            )
        except OrderNotFoundError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except OrderServiceError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(ShipmentEventSerializer(event).data, status=status.HTTP_201_CREATED)

    @extend_schema(request=RefundConfirmInputSerializer, responses={200: RefundRequestSerializer})
    @action(detail=True, methods=["post"], url_path="refund-confirm")
    def refund_confirm(self, request, order_number=None):
        serializer = RefundConfirmInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            refund_req = confirm_order_refund(
                order_number=order_number,
                actor=request.user,
                resolution_notes=serializer.validated_data.get("resolution_notes", ""),
                refund_request_id=serializer.validated_data.get("refund_request_id"),
            )
        except OrderNotFoundError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except (InvalidOrderTransitionError, OrderServiceError) as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(RefundRequestSerializer(refund_req).data, status=status.HTTP_200_OK)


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


class AdminDashboardStatsView(APIView):
    """Métricas agregadas de solo lectura para el dashboard administrativo."""

    permission_classes = (IsInGroup("Admin", "CatalogManager", "OrderManager"),)

    @extend_schema(responses={200: AdminDashboardStatsSerializer})
    def get(self, request):
        user = request.user
        is_admin_or_super = user.is_superuser or user.groups.filter(name="Admin").exists()
        can_catalog = (
            is_admin_or_super
            or user.groups.filter(name="CatalogManager").exists()
            or user.has_perm("catalog.change_product")
        )
        can_orders = is_admin_or_super or user.groups.filter(name="OrderManager").exists()

        payload = {
            "total_products": None,
            "active_products": None,
            "total_categories": None,
            "low_stock_variants": None,
            "total_orders": None,
            "pending_orders": None,
            "paid_orders": None,
            "total_sales": None,
        }

        if can_catalog:
            payload["total_products"] = Product.objects.count()
            payload["active_products"] = Product.objects.filter(is_active=True).count()
            payload["total_categories"] = Category.objects.count()
            payload["low_stock_variants"] = ProductVariant.objects.filter(
                is_active=True, stock__lte=5
            ).count()

        if can_orders:
            paid_sales_statuses = (
                Order.Status.PAID,
                Order.Status.PROCESSING,
                Order.Status.SHIPPED,
                Order.Status.DELIVERED,
            )
            payload["total_orders"] = Order.objects.count()
            payload["pending_orders"] = Order.objects.filter(
                status=Order.Status.PENDING
            ).count()
            payload["paid_orders"] = Order.objects.filter(
                status=Order.Status.PAID
            ).count()
            total_sales = Order.objects.filter(
                status__in=paid_sales_statuses
            ).aggregate(total=Sum("total_amount"))["total"]
            payload["total_sales"] = total_sales or Decimal("0.00")

        serializer = AdminDashboardStatsSerializer(payload)
        return Response(serializer.data, status=status.HTTP_200_OK)
