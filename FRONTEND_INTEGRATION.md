# Guía de Integración Frontend (React <-> Django REST Framework)

Documento técnico basado en la implementación real del backend (`Django 5.1` + `DRF 3.15` + `SimpleJWT` + `MySQL 8.0`).

---

## 1. URL Base, CORS y Conexión con Vite/React

- **URL base local**: `http://127.0.0.1:8000` (o `http://localhost:8000`)
- **Swagger UI**: `GET /api/docs/`
- **Esquema OpenAPI 3**: `GET /api/schema/`

### Configuración CORS aplicada en el backend
- Paquete: `django-cors-headers` (`CorsMiddleware` ubicado justo después de `SecurityMiddleware`).
- **Desarrollo (`config.settings.local`)**: orígenes permitidos por defecto `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:3000`, `http://127.0.0.1:3000` (sobrescribibles vía `CORS_ALLOWED_ORIGINS`).
- **Producción (`config.settings.production`)**: `CORS_ALLOW_ALL_ORIGINS = False`; solo orígenes explícitos en `CORS_ALLOWED_ORIGINS`.
- **Encabezados permitidos**: encabezados estándar + `x-cart-id` (`Authorization`, `Content-Type`, `X-Cart-ID`).
- **Encabezados expuestos**: `X-Cart-ID` (`Access-Control-Expose-Headers: X-Cart-ID`), permitiendo que `fetch`/`axios` lea `response.headers.get("X-Cart-ID")`.

### Conexión desde React con Vite

