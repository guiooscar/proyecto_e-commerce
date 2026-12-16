from django.contrib import admin

from .models import NotificationLog


@admin.register(NotificationLog)
class NotificationLogAdmin(admin.ModelAdmin):
    list_display = ("order", "event_type", "recipient_email", "status", "sent_at", "created_at")
    list_filter = ("event_type", "status")
    search_fields = ("order__order_number", "recipient_email", "subject")
    readonly_fields = ("created_at", "sent_at")
