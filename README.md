# Clothing E-commerce API (Django 5.1 + DRF + MySQL 8.0)

Backend monolito modular para tienda de ropa en línea con autenticación JWT, catálogo con variantes e inventario auditado, carrito anónimo/autenticado, checkout transaccional, pagos desacoplados (Wompi Colombia Sandbox + FakePaymentProvider), seguimiento de envíos, notificaciones por correo y gestión de cancelaciones/reembolsos.

## Requisitos e instalación local

1. Entrar a la carpeta del backend, crear entorno virtual e instalar dependencias:
   ```powershell
   cd backend
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```
2. Copiar `.env.example` a `.env` y ajustar credenciales.
3. Levantar MySQL 8.0 con Docker:
   ```powershell
   docker compose up -d
   ```
4. Ejecutar migraciones y crear grupos de permisos:
   ```powershell
   python manage.py migrate --settings=config.settings.local
   python manage.py setup_groups --settings=config.settings.local
   ```
5. Ejecutar servidor de desarrollo:
   ```powershell
   python manage.py runserver --settings=config.settings.local
   ```
6. Documentación interactiva OpenAPI / Swagger:
   - Swagger UI: `GET /api/docs/`
   - Esquema OpenAPI 3: `GET /api/schema/`

## Variables de entorno

