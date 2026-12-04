import { and, asc, desc, eq, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  bookings,
  categories,
  chatSessions,
  orderItems,
  orders,
  products,
  tenants,
  type CartLine,
  type Product,
  type ProductCard,
} from "@/db/schema";

/**
 * Lógica de negocio del restaurante compartida por el agente IA, la API pública y el panel.
 * Cada función recibe `tenantId` y filtra por él: un restaurante nunca ve datos de otro.
 */

export async function getActiveTenantBySlug(slug: string) {
  const [t] = await db.select().from(tenants).where(eq(tenants.slug, slug));
  return t && t.status === "ACTIVE" ? t : null;
}

export function toCard(p: Product): ProductCard {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    price: Number(p.price),
    compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : null,
    imageUrl: p.imageUrl,
    rating: Number(p.rating),
    prepMinutes: p.prepMinutes,
  };
}

export type MenuQuery = { text?: string; maxPrice?: number; maxPrepMinutes?: number; tag?: string; limit?: number };

export async function searchMenu(tenantId: string, q: MenuQuery = {}) {
  const conds = [eq(products.tenantId, tenantId), eq(products.active, true), sql`${products.stock} > 0`];
  if (q.text?.trim()) {
    const words = q.text.trim().split(/\s+/).slice(0, 5);
    conds.push(
      or(
        ...words.flatMap((w) => [
          ilike(products.name, `%${w}%`),
          ilike(products.description, `%${w}%`),
          ilike(categories.name, `%${w}%`),
          sql`exists (select 1 from unnest(${products.tags}) tg where tg ilike ${"%" + w + "%"})`,
        ]),
      )!,
    );
  }
  if (q.maxPrice != null) conds.push(lte(products.price, String(q.maxPrice)));
  if (q.maxPrepMinutes != null) conds.push(lte(products.prepMinutes, q.maxPrepMinutes));
  if (q.tag) conds.push(sql`${q.tag} = any(${products.tags})`);

  const rows = await db
    .select({ p: products, category: categories.name })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(...conds))
    .orderBy(desc(products.rating), asc(products.price))
    .limit(Math.min(q.limit ?? 6, 12));
  return rows.map((r) => ({ ...toCard(r.p), category: r.category ?? "" }));
}

export async function listCategories(tenantId: string) {
  return db
    .select({ id: categories.id, name: categories.name, emoji: categories.emoji })
    .from(categories)
    .where(and(eq(categories.tenantId, tenantId), eq(categories.active, true)))
    .orderBy(asc(categories.sort), asc(categories.name));
}

/* ------------------------------ sesión y carrito ------------------------------ */

export async function getOrCreateSession(tenantId: string, sessionId?: string | null) {
  if (sessionId && /^[0-9a-f-]{36}$/i.test(sessionId)) {
    const [s] = await db
      .select()
      .from(chatSessions)
      .where(and(eq(chatSessions.id, sessionId), eq(chatSessions.tenantId, tenantId)));
    if (s) return s;
  }
  const [s] = await db.insert(chatSessions).values({ tenantId }).returning();
  return s;
}

export async function getCart(tenantId: string, sessionId: string) {
  const [s] = await db
    .select({ cart: chatSessions.cart })
    .from(chatSessions)
    .where(and(eq(chatSessions.id, sessionId), eq(chatSessions.tenantId, tenantId)));
  const cart = s?.cart ?? [];
  return { lines: cart, total: cartTotal(cart) };
}

export const cartTotal = (cart: CartLine[]) => Math.round(cart.reduce((a, l) => a + l.unitPrice * l.quantity, 0) * 100) / 100;

async function saveCart(tenantId: string, sessionId: string, cart: CartLine[]) {
  await db
    .update(chatSessions)
    .set({ cart, updatedAt: new Date() })
    .where(and(eq(chatSessions.id, sessionId), eq(chatSessions.tenantId, tenantId)));
  return { lines: cart, total: cartTotal(cart) };
}

/** Cambia la cantidad de un producto en el carrito. delta puede ser negativo. */
export async function updateCart(tenantId: string, sessionId: string, productId: string, delta: number) {
  const [p] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, productId), eq(products.tenantId, tenantId), eq(products.active, true)));
  if (!p) throw new Error("Ese platillo no existe en este restaurante.");

  const { lines } = await getCart(tenantId, sessionId);
  const cart = [...lines];
  const i = cart.findIndex((l) => l.productId === productId);
  const current = i >= 0 ? cart[i].quantity : 0;
  const quantity = Math.max(0, Math.min(current + delta, 20, p.stock));
  // El precio siempre viene de la base de datos, nunca del cliente ni del modelo.
  const line: CartLine = { productId, name: p.name, unitPrice: Number(p.price), quantity, imageUrl: p.imageUrl };
  if (quantity === 0) {
    if (i >= 0) cart.splice(i, 1);
  } else if (i >= 0) cart[i] = line;
  else cart.push(line);
  return saveCart(tenantId, sessionId, cart);
}

export async function clearCart(tenantId: string, sessionId: string) {
  return saveCart(tenantId, sessionId, []);
}

