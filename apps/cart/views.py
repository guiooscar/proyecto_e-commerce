from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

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


def _cart_response(cart, status_code=status.HTTP_200_OK):
    # Reload with related variant/product to avoid N+1 queries during serialization
    cart.refresh_from_db()
    response = Response(CartSerializer(cart).data, status=status_code)
    response["X-Cart-ID"] = str(cart.id)
    return response


class CartDetailView(APIView):
    permission_classes = (permissions.AllowAny,)

    def get(self, request):
        cart = get_or_create_cart(
            user=request.user, cart_id=request.headers.get("X-Cart-ID")
        )
        return _cart_response(cart)

    def delete(self, request):
        cart = get_or_create_cart(
            user=request.user, cart_id=request.headers.get("X-Cart-ID")
        )
        clear_cart(cart=cart)
        return _cart_response(cart)


class CartItemCreateView(APIView):
    permission_classes = (permissions.AllowAny,)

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

    def delete(self, request, item_id):
        cart = get_or_create_cart(
            user=request.user, cart_id=request.headers.get("X-Cart-ID")
        )
        try:
            remove_cart_item(cart=cart, item_id=item_id)
        except CartServiceError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)

        return _cart_response(cart)