**Opción A — Conexión directa con CORS (`.env` en React/Vite):**
```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

**Opción B — Proxy en `vite.config.ts` (evita preflights en desarrollo):**
```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
});
```

---

## 2. Autenticación JWT (`SimpleJWT`)

- **Vigencia**: `access` = 60 minutos, `refresh` = 7 días.
- **Cabecera requerida en endpoints privados**:
  ```http
  Authorization: Bearer <access_token>
  ```

### Registro — `POST /api/auth/register/` (Público, throttle `auth`)
Opcionalmente acepta cabecera `X-Cart-ID` para fusionar un carrito anónimo al registrarse.

**Solicitud:**
```json
{
  "email": "cliente@example.com",
  "first_name": "Ana",
  "last_name": "Gómez",
  "password": "PasswordSeguro123!"
}
```
**Respuesta (`201 Created`):**
```json
{
  "id": "b7c2f3a0-...",
  "email": "cliente@example.com",
  "first_name": "Ana",
  "last_name": "Gómez",
  "groups": ["Customer"],
  "permissions": []
}
```

### Inicio de sesión — `POST /api/auth/login/` (Público, throttle `auth`)
Opcionalmente acepta cabecera `X-Cart-ID` para fusionar el carrito anónimo al usuario autenticado.

**Solicitud:**
```json
{
  "email": "cliente@example.com",
  "password": "PasswordSeguro123!"
}
```
**Respuesta (`200 OK`):**
```json
{
  "refresh": "eyJhbGciOi...",
  "access": "eyJhbGciOi..."
}
```

### Refrescar token — `POST /api/auth/refresh/` (Público)
**Solicitud:** `{"refresh": "<refresh_token>"}` -> **Respuesta (`200 OK`)**: `{"access": "<nuevo_access_token>"}`

### Perfil actual — `GET /api/auth/me/` (Autenticado)
Retorna `id`, `email`, `first_name`, `last_name`, `groups` y `permissions`. *(Actualmente es solo lectura; no existe `PATCH /api/auth/me/` ni endpoint de cambio de contraseña).*

---

## 3. Catálogo (Lectura pública, escritura `CatalogManager` / `Admin`)

Todas las listas usan paginación `PageNumberPagination` (`PAGE_SIZE = 20`):
```json
{
  "count": 1,
  "next": null,
  "previous": null,
  "results": [...]
}
```

| Método | Endpoint | Parámetros útiles | Permiso |
| --- | --- | --- | --- |
| `GET` | `/api/catalog/categories/` | `search`, `ordering` | Público |
| `GET` | `/api/catalog/categories/{slug}/` | — | Público |
| `GET` | `/api/catalog/products/` | `category` (slug o padre), `size`, `color`, `min_price`, `max_price`, `in_stock` (`true`/`false`), `search`, `ordering` (`base_price`, `created_at`, `name`), `page` | Público |
| `GET` | `/api/catalog/products/{slug}/` | — | Público |
| `GET` | `/api/catalog/variants/` | `product`, `size`, `color`, `is_active`, `search`, `ordering` | Público |
| `GET` | `/api/catalog/images/` | `product`, `variant`, `is_primary`, `ordering` | Público |
| `GET` | `/api/catalog/inventory/movements/` | `variant`, `movement_type`, `reference`, `search` | `CatalogManager`/`Admin` |
| `POST` | `/api/catalog/inventory/adjust/` | Body: `variant_id`, `movement_type` (`IN`/`OUT`/`ADJUSTMENT`), `quantity_delta`, `reason` | `CatalogManager`/`Admin` |

---

## 4. Carrito Anónimo y Autenticado (`/api/cart/`)

- **Cómo funciona el carrito anónimo**:
  1. En el primer `GET /api/cart/` o `POST /api/cart/items/`, el backend crea un carrito y devuelve su UUID tanto en el campo `id` del JSON como en el header `X-Cart-ID`.
  2. El frontend debe guardar ese UUID en `localStorage` y enviarlo en la cabecera `X-Cart-ID: <uuid>` en todas las peticiones posteriores mientras el usuario no haya iniciado sesión.
  3. Al llamar `POST /api/auth/login/` o `POST /api/auth/register/` enviando `X-Cart-ID`, el backend fusiona automáticamente los ítems al carrito del usuario (respetando el stock disponible) y elimina el carrito anónimo. Luego el frontend puede borrar `X-Cart-ID` de `localStorage`.

### Endpoints del carrito
- `GET /api/cart/` -> `200 OK` (obtiene o crea carrito)
- `DELETE /api/cart/` -> `200 OK` (vacía el carrito)
- `POST /api/cart/items/` -> `201 Created`
  ```json
  { "variant_id": "uuid-de-variante", "quantity": 2 }
  ```
- `PATCH /api/cart/items/{item_id}/` -> `200 OK` (`{"quantity": 3}`; enviar `0` elimina el ítem)
- `DELETE /api/cart/items/{item_id}/` -> `200 OK`

**Respuesta estándar de carrito:**
```json
{
  "id": "uuid-del-carrito",
  "items": [
    {
      "id": "uuid-del-item",
      "variant_id": "uuid-de-variante",
      "product_name": "Camiseta Básica",
      "sku": "CAM-NEG-M",
      "size": "M",
      "color": "Negro",
      "unit_price": "50000.00",
      "quantity": 2,
      "subtotal": "100000.00"
    }
  ],
  "total_items": 2,
  "total_amount": "100000.00",
  "updated_at": "2026-12-16T02:56:15Z"
}
```

---

## 5. Direcciones, Checkout y Pedidos (`/api/orders/`) — *Requiere JWT*

### Direcciones de envío
- `GET /api/orders/addresses/` | `POST /api/orders/addresses/` | `GET/PATCH/DELETE /api/orders/addresses/{id}/`
- Campos requeridos: `recipient_name`, `phone`, `street_address`, `city`. Opcionales: `state`, `postal_code`, `country` (default `"Colombia"`), `is_default`.

### Checkout — `POST /api/orders/checkout/`
Convierte el carrito del usuario en orden, descuenta inventario y vacía el carrito. **El backend ignora cualquier precio enviado desde el frontend.**

**Solicitud:**
```json
{
  "shipping_address_id": "uuid-de-direccion",
  "notes": "Entregar en portería"
}
```
**Respuesta (`201 Created`):** Objeto `Order` con `order_number`, `status` (`"PENDING"`), copia histórica de dirección (`shipping_*`), `subtotal`, `discount_amount`, `shipping_cost`, `total_amount`, `items`, `status_history`, `shipment` (`null` inicialmente) y `refund_requests`.

### Consulta e historial de pedidos del cliente
- `GET /api/orders/?status=PAID&ordering=-created_at&page=1` (`200 OK`, paginado)
- `GET /api/orders/{order_number}/` (`200 OK`, incluye `items`, `status_history`, `shipment.events` y `refund_requests`)
- `POST /api/orders/{order_number}/cancel/` (`{"reason": "..."}`) -> `200 OK` (solo en estado `PENDING` o `PAID`)

### Panel administrativo de pedidos (`OrderManager` / `Admin`)
- `GET /api/orders/admin/?status=&created_after=&created_before=&search=`
- `POST /api/orders/admin/{order_number}/transition/` (`{"status": "PROCESSING", "reason": "..."}`)
- `POST /api/orders/admin/{order_number}/shipment/` (`{"carrier": "Servientrega", "tracking_number": "SER-123", "status": "DISPATCHED"}`)
- `POST /api/orders/admin/{order_number}/shipment-events/` (`{"status": "IN_TRANSIT", "description": "...", "location": "Bogotá"}`)
- `POST /api/orders/admin/{order_number}/cancel/` (`{"reason": "..."}`)
- `POST /api/orders/admin/{order_number}/refund-confirm/` (`{"resolution_notes": "..."}`)

---

## 6. Pagos (`/api/payments/`)

### Iniciar pago — `POST /api/payments/initiate/` (Autenticado)
**Solicitud:**
```json
{
  "order_number": "ORD-20261216-221D320F",
  "provider": "wompi",
  "redirect_url": "https://mitienda.com/checkout/resultado"
}
```
**Respuesta (`201 Created`):**
```json
{
  "id": "uuid-del-pago",
  "order_number": "ORD-20261216-221D320F",
  "provider": "wompi",
  "reference": "ORD-20261216-221D320F-A1B2C3D4",
  "external_id": "",
  "amount": "50000.00",
  "currency": "COP",
  "status": "PENDING",
  "checkout_url": "https://checkout.wompi.co/p/?public-key=...&signature%3Aintegrity=...",
  "paid_at": null,
  "created_at": "2026-12-16T02:56:15Z"
}
```
- El frontend redirige al usuario a `checkout_url`.
- **Regla crítica**: Al volver del navegador a `redirect_url`, el frontend **NO debe asumir que el pago fue aprobado**; debe consultar `GET /api/orders/{order_number}/` o `GET /api/payments/{id}/` (haciendo polling corto si sigue `PENDING`) hasta que el webhook firmado de Wompi actualice el estado en el backend.

### Interpretación de estados de pago (`Payment.status`)
- `PENDING`: Esperando confirmación del webhook del proveedor.
- `APPROVED`: Pago confirmado por webhook verificado; la orden pasa automáticamente a `PAID`.
- `DECLINED`: Pago rechazado; la orden permanece en `PENDING` y el cliente puede reintentar llamando nuevamente a `/api/payments/initiate/`.
- `VOIDED` / `ERROR`: Transacción anulada o con error técnico; la orden permanece en `PENDING`.

---

## 7. Manejo de Errores HTTP

| Código | Significado | Formato típico |
| --- | --- | --- |
| `400 Bad Request` | Error de validación de campos o regla de negocio (stock insuficiente, carrito vacío, transición inválida) | `{"campo": ["mensaje"]}` o `{"detail": "mensaje"}` |
| `401 Unauthorized` | Sin token, token expirado/inválido o firma de webhook inválida | `{"detail": "..."}` |
| `403 Forbidden` | Usuario autenticado sin rol/permiso para esa acción (ej. `Customer` intentando editar catálogo o acceder a `/api/orders/admin/`) | `{"detail": "..."}` |
| `404 Not Found` | Recurso inexistente o perteneciente a otro usuario | `{"detail": "..."}` |
| `429 Too Many Requests` | Límite de solicitudes excedido (throttle `auth`/`anon`/`user`) | `{"detail": "Request was throttled..."}` |

---

## 8. Mejoras de Seguridad Pendientes para Producción

1. **Refresh token en cookies `HttpOnly`**: Actualmente el `access` token vive en memoria y el `refresh` token en `sessionStorage` (accesible vía JS ante XSS). Para producción se recomienda migrar el `refresh` token a cookies `HttpOnly`, `Secure` y `SameSite` con protección CSRF en Django.
2. **Revocación de refresh tokens en logout**: El backend aún no habilita `rest_framework_simplejwt.token_blacklist` ni endpoint `/api/auth/logout/`, por lo que al cerrar sesión el `refresh` token solo se elimina del navegador y sigue siendo válido hasta expirar si fue comprometido.