| Variable | Descripción | Valor por defecto / ejemplo |
| --- | --- | --- |
| `DJANGO_SETTINGS_MODULE` | Módulo de configuración | `config.settings.local` |
| `SECRET_KEY` | Clave secreta Django | *(obligatoria en producción)* |
| `DEBUG` | Modo depuración | `True` (local) / `False` |
| `ALLOWED_HOSTS` | Hosts permitidos separados por coma | `localhost,127.0.0.1` |
| `DB_ENGINE` | Motor de BD (`mysql` o `sqlite`) | `mysql` |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | Conexión MySQL 8.0 | `ecommerce_db` / `127.0.0.1:3306` |
| `DEFAULT_CURRENCY` | Moneda por defecto | `COP` |
| `PAYMENT_PROVIDER` | Proveedor por defecto (`wompi` o `fake`) | `wompi` |
| `WOMPI_PUBLIC_KEY`, `WOMPI_PRIVATE_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET` | Credenciales Wompi Sandbox/Live | *(variables de entorno)* |
| `WOMPI_BASE_URL`, `WOMPI_CHECKOUT_URL` | URLs de Wompi | `https://sandbox.wompi.co/v1`, `https://checkout.wompi.co/p/` |
| `FAKE_PAYMENT_WEBHOOK_SECRET` | Secreto HMAC para simulador local | `local_fake_webhook_secret` |
| `EMAIL_BACKEND`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` | Configuración de correo Django | `console.EmailBackend` en desarrollo |

## Grupos y permisos

- **Customer**: Registro automático; gestiona su propio carrito, direcciones, pedidos y pagos.
- **CatalogManager**: Gestión de categorías, productos, variantes, imágenes y ajustes/movimientos de inventario (`/api/catalog/inventory/`).
- **OrderManager**: Gestión operativa de todos los pedidos (`/api/orders/admin/`), transiciones de estado, envíos, novedades, cancelaciones y confirmación de reembolsos.
- **Admin**: Acceso completo a catálogo, inventario, pedidos, pagos, notificaciones y usuarios.

## Estados de pedido y transiciones permitidas

- `PENDING` (Pendiente de pago) -> `PAID`, `CANCELLED`
- `PAID` (Pago confirmado) -> `PROCESSING`, `CANCELLED`
- `PROCESSING` (En preparación) -> `SHIPPED`, `CANCELLED`
- `SHIPPED` (Enviado) -> `DELIVERED`
- `DELIVERED` (Entregado) -> *(estado final)*
- `CANCELLED` (Cancelado) -> `REFUNDED` (solo mediante confirmación de `RefundRequest`)
- `REFUNDED` (Reembolsado) -> *(estado final)*

## Flujo comercial completo

1. **Catálogo y carrito**: El cliente consulta `/api/catalog/products/` y agrega variantes al carrito (`/api/cart/items/`). Al iniciar sesión con `X-Cart-ID`, el carrito anónimo se fusiona respetando el stock.
2. **Dirección y checkout**: El cliente crea una dirección en `POST /api/orders/addresses/` y ejecuta `POST /api/orders/checkout/`. El backend bloquea las variantes con `select_for_update()`, descuenta el stock registrando `InventoryMovement(ORDER_DEDUCTION)`, guarda copia histórica de dirección y precios, vacía el carrito y envía correo `ORDER_CREATED`.
3. **Pago y webhook**: El cliente inicia el pago en `POST /api/payments/initiate/` (el monto se toma de `Order.total_amount`, nunca del frontend). Al llegar el webhook firmado a `POST /api/payments/webhooks/<provider>/`, se valida la firma criptográfica, se garantiza idempotencia (`PaymentWebhookEvent`), se verifica monto/moneda/referencia y si es `APPROVED` la orden pasa a `PAID` y se envía correo `PAYMENT_CONFIRMED`.
4. **Preparación, envío y entrega**: `OrderManager`/`Admin` transiciona a `PROCESSING` (`ORDER_PROCESSING`), registra transportadora/guía en `POST /api/orders/admin/{order_number}/shipment/`, agrega novedades en `shipment-events/`, pasa a `SHIPPED` (`ORDER_SHIPPED`) y posteriormente a `DELIVERED` (`ORDER_DELIVERED`).
5. **Cancelación y reembolso**: Un cliente puede cancelar órdenes en `PENDING` o `PAID` (`POST /api/orders/{order_number}/cancel/`). Un administrador puede cancelar hasta `PROCESSING`. Se restituye el inventario una sola vez (`stock_restored=True` + `InventoryMovement(ORDER_RELEASE)`), se envía `ORDER_CANCELLED` y si la orden estaba pagada se crea una `RefundRequest(REQUESTED)` que solo pasa a `REFUNDED` tras confirmación administrativa en `POST /api/orders/admin/{order_number}/refund-confirm/`.

## Endpoints principales

### Autenticación (`/api/auth/`)
- `POST /api/auth/register/` | `POST /api/auth/login/` | `POST /api/auth/refresh/` | `GET /api/auth/me/`

### Catálogo e inventario (`/api/catalog/`)
- `GET/POST /api/catalog/categories/` | `GET/POST /api/catalog/products/` | `GET/POST /api/catalog/variants/` | `GET/POST /api/catalog/images/`
- `GET /api/catalog/inventory/movements/` (filtro: `variant`, `movement_type`, `reference`; búsqueda: `variant__sku`, `reason`, `reference`) — *CatalogManager / Admin*
- `POST /api/catalog/inventory/adjust/` — *CatalogManager / Admin*
  ```json
  {
    "variant_id": "uuid-de-variante",
    "movement_type": "ADJUSTMENT",
    "quantity_delta": 5,
    "reason": "Conteo físico bodega principal"
  }
  ```

### Direcciones y pedidos (`/api/orders/`)
- `GET/POST /api/orders/addresses/` | `GET/PATCH/DELETE /api/orders/addresses/{id}/` — *IsAuthenticated (solo propias)*
- `POST /api/orders/checkout/` — *IsAuthenticated*
  ```json
  { "shipping_address_id": "uuid-de-direccion", "notes": "Entregar en portería" }
  ```
- `GET /api/orders/?status=PAID&ordering=-created_at` (paginado) | `GET /api/orders/{order_number}/` — *IsAuthenticated (solo propias)*
- `POST /api/orders/{order_number}/cancel/` (`{"reason": "..."}`) — *IsAuthenticated (solo propias)*
- Panel administrativo (`/api/orders/admin/`) — *OrderManager / Admin*:
  - `GET /api/orders/admin/?status=PAID&created_after=2026-01-01&search=ORD-`
  - `POST /api/orders/admin/{order_number}/transition/` (`{"status": "PROCESSING", "reason": "..."}`)
  - `POST /api/orders/admin/{order_number}/shipment/` (`{"carrier": "Servientrega", "tracking_number": "SER-123", "status": "DISPATCHED"}`)
  - `POST /api/orders/admin/{order_number}/shipment-events/` (`{"status": "IN_TRANSIT", "description": "En centro de distribución", "location": "Medellín"}`)
  - `POST /api/orders/admin/{order_number}/cancel/` (`{"reason": "..."}`)
  - `POST /api/orders/admin/{order_number}/refund-confirm/` (`{"resolution_notes": "Reembolso verificado"}`)

### Pagos (`/api/payments/`)
- `POST /api/payments/initiate/` (`{"order_number": "ORD-...", "provider": "wompi"}`) — *IsAuthenticated*
- `GET /api/payments/` | `GET /api/payments/{id}/` — *IsAuthenticated (solo propios)*
- `POST /api/payments/webhooks/wompi/` | `POST /api/payments/webhooks/fake/` — *Firma criptográfica obligatoria*

## Pruebas automatizadas

```powershell
cd backend
.\venv\Scripts\pytest.exe -v
.\venv\Scripts\python.exe manage.py spectacular --validate --fail-on-warn --file NUL --settings=config.settings.test
```
