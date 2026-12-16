from django.contrib import admin

from .models import Payment, PaymentWebhookEvent


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("reference", "order", "provider", "amount", "currency", "status", "paid_at")
    list_filter = ("provider", "status", "currency")
    search_fields = ("reference", "external_id", "order__order_number")
    readonly_fields = ("reference", "external_id", "paid_at", "created_at", "updated_at")


@admin.register(PaymentWebhookEvent)
class PaymentWebhookEventAdmin(admin.ModelAdmin):
    list_display = ("provider", "event_id", "event_type", "payment", "processed_at")
    list_filter = ("provider", "event_type")
    search_fields = ("event_id", "payment__reference")
    readonly_fields = ("processed_at",)
