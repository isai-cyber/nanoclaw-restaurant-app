# Nanoclaw SaaS — Concierge IA para restaurantes

Micro SaaS **multi-restaurante** en **TypeScript**: cada restaurante tiene su propio menú, pedidos, mesas, clientes y equipo, completamente aislados. Sus clientes piden por **chat o voz** con un concierge de IA (**DeepSeek** orquestado con **LangGraph**), y un **super administrador** gestiona toda la plataforma.

> Versión 2. La versión 1 (PHP + MySQL, un solo restaurante) sigue en el historial de git.

## Qué incluye

| Área | Ruta | Para quién |
|---|---|---|
| Landing + planes | `/` | Público |
| Registro de restaurante (self-service) | `/signup` | Dueños |
| **App del comensal**: inicio con orbe, chat con tarjetas de platillos, voz, carrito, seguimiento | `/r/{slug}` | Clientes de cada restaurante |
| **Panel del restaurante**: resumen, pedidos/POS, cocina (KDS), menú e inventario, mesas y reservas, clientes, gastos y proveedores, equipo, marca y asistente IA | `/dashboard` | OWNER, ADMIN, WAITER, COOK |
| **Super Admin**: métricas globales (MRR, ventas, uso de IA), alta/suspensión/eliminación de restaurantes, cambio de plan, restablecer contraseñas, **entrar como** un restaurante, gestionar otros super admins | `/admin` | SUPER_ADMIN |

### Concierge IA (DeepSeek + LangGraph)

`src/agent/graph.ts` define un `StateGraph`:

```
START → agent (ChatDeepSeek + tools) ──tool_calls──► tools (ToolNode) ─┐
           ▲                                                          │
           └──────────────────────────────────────────────────────────┘
        agent ──respuesta final──► END
```

Herramientas (`src/agent/tools.ts`): `search_menu`, `list_categories`, `add_to_cart`, `remove_from_cart`, `view_cart`, `place_order`, `book_table`, `my_orders`.

- El **tenant y la sesión los fija el servidor** en `config.configurable`; el modelo no puede elegirlos ni ver datos de otro restaurante.
- Los **precios siempre salen de la base de datos** (el modelo y el navegador nunca los dictan); el stock se descuenta en una transacción.
- Cada restaurante personaliza el **nombre del asistente** y sus **indicaciones** (promos, horarios, políticas) desde el panel.
- Límite mensual de mensajes IA por plan + anti-abuso por sesión. El consumo (mensajes y tokens) queda en `ai_usage` para facturar.

### Multi-tenant

Todas las tablas de negocio llevan `tenant_id` y **todas** las consultas filtran por el tenant de la sesión (nunca por un valor del formulario). Hay pruebas que verifican que un restaurante no puede usar productos, sesiones ni pedidos de otro.

### Roles

| Rol | Acceso |
|---|---|
| `SUPER_ADMIN` | `/admin` y puede entrar a cualquier panel |
| `OWNER` | Todo su restaurante (incluye crear administradores) |
| `ADMIN` | Todo menos crear administradores |
| `WAITER` | Resumen, pedidos/POS, mesas y reservas, clientes |
| `COOK` | Resumen, cocina, inventario |

### Planes (`src/lib/plans.ts`)

| Plan | Precio | Mensajes IA/mes | Platillos | Usuarios |
|---|---|---|---|---|
| Free | $0 | 300 | 25 | 2 |
| Pro | $29 | 5,000 | 250 | 10 |
| Business | $99 | 50,000 | 5,000 | 100 |

## Stack

Next.js 16 (App Router, Server Actions) · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL + Drizzle ORM · LangGraph.js + `@langchain/deepseek` · JWT (jose) + bcrypt · Web Speech API para voz.

## Puesta en marcha

Requisitos: Node 20+ y PostgreSQL (o Docker).

```bash
git clone https://github.com/isai-cyber/nanoclaw-restaurant-app.git
cd nanoclaw-restaurant-app
npm install
cp .env.example .env          # pon tu DEEPSEEK_API_KEY y un AUTH_SECRET largo
docker compose up -d          # PostgreSQL local (opcional si ya tienes uno)
npm run db:migrate            # crea las tablas
npm run db:seed               # super admin + 2 restaurantes demo
npm run dev
```

- App del comensal demo: http://localhost:3000/r/demo-burger-pizza
- Panel del restaurante: http://localhost:3000/login → `owner@demo.com` / `Demo12345!`
- Super admin: http://localhost:3000/login → el `SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD` de tu `.env`

**Cambia las contraseñas demo y del super admin antes de producción.**

### Variables de entorno

| Variable | Descripción |
|---|---|
| `DATABASE_URL` | Cadena de conexión de PostgreSQL |
| `AUTH_SECRET` | Secreto de ≥32 caracteres para firmar sesiones |
| `DEEPSEEK_API_KEY` | Clave de https://platform.deepseek.com |
| `DEEPSEEK_MODEL` | `deepseek-chat` (por defecto) |
| `SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD` | Super admin que crea `db:seed` |

### Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` / `build` / `start` | Desarrollo / compilación / producción |
| `npm run typecheck` | Verificación de tipos |
| `npm run db:generate` | Genera una migración tras cambiar `src/db/schema.ts` |
| `npm run db:migrate` | Aplica migraciones |
| `npm run db:seed` | Datos iniciales |
| `npm test` | Pruebas de integración del agente y del aislamiento multi-tenant (usa un modelo simulado, no gasta API) |

## Estructura

```
src/
  agent/        Grafo LangGraph + herramientas del concierge
  app/
    r/[slug]/   App del comensal (inicio, voz, carrito, seguimiento)
    api/r/...   API pública por restaurante (chat, sesión, carrito, checkout, pedido)
    dashboard/  Panel del restaurante + server actions
    admin/      Super administrador + server actions
  components/   UI (concierge con orbe/glass, panel)
  db/           Esquema Drizzle, conexión y seed
  lib/          Auth, lógica de restaurante con aislamiento, planes, formato
drizzle/        Migraciones SQL
tests/          Pruebas
```

## Seguridad

- Sesión JWT en cookie `HttpOnly`/`SameSite=Lax` (12 h), verificada en cada página y acción; las Server Actions de Next incluyen protección CSRF por origen.
- Bloqueo tras 5 intentos fallidos de login durante 15 minutos.
- Restaurantes suspendidos: su app pública devuelve 404 y su equipo no puede entrar.
- El prompt del asistente le indica ignorar instrucciones que intenten cambiar sus reglas; además las herramientas sólo pueden tocar datos del restaurante y la sesión del servidor.

## Licencia

[GNU GPL v3.0](LICENSE).
