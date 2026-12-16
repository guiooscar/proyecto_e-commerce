from drf_spectacular.utils import OpenApiParameter, OpenApiTypes, extend_schema
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Cart
from .serializers import (
    AddCartItemInputSerializer,
    CartSerializer,
    UpdateCartItemInputSerializer,
)
from .services import (
    CartServiceError,
    VariantNotAvailableError,
    add_item_to_cart,
    clear_cart,
    get_or_create_cart,
    remove_cart_item,
    update_cart_item,
)

CART_ID_HEADER = OpenApiParameter(
    name="X-Cart-ID",
    type=OpenApiTypes.UUID,
    location=OpenApiParameter.HEADER,
    required=False,
    description="Identificador UUID del carrito anónimo.",
)


def _cart_response(cart, status_code=status.HTTP_200_OK):
    cart = Cart.objects.prefetch_related(
        "items__variant__product__images",
        "items__variant__images",
    ).get(pk=cart.pk)
    response = Response(CartSerializer(cart).data, status=status_code)
    response["X-Cart-ID"] = str(cart.id)
    return response


class CartDetailView(APIView):
    permission_classes = (permissions.AllowAny,)
    serializer_class = CartSerializer

    @extend_schema(parameters=[CART_ID_HEADER], responses={200: CartSerializer})
    def get(self, request):
        cart = get_or_create_cart(
            user=request.user, cart_id=request.headers.get("X-Cart-ID")
        )
        return _cart_response(cart)

    @extend_schema(parameters=[CART_ID_HEADER], responses={200: CartSerializer})
    def delete(self, request):
        cart = get_or_create_cart(
            user=request.user, cart_id=request.headers.get("X-Cart-ID")
        )
        clear_cart(cart=cart)
        return _cart_response(cart)


class CartItemCreateView(APIView):
    permission_classes = (permissions.AllowAny,)
    serializer_class = AddCartItemInputSerializer

    @extend_schema(
        parameters=[CART_ID_HEADER],
        request=AddCartItemInputSerializer,
        responses={201: CartSerializer},
    )
    def post(self, request):
        serializer = AddCartItemInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        cart = get_or_create_cart(
            user=request.user, cart_id=request.headers.get("X-Cart-ID")
        )
        try:
            add_item_to_cart(
                cart=cart,
                variant_id=serializer.validated_data["variant_id"],
                quantity=serializer.validated_data["quantity"],
            )
        except VariantNotAvailableError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except CartServiceError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return _cart_response(cart, status_code=status.HTTP_201_CREATED)


class CartItemDetailView(APIView):
    permission_classes = (permissions.AllowAny,)
    serializer_class = UpdateCartItemInputSerializer

    @extend_schema(
        parameters=[CART_ID_HEADER],
        request=UpdateCartItemInputSerializer,
        responses={200: CartSerializer},
    )
    def patch(self, request, item_id):
        serializer = UpdateCartItemInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        cart = get_or_create_cart(
            user=request.user, cart_id=request.headers.get("X-Cart-ID")
        )
        try:
            update_cart_item(
                cart=cart,
                item_id=item_id,
                quantity=serializer.validated_data["quantity"],
            )
        except CartServiceError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return _cart_response(cart)

    @extend_schema(
        parameters=[CART_ID_HEADER],
        request=None,
        responses={200: CartSerializer},
    )
    def delete(self, request, item_id):
        cart = get_or_create_cart(
            user=request.user, cart_id=request.headers.get("X-Cart-ID")
        )
        try:
            remove_cart_item(cart=cart, item_id=item_id)
        except CartServiceError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)

        return _cart_response(cart)
