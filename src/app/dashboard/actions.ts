"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  bills,
  bookings,
  categories,
  clients,
  orders,
  products,
  restaurantTables,
  suppliers,
  tenants,
  users,
  type OrderStatus,
} from "@/db/schema";
import { MANAGER_ROLES, hashPassword, requireStaff } from "@/lib/auth";
import { PLANS } from "@/lib/plans";
import { createBooking, createOrder } from "@/lib/restaurant";

/* Todas las acciones obtienen el tenant de la sesión (nunca del formulario) y filtran por él. */

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => Number(f.get(k) ?? 0);
const id = (f: FormData, k = "id") => z.string().uuid().parse(f.get(k));

function done(path: string, msg?: string, isError = false): never {
  revalidatePath(path);
  redirect(msg ? `${path}?${isError ? "error" : "ok"}=${encodeURIComponent(msg)}` : path);
}

/* ------------------------------ pedidos ------------------------------ */

const STATUSES: OrderStatus[] = ["PENDING", "PREPARING", "READY", "DELIVERED", "PAID", "CANCELLED"];

export async function setOrderStatus(form: FormData) {
  const { tenant } = await requireStaff(["OWNER", "ADMIN", "WAITER", "COOK"]);
  const status = str(form, "status") as OrderStatus;
  if (!STATUSES.includes(status)) throw new Error("Estado inválido");
  const orderId = id(form);
  const [o] = await db
    .update(orders)
    .set({ status })
    .where(and(eq(orders.id, orderId), eq(orders.tenantId, tenant.id)))
    .returning();
  // Al cobrar o cancelar, libera la mesa.
  if (o?.tableId && (status === "PAID" || status === "CANCELLED")) {
    await db
      .update(restaurantTables)
      .set({ status: "AVAILABLE" })
      .where(and(eq(restaurantTables.id, o.tableId), eq(restaurantTables.tenantId, tenant.id)));
  }
  revalidatePath("/dashboard/kitchen");
  done(str(form, "back") || "/dashboard/orders");
}

export async function createPosOrder(form: FormData) {
  const { tenant } = await requireStaff(["OWNER", "ADMIN", "WAITER"]);
  const lines = [...form.entries()]
    .filter(([k, v]) => k.startsWith("qty_") && Number(v) > 0)
    .map(([k, v]) => ({ productId: k.slice(4), quantity: Math.min(50, Math.floor(Number(v))) }));
  const tableId = str(form, "tableId") || null;
  try {
    await createOrder(tenant.id, lines, {
      channel: "POS",
      tableId,
      fulfillment: tableId ? "DINE_IN" : "PICKUP",
      customerName: str(form, "customerName"),
      notes: str(form, "notes"),
    });
  } catch (e) {
    done("/dashboard/orders", e instanceof Error ? e.message : "Error al crear el pedido", true);
  }
  done("/dashboard/orders", "Pedido enviado a cocina");
}

/* ------------------------------ menú e inventario ------------------------------ */

export async function saveCategory(form: FormData) {
  const { tenant } = await requireStaff(MANAGER_ROLES);
  const name = str(form, "name");
  if (!name) done("/dashboard/menu", "Escribe un nombre", true);
  const values = { name: name.slice(0, 100), emoji: str(form, "emoji").slice(0, 8) || "🍽️" };
  const catId = str(form, "id");
  if (catId) await db.update(categories).set(values).where(and(eq(categories.id, catId), eq(categories.tenantId, tenant.id)));
  else await db.insert(categories).values({ ...values, tenantId: tenant.id });
  done("/dashboard/menu", "Categoría guardada");
}

export async function deleteCategory(form: FormData) {
  const { tenant } = await requireStaff(MANAGER_ROLES);
  await db.delete(categories).where(and(eq(categories.id, id(form)), eq(categories.tenantId, tenant.id)));
  done("/dashboard/menu", "Categoría eliminada");
}

const ProductForm = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000).default(""),
  price: z.coerce.number().positive().max(100000),
  compareAtPrice: z.union([z.literal(""), z.coerce.number().positive()]).optional(),
  categoryId: z.union([z.literal(""), z.string().uuid()]).optional(),
  imageUrl: z.union([z.literal(""), z.string().url().max(500)]).optional(),
  prepMinutes: z.coerce.number().int().min(1).max(240),
  stock: z.coerce.number().int().min(0).max(100000),
  minStock: z.coerce.number().int().min(0).max(100000),
  tags: z.string().max(300).default(""),
  active: z.string().optional(),
});

