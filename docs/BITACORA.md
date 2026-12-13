# Bitácora de Servicio — `distri-web` (Landing, Consola Admin y Portal Comercio)

> **Rol:** Aplicación web principal de Distrisoft. Incluye Landing pública, Consola Administrativa (`/admin`) y Portal Cliente Comercio (`/portal`). Reemplazó definitivamente al prototipo anterior `distri-front`.  
> **Bitácora global:** `../docs/BITACORA_GENERAL.md`  
> **Última actualización:** 2026-12-13

---

## 1. Ficha Técnica y Estado Actual

| Campo | Valor |
|---|---|
| **Repositorio remoto** | `https://github.com/ajavieralejandro/distrisoft-front.git` |
| **Rama activa** | `master` (tracking `origin/master`) |
| **Último commit** | `a605105` (2026-12-08) — `chore(admin): remove AdminSettingsPage and server config links for production deploy` |
| **Working tree** | **Con cambios WIP sin commitear** (3 archivos modificados: `AdminProductsPage.tsx`, `src/services/index.ts`, `src/types/index.ts`) |
| **Stack** | React 19.3 · Vite 8.3 · TypeScript ~7.0 · Tailwind CSS 4.3 · React Router 7 · Leaflet 1.9 · Lucide · `oxlint` |
| **Fuente de datos** | **100% API real** (`VITE_DATA_SOURCE=api`, sistema mock eliminado en `c273be1`) |
| **API producción/pruebas** | `https://distrisoft.duckdns.org:8443/api` (`.env.production` / `.env.example`) |

### Validación verificada (2026-12-13)
- `npx tsc -b --noEmit`: **PASS** (0 errores).
- `npm run lint` (`oxlint`): **FALLA — 1 error + 74 warnings**.
  - Error bloqueante: `react-hooks/rules-of-hooks` en `src/components/CommerceLayout.tsx:38` (`useEffect` llamado condicionalmente).
  - Warnings principales: `react(set-state-in-effect)`, `react-hooks(exhaustive-deps)`, `no-unused-vars`, `react(only-export-components)`.
- **Tests automatizados:** **0** (no hay runner ni archivos de test configurados en `package.json`).

---

## 2. Mapa de Rutas y Módulos (`src/App.tsx`)

### Público
- `/` — `LandingPage`: presentación comercial de Distrisoft.
- `/login` — `LoginPage`: autenticación contra `distri-api`.

### Consola Administrativa (`/admin`, rol `ADMIN`)
- `/admin` — `AdminDashboardPage`: KPIs, resumen comercial y modal interactivo de cobranzas pendientes con registro directo de pagos.
- `/admin/pedidos` — `AdminOrdersPage`: gestión de pedidos, estados, pagos y carga de pedidos para clientes.
- `/admin/reparto` — `AdminDistributionPage`: distribución y logística con mapa Leaflet, selección de rutas, manifiesto y flujo de carga a camión.
- `/admin/comercios` — `AdminCommercesPage`: ABM de comercios, geolocalización, límite de crédito y credenciales.
- `/admin/cuentas-corrientes` — `AdminCurrentAccountsPage`: saldos, movimientos, pagos a cuenta y ajustes.
- `/admin/productos` — `AdminProductsPage`: catálogo, categorías, stock, costos/márgenes, import/export Excel *(+ WIP visibilidad/soft-delete/bulk actions/paginación)*.
- `/admin/facturacion` — `AdminBillingPage`: contabilidad, remitos de compras masivas y exportación Excel/PDF por día, mes o rango.

### Portal Cliente Comercio (`/portal`, rol `COMMERCE`, con redirect legacy desde `/commerce/*`)
- `/portal` y `/portal/catalogo` — `PortalCatalogPage`: catálogo con novedades y búsqueda.
- `/portal/carrito` — `PortalCartPage`: carrito y confirmación de pedido.
- `/portal/pedidos` — `PortalOrdersPage`: historial de pedidos paginado.
- `/portal/cuenta` — `PortalAccountPage`: cuenta corriente y movimientos paginados.
- `/portal/perfil` — `PortalProfilePage`: visualización y edición de datos de contacto del comercio.

---

## 3. Trabajo en Curso Sin Commitear (WIP)

