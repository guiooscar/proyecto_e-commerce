# FRONTEND_README — ATELIER E-commerce (React + Vite + TypeScript)

Base frontend independiente conectada en tiempo real a la API REST en Django 5.1 + MySQL 8.0 ubicada en `../backend`.

## Requisitos previos

- **Node.js**: 20+ (probado con v24.11.0) y **npm** 10+
- **Backend Django**: ejecutándose localmente en `http://127.0.0.1:8000` con MySQL 8.0 (`backend/docker-compose.yml`)

## Instalación

```powershell
cd frontend
npm install
Copy-Item .env.example .env
```

## Dependencias principales

- `react` / `react-dom`
- `react-router-dom`
- `@tanstack/react-query`
- `axios`
- `lucide-react`
- `tailwindcss` + `@tailwindcss/vite`
- `typescript` + `vite`

## Estructura del proyecto

```text
frontend/
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── cart/
│   │   ├── common/
│   │   └── layout/
│   │   └── products/
│   ├── contexts/
│   ├── hooks/
│   ├── pages/
│   │   ├── Account/
│   │   ├── Admin/
│   │   ├── Cart/
│   │   ├── Catalog/
│   │   ├── Checkout/
│   │   ├── Home/
│   │   ├── Login/
│   │   ├── ProductDetail/
│   │   └── Register/
│   ├── routes/
│   ├── services/
│   ├── types/
│   └── utils/
├── .env.example
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Variables de entorno

Archivo `.env` (basado en `.env.example`):

```env
VITE_API_URL=/api
```

> Nunca guardar contraseñas, tokens ni secretos del backend en variables `VITE_*`.

## Configuración del proxy (`vite.config.ts`)

En desarrollo, todas las solicitudes a `/api/*` se redirigen automáticamente al backend Django:

- Destino por defecto: `http://127.0.0.1:8000` (`changeOrigin: true`)
- Para cambiar el puerto de Django sin editar el código, define `VITE_API_PROXY_TARGET=http://127.0.0.1:8001` antes de ejecutar `npm run dev` (o ajusta el valor por defecto en `vite.config.ts`).

## Cómo iniciar ambos proyectos

1. **Iniciar MySQL y Django** (terminal 1):
   ```powershell
   cd backend
   docker compose up -d
   .\venv\Scripts\python.exe manage.py runserver --settings=config.settings.local
   ```
2. **Iniciar React + Vite** (terminal 2):
   ```powershell
   cd frontend
   npm run dev
   ```
   Abrir `http://localhost:5173`.

## Compilación de producción

```powershell
cd frontend
npm run build
```

## Endpoints conectados actualmente

- `GET /api/catalog/categories/` — listado paginado de categorías activas
- `GET /api/catalog/products/` — listado paginado de productos con filtros (`category`, `size`, `color`, `min_price`, `max_price`, `in_stock`, `search`, `ordering`, `page`)
- `GET /api/catalog/products/{slug}/` — detalle de producto con variantes e imágenes

## Problemas conocidos / Pendientes de fases siguientes

- Si la base de datos MySQL no tiene categorías o productos creados aún, el frontend mostrará los estados vacíos correspondientes (sin datos ficticios).
- Las rutas `/login`, `/register`, `/cart`, `/checkout`, `/account` y `/admin` muestran vistas temporales claramente marcadas como pendientes hasta las fases de autenticación, carrito, checkout y administración.
