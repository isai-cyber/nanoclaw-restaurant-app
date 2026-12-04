import { tool } from "@langchain/core/tools";
import type { RunnableConfig } from "@langchain/core/runnables";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import {
  checkoutCart,
  createBooking,
  getCart,
  listCategories,
  searchMenu,
  updateCart,
} from "@/lib/restaurant";

/**
 * Herramientas del concierge. El tenant y la sesión NUNCA los elige el modelo:
 * llegan por `config.configurable`, fijados por el servidor en cada petición.
 */
export type AgentContext = { tenantId: string; sessionId: string; currency: string };

function ctx(config: RunnableConfig | undefined): AgentContext {
  const c = config?.configurable as Partial<AgentContext> | undefined;
  if (!c?.tenantId || !c.sessionId) throw new Error("Contexto de restaurante ausente");
  return { tenantId: c.tenantId, sessionId: c.sessionId, currency: c.currency ?? "USD" };
}

const safe = async (fn: () => Promise<unknown>) => {
  try {
    return JSON.stringify(await fn());
  } catch (e) {
    return JSON.stringify({ error: e instanceof Error ? e.message : "Error inesperado" });
  }
};

export const searchMenuTool = tool(
  async (input, config) =>
    safe(async () => {
      const { tenantId } = ctx(config);
      const products = await searchMenu(tenantId, { ...input, text: input.query });
      return { products, count: products.length };
    }),
  {
    name: "search_menu",
    description:
      "Busca platillos del menú de ESTE restaurante. Úsala siempre antes de recomendar o mencionar un platillo. " +
      "Los resultados se muestran al cliente como tarjetas con foto, precio y botones. " +
      "Llama sin `query` para ver los mejor calificados.",
    schema: z.object({
      query: z.string().optional().describe("Palabras clave: platillo, ingrediente, categoría o antojo (ej. 'pizza', 'saludable', 'picante')"),
      maxPrice: z.number().positive().optional().describe("Precio máximo por platillo"),
      maxPrepMinutes: z.number().int().positive().optional().describe("Tiempo máximo de preparación en minutos"),
      limit: z.number().int().min(1).max(12).optional(),
    }),
  },
);

export const listCategoriesTool = tool(
  async (_input, config) => safe(async () => ({ categories: await listCategories(ctx(config).tenantId) })),
  {
    name: "list_categories",
    description: "Lista las categorías del menú del restaurante.",
    schema: z.object({}),
  },
);

export const addToCartTool = tool(
  async ({ productId, quantity }, config) =>
    safe(async () => {
      const { tenantId, sessionId } = ctx(config);
      return { cart: await updateCart(tenantId, sessionId, productId, quantity) };
    }),
  {
    name: "add_to_cart",
    description: "Agrega un platillo al carrito del cliente. Usa el `id` exacto devuelto por search_menu.",
    schema: z.object({
      productId: z.string().uuid(),
      quantity: z.number().int().min(1).max(20).default(1),
    }),
  },
);

export const removeFromCartTool = tool(
  async ({ productId, quantity }, config) =>
    safe(async () => {
      const { tenantId, sessionId } = ctx(config);
      return { cart: await updateCart(tenantId, sessionId, productId, -(quantity ?? 99)) };
    }),
  {
    name: "remove_from_cart",
    description: "Quita unidades de un platillo del carrito (sin `quantity` lo quita por completo).",
    schema: z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).optional() }),
  },
);

export const viewCartTool = tool(
  async (_i, config) =>
    safe(async () => {
      const { tenantId, sessionId } = ctx(config);
      return { cart: await getCart(tenantId, sessionId) };
    }),
  { name: "view_cart", description: "Muestra el contenido y total del carrito actual.", schema: z.object({}) },
);

export const placeOrderTool = tool(
  async (input, config) =>
    safe(async () => {
      const { tenantId, sessionId } = ctx(config);
      const order = await checkoutCart(tenantId, sessionId, input);
      return { orderId: order.id, orderNumber: order.number, total: Number(order.total), status: order.status };
    }),
  {
    name: "place_order",
    description:
      "Confirma el pedido con lo que hay en el carrito. SÓLO úsala después de que el cliente haya confirmado " +
      "explícitamente el carrito y el total, y te haya dado nombre y teléfono.",
    schema: z.object({
      customerName: z.string().min(1).max(100),
      customerPhone: z.string().min(5).max(30),
      fulfillment: z.enum(["DINE_IN", "PICKUP", "DELIVERY"]).describe("DINE_IN en mesa, PICKUP para recoger, DELIVERY a domicilio"),
      address: z.string().max(300).optional().describe("Obligatoria si es DELIVERY"),
      tableNumber: z.number().int().positive().optional().describe("Número de mesa si es DINE_IN"),
      notes: z.string().max(500).optional(),
    }),
  },
);

export const bookTableTool = tool(
  async (input, config) =>
    safe(async () => {
      const { tenantId } = ctx(config);
      const b = await createBooking(tenantId, { ...input, source: "CHAT" });
      return { bookingId: b.id, status: b.status, date: b.date, time: b.time, people: b.people };
    }),
  {
    name: "book_table",
    description: "Crea una reservación de mesa (queda pendiente de confirmación del restaurante).",
    schema: z.object({
      name: z.string().min(1).max(100),
      phone: z.string().min(5).max(30),
      date: z.string().describe("AAAA-MM-DD"),
      time: z.string().describe("HH:MM en 24 h"),
      people: z.number().int().min(1).max(30),
    }),
  },
);

export const myOrdersTool = tool(
  async (_i, config) =>
    safe(async () => {
      const { tenantId, sessionId } = ctx(config);
      const rows = await db
        .select({ id: orders.id, number: orders.number, status: orders.status, total: orders.total, createdAt: orders.createdAt })
        .from(orders)
        .where(and(eq(orders.tenantId, tenantId), eq(orders.sessionId, sessionId)))
        .orderBy(desc(orders.createdAt))
        .limit(5);
      return { orders: rows };
    }),
  { name: "my_orders", description: "Consulta el estado de los pedidos que el cliente hizo en esta conversación.", schema: z.object({}) },
);

export const conciergeTools = [
  searchMenuTool,
  listCategoriesTool,
  addToCartTool,
  removeFromCartTool,
  viewCartTool,
  placeOrderTool,
  bookTableTool,
  myOrdersTool,
];