export async function saveProduct(form: FormData) {
  const { tenant } = await requireStaff(MANAGER_ROLES);
  const parsed = ProductForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) done("/dashboard/menu", `Revisa el campo "${String(parsed.error.issues[0].path[0])}"`, true);
  const p = parsed.data;

  let categoryId: string | null = p.categoryId || null;
  if (categoryId) {
    const [c] = await db.select({ id: categories.id }).from(categories).where(and(eq(categories.id, categoryId), eq(categories.tenantId, tenant.id)));
    categoryId = c?.id ?? null;
  }
  const values = {
    name: p.name,
    description: p.description,
    price: p.price.toFixed(2),
    compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice).toFixed(2) : null,
    categoryId,
    imageUrl: p.imageUrl ?? "",
    prepMinutes: p.prepMinutes,
    stock: p.stock,
    minStock: p.minStock,
    tags: p.tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 12),
    active: p.active === "on",
  };
  const productId = str(form, "id");
  if (productId) {
    await db.update(products).set(values).where(and(eq(products.id, productId), eq(products.tenantId, tenant.id)));
  } else {
    const [{ n }] = await db.select({ n: count() }).from(products).where(eq(products.tenantId, tenant.id));
    if (n >= PLANS[tenant.plan].maxProducts) done("/dashboard/menu", `Tu plan permite ${PLANS[tenant.plan].maxProducts} platillos. Mejora tu plan.`, true);
    await db.insert(products).values({ ...values, tenantId: tenant.id });
  }
  done("/dashboard/menu", "Platillo guardado");
}

export async function deleteProduct(form: FormData) {
  const { tenant } = await requireStaff(MANAGER_ROLES);
  await db.delete(products).where(and(eq(products.id, id(form)), eq(products.tenantId, tenant.id)));
  done("/dashboard/menu", "Platillo eliminado");
}

export async function adjustStock(form: FormData) {
  const { tenant } = await requireStaff(["OWNER", "ADMIN", "COOK"]);
  const stock = Math.max(0, Math.floor(num(form, "stock")));
  await db.update(products).set({ stock }).where(and(eq(products.id, id(form)), eq(products.tenantId, tenant.id)));
  done("/dashboard/menu", "Inventario actualizado");
}

/* ------------------------------ mesas y reservas ------------------------------ */

export async function saveTable(form: FormData) {
  const { tenant } = await requireStaff(MANAGER_ROLES);
  const number = Math.floor(num(form, "number"));
  const capacity = Math.floor(num(form, "capacity"));
  if (number < 1 || capacity < 1) done("/dashboard/tables", "Número y capacidad deben ser mayores a 0", true);
  try {
    await db.insert(restaurantTables).values({ tenantId: tenant.id, number, capacity, name: str(form, "name") || `Mesa ${number}` });
  } catch {
    done("/dashboard/tables", "Ya existe una mesa con ese número", true);
  }
  done("/dashboard/tables", "Mesa creada");
}

export async function setTableStatus(form: FormData) {
  const { tenant } = await requireStaff(["OWNER", "ADMIN", "WAITER"]);
  const status = z.enum(["AVAILABLE", "OCCUPIED", "RESERVED"]).parse(form.get("status"));
  await db.update(restaurantTables).set({ status }).where(and(eq(restaurantTables.id, id(form)), eq(restaurantTables.tenantId, tenant.id)));
  done("/dashboard/tables");
}

export async function deleteTable(form: FormData) {
  const { tenant } = await requireStaff(MANAGER_ROLES);
  await db.delete(restaurantTables).where(and(eq(restaurantTables.id, id(form)), eq(restaurantTables.tenantId, tenant.id)));
  done("/dashboard/tables", "Mesa eliminada");
}

export async function addBooking(form: FormData) {
  const { tenant } = await requireStaff(["OWNER", "ADMIN", "WAITER"]);
  try {
    await createBooking(tenant.id, {
      name: str(form, "name"),
      phone: str(form, "phone"),
      date: str(form, "date"),
      time: str(form, "time").slice(0, 5),
      people: Math.floor(num(form, "people")),
      source: "STAFF",
    });
  } catch (e) {
    done("/dashboard/tables", e instanceof Error ? e.message : "Error", true);
  }
  done("/dashboard/tables", "Reserva creada");
}

export async function setBookingStatus(form: FormData) {
  const { tenant } = await requireStaff(["OWNER", "ADMIN", "WAITER"]);
  const status = z.enum(["PENDING", "CONFIRMED", "CANCELLED"]).parse(form.get("status"));
  await db.update(bookings).set({ status }).where(and(eq(bookings.id, id(form)), eq(bookings.tenantId, tenant.id)));
  done("/dashboard/tables");
}

/* ------------------------------ clientes, proveedores, gastos ------------------------------ */

export async function saveClient(form: FormData) {
  const { tenant } = await requireStaff(["OWNER", "ADMIN", "WAITER"]);
  const name = str(form, "name");
  if (!name) done("/dashboard/customers", "El nombre es obligatorio", true);
  await db.insert(clients).values({ tenantId: tenant.id, name, email: str(form, "email"), phone: str(form, "phone"), address: str(form, "address") });
  done("/dashboard/customers", "Cliente guardado");
}

export async function deleteClient(form: FormData) {
  const { tenant } = await requireStaff(MANAGER_ROLES);
  await db.delete(clients).where(and(eq(clients.id, id(form)), eq(clients.tenantId, tenant.id)));
  done("/dashboard/customers", "Cliente eliminado");
}

