import logging

from drf_spectacular.utils import OpenApiTypes, extend_schema
from rest_framework import permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

logger = logging.getLogger(__name__)

from .models import Payment
from .serializers import (
    InitiatePaymentInputSerializer,
    PaymentSerializer,
    WebhookAckSerializer,
)
from .services import (
    InvalidWebhookSignatureError,
    OrderNotPayableError,
    PaymentMismatchError,
    PaymentNotFoundError,
    PaymentServiceError,
    initiate_order_payment,
    process_payment_webhook,
)


class PaymentViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PaymentSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Payment.objects.none()
        return Payment.objects.filter(order__user=self.request.user).select_related("order")


class InitiatePaymentView(APIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = InitiatePaymentInputSerializer

    @extend_schema(request=InitiatePaymentInputSerializer, responses={201: PaymentSerializer})
    def post(self, request):
        serializer = InitiatePaymentInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            payment = initiate_order_payment(
                user=request.user,
                order_number=serializer.validated_data["order_number"],
                provider_name=serializer.validated_data.get("provider"),
                redirect_url=serializer.validated_data.get("redirect_url", ""),
            )
        except OrderNotPayableError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except PaymentServiceError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(PaymentSerializer(payment).data, status=status.HTTP_201_CREATED)


class PaymentWebhookView(APIView):
    permission_classes = (permissions.AllowAny,)
    authentication_classes = ()
    serializer_class = WebhookAckSerializer

    @extend_schema(request=OpenApiTypes.OBJECT, responses={200: WebhookAckSerializer})
    def post(self, request, provider):
        payload = request.data if isinstance(request.data, dict) else {}
        try:
            payment, processed_now = process_payment_webhook(
                provider_name=provider,
                payload=payload,
                headers=dict(request.headers),
            )
        except InvalidWebhookSignatureError as exc:
            logger.warning("Webhook rechazado por firma inválida (provider=%s)", provider)
            return Response({"detail": str(exc)}, status=status.HTTP_401_UNAUTHORIZED)
        except PaymentNotFoundError as exc:
            logger.warning("Webhook referencia desconocida (provider=%s)", provider)
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except (PaymentMismatchError, PaymentServiceError) as exc:
            logger.warning("Webhook rechazado por inconsistencia (provider=%s): %s", provider, exc)
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(
            {
                "status": "processed" if processed_now else "already_processed",
                "duplicate": not processed_now,
                "reference": payment.reference if payment else None,
            },
            status=status.HTTP_200_OK,
        )