/* ------------------------------ pedidos ------------------------------ */

export type CheckoutInput = {
  customerName: string;
  customerPhone: string;
  fulfillment: "DINE_IN" | "PICKUP" | "DELIVERY";
  address?: string;
  notes?: string;
  tableNumber?: number;
};

export type OrderLineInput = { productId: string; quantity: number };

/**
 * Crea un pedido verificando precios y stock en el servidor, dentro de una transacción.
 * Usado por el chat (desde el carrito) y por el POS del panel.
 */
export async function createOrder(
  tenantId: string,
  lines: OrderLineInput[],
  info: Partial<CheckoutInput> & { channel: "CHAT" | "POS"; sessionId?: string; tableId?: string | null },
) {
  const wanted = lines.filter((l) => l.quantity > 0);
  if (wanted.length === 0) throw new Error("El pedido está vacío.");

  return db.transaction(async (tx) => {
    const ids = wanted.map((l) => l.productId);
    const rows = await tx
      .select()
      .from(products)
      .where(and(eq(products.tenantId, tenantId), inArray(products.id, ids), eq(products.active, true)))
      .for("update");
    const byId = new Map(rows.map((r) => [r.id, r]));

    let total = 0;
    const items = wanted.map((l) => {
      const p = byId.get(l.productId);
      if (!p) throw new Error("Uno de los platillos ya no está disponible.");
      if (p.stock < l.quantity) throw new Error(`Sólo quedan ${p.stock} de "${p.name}".`);
      total += Number(p.price) * l.quantity;
      return { productId: p.id, name: p.name, quantity: l.quantity, unitPrice: p.price };
    });

    let tableId = info.tableId ?? null;
    if (!tableId && info.tableNumber) {
      const t = await tx.query.restaurantTables.findFirst({
        where: (rt, { and, eq }) => and(eq(rt.tenantId, tenantId), eq(rt.number, info.tableNumber!)),
      });
      tableId = t?.id ?? null;
    }

    // Bloqueo por restaurante para numerar pedidos de forma consecutiva sin colisiones.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${tenantId}))`);
    const [{ next }] = await tx
      .select({ next: sql<number>`coalesce(max(${orders.number}), 1000) + 1` })
      .from(orders)
      .where(eq(orders.tenantId, tenantId));

    const [order] = await tx
      .insert(orders)
      .values({
        tenantId,
        number: Number(next),
        tableId,
        sessionId: info.sessionId ?? null,
        channel: info.channel,
        customerName: info.customerName?.slice(0, 100) ?? "",
        customerPhone: info.customerPhone?.slice(0, 30) ?? "",
        fulfillment: info.fulfillment ?? "DINE_IN",
        address: info.address?.slice(0, 300) ?? "",
        notes: info.notes?.slice(0, 500) ?? "",
        total: total.toFixed(2),
      })
      .returning();

    await tx.insert(orderItems).values(items.map((it) => ({ ...it, orderId: order.id })));
    for (const it of items) {
      await tx
        .update(products)
        .set({ stock: sql`${products.stock} - ${it.quantity}` })
        .where(and(eq(products.id, it.productId), eq(products.tenantId, tenantId)));
    }
    if (tableId && info.fulfillment !== "PICKUP" && info.fulfillment !== "DELIVERY") {
      await tx.execute(
        sql`update restaurant_tables set status = 'OCCUPIED' where id = ${tableId} and tenant_id = ${tenantId}`,
      );
    }
    return order;
  });
}

export async function checkoutCart(tenantId: string, sessionId: string, info: CheckoutInput) {
  const { lines } = await getCart(tenantId, sessionId);
  const order = await createOrder(
    tenantId,
    lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
    { ...info, channel: "CHAT", sessionId },
  );
  await clearCart(tenantId, sessionId);
  return order;
}

export async function getOrderWithItems(tenantId: string, orderId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return null;
  const order = await db.query.orders.findFirst({
    where: (o, { and, eq }) => and(eq(o.id, orderId), eq(o.tenantId, tenantId)),
  });
  if (!order) return null;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  return { ...order, items };
}

/* ------------------------------ reservas ------------------------------ */

export async function createBooking(
  tenantId: string,
  b: { name: string; phone: string; email?: string; date: string; time: string; people: number; source: "CHAT" | "STAFF" },
) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date)) throw new Error("Fecha inválida (usa AAAA-MM-DD).");
  if (!/^\d{2}:\d{2}$/.test(b.time)) throw new Error("Hora inválida (usa HH:MM).");
  if (new Date(`${b.date}T${b.time}:00`) < new Date(Date.now() - 60_000)) throw new Error("La fecha ya pasó.");
  if (b.people < 1 || b.people > 30) throw new Error("Número de personas inválido.");
  const [row] = await db
    .insert(bookings)
    .values({
      tenantId,
      name: b.name.slice(0, 100),
      phone: b.phone.slice(0, 30),
      email: (b.email ?? "").slice(0, 160),
      date: b.date,
      time: b.time,
      people: b.people,
      source: b.source,
    })
    .returning();
  return row;
}