export async function saveSupplier(form: FormData) {
  const { tenant } = await requireStaff(MANAGER_ROLES);
  const name = str(form, "name");
  if (!name) done("/dashboard/expenses", "El nombre es obligatorio", true);
  await db.insert(suppliers).values({ tenantId: tenant.id, name, contactName: str(form, "contactName"), phone: str(form, "phone"), email: str(form, "email") });
  done("/dashboard/expenses", "Proveedor guardado");
}

export async function deleteSupplier(form: FormData) {
  const { tenant } = await requireStaff(MANAGER_ROLES);
  await db.delete(suppliers).where(and(eq(suppliers.id, id(form)), eq(suppliers.tenantId, tenant.id)));
  done("/dashboard/expenses", "Proveedor eliminado");
}

export async function saveBill(form: FormData) {
  const { tenant } = await requireStaff(MANAGER_ROLES);
  const amount = num(form, "amount");
  const concept = str(form, "concept");
  const date = str(form, "date");
  if (!concept || !(amount > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) done("/dashboard/expenses", "Completa concepto, monto y fecha", true);
  let supplierId: string | null = str(form, "supplierId") || null;
  if (supplierId) {
    const [s] = await db.select({ id: suppliers.id }).from(suppliers).where(and(eq(suppliers.id, supplierId), eq(suppliers.tenantId, tenant.id)));
    supplierId = s?.id ?? null;
  }
  await db.insert(bills).values({ tenantId: tenant.id, concept, amount: amount.toFixed(2), date, supplierId, status: str(form, "status") === "PAID" ? "PAID" : "PENDING" });
  done("/dashboard/expenses", "Gasto registrado");
}

export async function toggleBill(form: FormData) {
  const { tenant } = await requireStaff(MANAGER_ROLES);
  await db
    .update(bills)
    .set({ status: sql`case when ${bills.status} = 'PAID' then 'PENDING' else 'PAID' end` })
    .where(and(eq(bills.id, id(form)), eq(bills.tenantId, tenant.id)));
  done("/dashboard/expenses");
}

export async function deleteBill(form: FormData) {
  const { tenant } = await requireStaff(MANAGER_ROLES);
  await db.delete(bills).where(and(eq(bills.id, id(form)), eq(bills.tenantId, tenant.id)));
  done("/dashboard/expenses", "Gasto eliminado");
}

/* ------------------------------ equipo ------------------------------ */

export async function addStaff(form: FormData) {
  const { tenant, user } = await requireStaff(MANAGER_ROLES);
  const role = z.enum(["ADMIN", "WAITER", "COOK"]).safeParse(form.get("role"));
  const email = str(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!role.success || !z.string().email().safeParse(email).success || password.length < 8 || !str(form, "name")) {
    done("/dashboard/team", "Datos inválidos (contraseña mínima de 8 caracteres)", true);
  }
  if (role.data === "ADMIN" && user.role !== "OWNER" && user.role !== "SUPER_ADMIN") done("/dashboard/team", "Sólo el dueño puede crear administradores", true);
  const [{ n }] = await db.select({ n: count() }).from(users).where(eq(users.tenantId, tenant.id));
  if (n >= PLANS[tenant.plan].maxStaff) done("/dashboard/team", `Tu plan permite ${PLANS[tenant.plan].maxStaff} usuarios.`, true);
  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (exists) done("/dashboard/team", "Ese correo ya está registrado", true);
  await db.insert(users).values({ tenantId: tenant.id, email, name: str(form, "name"), role: role.data, passwordHash: await hashPassword(password) });
  done("/dashboard/team", "Usuario creado");
}

export async function toggleStaff(form: FormData) {
  const { tenant, user } = await requireStaff(MANAGER_ROLES);
  const target = id(form);
  if (target === user.id) done("/dashboard/team", "No puedes desactivarte a ti mismo", true);
  await db
    .update(users)
    .set({ active: sql`not ${users.active}` })
    // Nunca se toca al dueño desde aquí.
    .where(and(eq(users.id, target), eq(users.tenantId, tenant.id), sql`${users.role} <> 'OWNER'`));
  done("/dashboard/team");
}

/* ------------------------------ ajustes ------------------------------ */

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export async function saveSettings(form: FormData) {
  const { tenant } = await requireStaff(MANAGER_ROLES);
  const primary = hex.safeParse(str(form, "primary"));
  const accent = hex.safeParse(str(form, "accent"));
  const logo = str(form, "logoUrl");
  await db
    .update(tenants)
    .set({
      name: str(form, "name").slice(0, 120) || tenant.name,
      currency: /^[A-Z]{3}$/.test(str(form, "currency")) ? str(form, "currency") : tenant.currency,
      agentName: str(form, "agentName").slice(0, 60) || "Agent",
      agentInstructions: str(form, "agentInstructions").slice(0, 2000),
      branding: {
        primary: primary.success ? primary.data : tenant.branding.primary,
        accent: accent.success ? accent.data : tenant.branding.accent,
        tagline: str(form, "tagline").slice(0, 120),
        logoUrl: z.string().url().safeParse(logo).success ? logo : undefined,
      },
    })
    .where(eq(tenants.id, tenant.id));
  done("/dashboard/settings", "Ajustes guardados");
}
