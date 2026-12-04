import {
  pgTable,
  pgEnum,
  uuid,
  text,
  varchar,
  integer,
  numeric,
  boolean,
  timestamp,
  jsonb,
  date,
  time,
  index,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/*  Plataforma (Super Admin)                                           */
/* ------------------------------------------------------------------ */

export const planEnum = pgEnum("plan", ["FREE", "PRO", "BUSINESS"]);
export const tenantStatusEnum = pgEnum("tenant_status", ["ACTIVE", "SUSPENDED"]);
export const roleEnum = pgEnum("role", ["SUPER_ADMIN", "OWNER", "ADMIN", "WAITER", "COOK"]);

export type Branding = {
  primary: string; // color principal (botones, acentos)
  accent: string; // color secundario del orbe
  logoUrl?: string;
  tagline?: string;
};

export const tenants = pgTable("tenants", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 60 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  plan: planEnum("plan").notNull().default("FREE"),
  status: tenantStatusEnum("status").notNull().default("ACTIVE"),
  branding: jsonb("branding").$type<Branding>().notNull().default({ primary: "#111111", accent: "#ff8a5b" }),
  agentName: varchar("agent_name", { length: 60 }).notNull().default("Agent"),
  agentInstructions: text("agent_instructions").notNull().default(""),
  currency: varchar("currency", { length: 3 }).notNull().default("USD"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // null sólo para SUPER_ADMIN (pertenece a la plataforma, no a un restaurante)
    tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 160 }).notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    role: roleEnum("role").notNull().default("WAITER"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("users_tenant_idx").on(t.tenantId)],
);

export const loginAttempts = pgTable("login_attempts", {
  identifier: varchar("identifier", { length: 200 }).primaryKey(),
  attempts: integer("attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Consumo mensual de IA por restaurante (para límites de plan y facturación). */
export const aiUsage = pgTable(
  "ai_usage",
  {
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    month: varchar("month", { length: 7 }).notNull(), // YYYY-MM
    messages: integer("messages").notNull().default(0),
    tokens: integer("tokens").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.tenantId, t.month] })],
);

/* ------------------------------------------------------------------ */
/*  Datos de cada restaurante (todas las tablas llevan tenant_id)      */
/* ------------------------------------------------------------------ */

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 100 }).notNull(),
    emoji: varchar("emoji", { length: 8 }).notNull().default("🍽️"),
    sort: integer("sort").notNull().default(0),
    active: boolean("active").notNull().default(true),
  },
  (t) => [index("categories_tenant_idx").on(t.tenantId)],
);

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description").notNull().default(""),
    price: numeric("price", { precision: 10, scale: 2 }).notNull(),
    compareAtPrice: numeric("compare_at_price", { precision: 10, scale: 2 }),
    imageUrl: text("image_url").notNull().default(""),
    rating: numeric("rating", { precision: 2, scale: 1 }).notNull().default("4.5"),
    prepMinutes: integer("prep_minutes").notNull().default(20),
    tags: text("tags").array().notNull().default([]),
    stock: integer("stock").notNull().default(50),
    minStock: integer("min_stock").notNull().default(5),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("products_tenant_idx").on(t.tenantId)],
);

export const tableStatusEnum = pgEnum("table_status", ["AVAILABLE", "OCCUPIED", "RESERVED"]);

export const restaurantTables = pgTable(
  "restaurant_tables",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    name: varchar("name", { length: 50 }).notNull(),
    capacity: integer("capacity").notNull(),
    status: tableStatusEnum("status").notNull().default("AVAILABLE"),
  },
  (t) => [uniqueIndex("tables_tenant_number_uq").on(t.tenantId, t.number)],
);

