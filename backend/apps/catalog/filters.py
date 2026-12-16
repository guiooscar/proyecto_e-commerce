import django_filters
from django.db.models import Q

from .models import Product


class ProductFilter(django_filters.FilterSet):
    category = django_filters.CharFilter(method="filter_category")
    size = django_filters.CharFilter(field_name="variants__size", lookup_expr="iexact")
    color = django_filters.CharFilter(field_name="variants__color", lookup_expr="icontains")
    min_price = django_filters.NumberFilter(field_name="variants__price", lookup_expr="gte")
    max_price = django_filters.NumberFilter(field_name="variants__price", lookup_expr="lte")
    in_stock = django_filters.BooleanFilter(method="filter_in_stock")
    is_active = django_filters.BooleanFilter(field_name="is_active")

    class Meta:
        model = Product
        fields = ("category", "size", "color", "min_price", "max_price", "in_stock", "is_active")

    def filter_category(self, queryset, name, value):
        return queryset.filter(
            Q(category__slug__iexact=value) | Q(category__parent__slug__iexact=value)
        )

    def filter_in_stock(self, queryset, name, value):
        if value is True:
            return queryset.filter(variants__stock__gt=0, variants__is_active=True)
        if value is False:
            return queryset.exclude(variants__stock__gt=0, variants__is_active=True)
        return queryset
