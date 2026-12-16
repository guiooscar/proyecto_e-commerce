import django_filters

from .models import Product


class ProductFilter(django_filters.FilterSet):
    category = django_filters.CharFilter(field_name="category__slug", lookup_expr="iexact")
    size = django_filters.CharFilter(field_name="variants__size", lookup_expr="iexact")
    color = django_filters.CharFilter(field_name="variants__color", lookup_expr="icontains")
    min_price = django_filters.NumberFilter(field_name="variants__price", lookup_expr="gte")
    max_price = django_filters.NumberFilter(field_name="variants__price", lookup_expr="lte")

    class Meta:
        model = Product
        fields = ("category", "size", "color", "min_price", "max_price")