export const bookingStatusEnum = pgEnum("booking_status", ["PENDING", "CONFIRMED", "CANCELLED"]);

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 100 }).notNull(),
    phone: varchar("phone", { length: 30 }).notNull(),
    email: varchar("email", { length: 160 }).notNull().default(""),
    date: date("date").notNull(),
    time: time("time").notNull(),
    people: integer("people").notNull(),
    status: bookingStatusEnum("status").notNull().default("PENDING"),
    source: varchar("source", { length: 10 }).notNull().default("STAFF"), // STAFF | CHAT
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("bookings_tenant_idx").on(t.tenantId)],
);

export const orderStatusEnum = pgEnum("order_status", ["PENDING", "PREPARING", "READY", "DELIVERED", "PAID", "CANCELLED"]);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    tableId: uuid("table_id").references(() => restaurantTables.id, { onDelete: "set null" }),
    sessionId: uuid("session_id"),
    channel: varchar("channel", { length: 10 }).notNull().default("POS"), // POS | CHAT
    customerName: varchar("customer_name", { length: 100 }).notNull().default(""),
    customerPhone: varchar("customer_phone", { length: 30 }).notNull().default(""),
    fulfillment: varchar("fulfillment", { length: 10 }).notNull().default("DINE_IN"), // DINE_IN | PICKUP | DELIVERY
    address: text("address").notNull().default(""),
    status: orderStatusEnum("status").notNull().default("PENDING"),
    notes: text("notes").notNull().default(""),
    total: numeric("total", { precision: 10, scale: 2 }).notNull().default("0"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("orders_tenant_idx").on(t.tenantId, t.createdAt), uniqueIndex("orders_tenant_number_uq").on(t.tenantId, t.number)],
);

export const orderItems = pgTable("order_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
  name: varchar("name", { length: 120 }).notNull(),
  quantity: integer("quantity").notNull(),
  unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
});

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 100 }).notNull(),
    email: varchar("email", { length: 160 }).notNull().default(""),
    phone: varchar("phone", { length: 30 }).notNull().default(""),
    address: text("address").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("clients_tenant_idx").on(t.tenantId)],
);

export const suppliers = pgTable(
  "suppliers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 100 }).notNull(),
    contactName: varchar("contact_name", { length: 100 }).notNull().default(""),
    phone: varchar("phone", { length: 30 }).notNull().default(""),
    email: varchar("email", { length: 160 }).notNull().default(""),
  },
  (t) => [index("suppliers_tenant_idx").on(t.tenantId)],
);

export const bills = pgTable(
  "bills",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    supplierId: uuid("supplier_id").references(() => suppliers.id, { onDelete: "set null" }),
    concept: varchar("concept", { length: 160 }).notNull(),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    date: date("date").notNull(),
    status: varchar("status", { length: 10 }).notNull().default("PENDING"), // PENDING | PAID
  },
  (t) => [index("bills_tenant_idx").on(t.tenantId)],
);

/* ------------------------------------------------------------------ */
/*  Concierge IA: sesiones de chat de los comensales                   */
/* ------------------------------------------------------------------ */

export type CartLine = { productId: string; name: string; unitPrice: number; quantity: number; imageUrl: string };

export const chatSessions = pgTable(
  "chat_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    cart: jsonb("cart").$type<CartLine[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("chat_sessions_tenant_idx").on(t.tenantId)],
);

export type ChatPayload = { products?: ProductCard[]; orderId?: string; bookingId?: string };
export type ProductCard = {
  id: string;
  name: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  imageUrl: string;
  rating: number;
  prepMinutes: number;
};

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id").notNull().references(() => chatSessions.id, { onDelete: "cascade" }),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 10 }).notNull(), // user | assistant
    content: text("content").notNull(),
    payload: jsonb("payload").$type<ChatPayload>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("chat_messages_session_idx").on(t.sessionId, t.createdAt)],
);

export type Tenant = typeof tenants.$inferSelect;
export type User = typeof users.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Role = (typeof roleEnum.enumValues)[number];
export type Plan = (typeof planEnum.enumValues)[number];
export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];