- **Feature:** Gestión avanzada de productos sincronizada con el WIP de `distri-api`.
- **Archivos modificados:**
  - `src/pages/admin/AdminProductsPage.tsx` (+1239/-376 líneas): paginación del lado servidor, filtros por visibilidad (`all`/`visible`/`hidden`) y estado de stock (`in_stock`/`low_stock`/`out_of_stock`), contadores, toggle de visibilidad, borrado inteligente (hard/soft) y barra de acciones masivas (`HIDE`, `SHOW`, `DELETE`).
  - `src/services/index.ts`: `listProductsPaginated`, `updateProductVisibility`, `deleteProduct`, `bulkProductAction` y mapeo de `isVisible`.
  - `src/types/index.ts`: tipos `PaginatedProductsResponse`, `DeleteProductResponse`, `BulkProductAction`, `BulkProductActionResponse` y filtros.
- **Dependencia de despliegue:** Requiere que `distri-api` tenga desplegado su WIP correspondiente (`PATCH /products/:id/visibility`, `POST /products/bulk-action`, `DELETE /products/:id`, migración `product_soft_delete`).

---

## 4. Registro Cronológico de Cambios

### 2026-12-13 — Inicialización de bitácora y auditoría técnica
- Verificado `tsc -b --noEmit` en verde; detectado error de `oxlint` en `CommerceLayout.tsx:38` y ausencia de suite de tests.
- Documentado el WIP de `AdminProductsPage.tsx` y desactualización del `README.md`.

### 2026-12-08 (`a605105`) — Limpieza para deploy de producción
- Eliminación de `AdminSettingsPage` y enlaces de configuración manual de servidor para despliegue productivo.

### 2026-11-29 (`c273be1` → `f8b7cf6`) — Lanzamiento del Portal Comercio, Logística y Exportación Contable
- Remoción definitiva del sistema mock y control de acceso para rol `COMMERCE` (`c273be1`).
- Nuevo Portal Cliente Comercio con catálogo, carrito, pedidos, cuenta corriente paginada, novedades y edición de perfil (`a4ade0b`, `fadbdde`).
- Modal interactivo de cobranzas pendientes en el dashboard con registro directo de pago (`43f622a`).
- Módulo de Distribución/Reparto con mapa interactivo Leaflet, selección de rutas, manifiesto y flujo de carga a camión (`a69eb9b`, `f8b7cf6`).
- Modal de exportación a Excel en Facturación por día, mes o rango de fechas (`f8b7cf6`).

### 2026-11-22 (`eb7d7c6`) — Correcciones y soporte de cuenta corriente
- Correcciones varias y soporte de alertas/contadores en cuentas corrientes.

### 2026-11-02 – 2026-11-04 (`f8067f0`, `ec179ae`) — Fundación de `distri-web`
- Commit inicial de la nueva web (Landing + Consola Admin) reemplazando el prototipo `distri-front`.
- Precio de costo, cálculo de margen, remitos de compra masiva y flujo de aprobación de productos.

---

## 5. Deuda Técnica y Próximos Pasos

1. **Corregir error de lint bloqueante:** mover el `useEffect` condicional en `src/components/CommerceLayout.tsx:38` antes de cualquier `return` temprano.
2. **Commitear WIP de `AdminProductsPage`** una vez validado contra `distri-api` con la migración aplicada.
3. **Incorporar tests automatizados:** agregar Vitest + Testing Library y cubrir al menos `services/index.ts`, `AuthContext`, `CartContext` y flujos críticos de checkout/pedidos.
4. **Actualizar `README.md`:** actualmente sigue mencionando `/admin/configuracion` (removido en `a605105`) y modo `demo` (removido en `c273be1`), y no lista el Portal Comercio (`/portal/*`) ni Reparto (`/admin/reparto`).
5. **Reducir warnings de `oxlint` (74):** limpiar variables no usadas y efectos con `setState` síncrono.

---

## 6. Plantilla para Nuevas Entradas

```markdown
### YYYY-MM-DD (`<commit-hash>`) — Título breve
- **Tipo:** feat / fix / refactor / chore
- **Rutas / Pantallas:** `/admin/...`, `/portal/...`
- **Cambios:** descripción concisa
- **Dependencias API:** endpoints requeridos de `distri-api`
- **Verificación:** `tsc -b --noEmit`, `npm run lint`, `npm run build`, pruebas manuales
```
