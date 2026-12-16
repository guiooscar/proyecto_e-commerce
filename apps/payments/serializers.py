from rest_framework import serializers

from .models import Payment


class PaymentSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="order.order_number", read_only=True)

    class Meta:
        model = Payment
        fields = (
            "id",
            "order_number",
            "provider",
            "reference",
            "external_id",
            "amount",
            "currency",
            "status",
            "checkout_url",
            "paid_at",
            "created_at",
        )


class InitiatePaymentInputSerializer(serializers.Serializer):
    order_number = serializers.CharField(max_length=32)
    provider = serializers.ChoiceField(
        choices=Payment.Provider.choices, required=False
    )
    redirect_url = serializers.URLField(required=False, allow_blank=True, default="")


class WebhookAckSerializer(serializers.Serializer):
    status = serializers.CharField()
    duplicate = serializers.BooleanField()
    reference = serializers.CharField(allow_null=True)
