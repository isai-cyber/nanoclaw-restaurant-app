import "dotenv/config";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const { tenants, users, categories, products, restaurantTables, bookings, suppliers, bills, clients } = schema;

const img = (id: string) => `https://images.unsplash.com/${id}?q=80&w=640&auto=format&fit=crop`;

type SeedProduct = {
  cat: string;
  name: string;
  description: string;
  price: string;
  compareAtPrice?: string;
  image: string;
  rating: string;
  prepMinutes: number;
  tags: string[];
};

const DEMOS: {
  slug: string;
  name: string;
  plan: schema.Plan;
  owner: { email: string; name: string };
  branding: schema.Branding;
  agentName: string;
  agentInstructions: string;
  categories: { name: string; emoji: string }[];
  products: SeedProduct[];
}[] = [
  {
    slug: "demo-burger-pizza",
    name: "Demo Burger & Pizza",
    plan: "PRO",
    owner: { email: "owner@demo.com", name: "Dueño Demo" },
    branding: { primary: "#111111", accent: "#ff8a5b", tagline: "Dime tu antojo, yo me encargo del resto" },
    agentName: "Agent",
    agentInstructions: "Promociona el combo Taco Tuesday los martes. Si piden algo saludable sugiere la ensalada bowl.",
    categories: [
      { name: "Pizzas", emoji: "🍕" },
      { name: "Hamburguesas", emoji: "🍔" },
      { name: "Saludable", emoji: "🥗" },
      { name: "Tacos", emoji: "🌮" },
      { name: "Postres", emoji: "🍫" },
    ],
    products: [
      { cat: "Pizzas", name: "Pepperoni Pizza", description: "Masa artesanal, mozzarella, pepperoni crujiente y albahaca.", price: "25.59", compareAtPrice: "28.79", image: img("photo-1628840042765-356cda07504e"), rating: "4.8", prepMinutes: 14, tags: ["pizza", "rápido", "popular"] },
      { cat: "Pizzas", name: "Margherita Pizza", description: "Tomate San Marzano, mozzarella fresca y albahaca.", price: "19.90", image: img("photo-1574071318508-1cdbab80d002"), rating: "4.7", prepMinutes: 12, tags: ["pizza", "vegetariano", "rápido"] },
      { cat: "Hamburguesas", name: "Pepperoni Burger", description: "Doble carne, cheddar fundido, pepperoni y salsa de la casa.", price: "12.99", compareAtPrice: "16.50", image: img("photo-1568901346375-23c9450c58cd"), rating: "4.6", prepMinutes: 13, tags: ["hamburguesa", "rápido", "popular"] },
      { cat: "Hamburguesas", name: "Smash Burger Clásica", description: "Carne smash, queso americano, pepinillos y pan brioche.", price: "10.50", image: img("photo-1550547660-d9450f859349"), rating: "4.5", prepMinutes: 10, tags: ["hamburguesa", "rápido", "económico"] },
      { cat: "Saludable", name: "Bowl Verde de Quinoa", description: "Quinoa, aguacate, edamame, pepino y aderezo de limón.", price: "13.40", image: img("photo-1512621776951-a57141f2eefd"), rating: "4.7", prepMinutes: 9, tags: ["saludable", "vegano", "ligero", "rápido"] },
      { cat: "Saludable", name: "Ensalada César con Pollo", description: "Lechuga romana, pollo a la parrilla, parmesano y crutones.", price: "11.80", image: img("photo-1550304943-4f24f54ddde9"), rating: "4.4", prepMinutes: 11, tags: ["saludable", "proteína"] },
      { cat: "Tacos", name: "Tacos al Pastor (3)", description: "Cerdo al pastor, piña, cebolla y cilantro en tortilla de maíz.", price: "8.90", image: img("photo-1551504734-5ee1c4a1479b"), rating: "4.9", prepMinutes: 8, tags: ["tacos", "taco tuesday", "económico", "rápido"] },
      { cat: "Tacos", name: "Tacos de Birria (3)", description: "Birria de res con consomé para remojar.", price: "11.50", image: img("photo-1599974579688-8dbdd335c77f"), rating: "4.8", prepMinutes: 12, tags: ["tacos", "picante"] },
      { cat: "Postres", name: "Volcán de Chocolate", description: "Bizcocho fluido de chocolate con helado de vainilla.", price: "7.50", image: img("photo-1606313564200-e75d5e30476c"), rating: "4.9", prepMinutes: 15, tags: ["postre", "dulce"] },
    ],
  },
  {
    slug: "sushi-zen",
    name: "Sushi Zen",
    plan: "FREE",
    owner: { email: "owner@sushizen.com", name: "Kenji Sato" },
    branding: { primary: "#1f2937", accent: "#f472b6", tagline: "Sushi fresco, pedido en segundos" },
    agentName: "Yuki",
    agentInstructions: "Recomienda maridar con té verde. Avisa que el pescado llega fresco cada mañana.",
    categories: [
      { name: "Rolls", emoji: "🍣" },
      { name: "Ramen", emoji: "🍜" },
    ],
    products: [
      { cat: "Rolls", name: "California Roll", description: "Cangrejo, aguacate y pepino.", price: "9.50", image: img("photo-1579584425555-c3ce17fd4351"), rating: "4.6", prepMinutes: 10, tags: ["sushi", "rápido"] },
      { cat: "Rolls", name: "Dragon Roll", description: "Camarón tempura, anguila y aguacate.", price: "14.90", image: img("photo-1617196034796-73dfa7b1fd56"), rating: "4.8", prepMinutes: 15, tags: ["sushi", "popular"] },
      { cat: "Ramen", name: "Tonkotsu Ramen", description: "Caldo de cerdo 12 h, chashu, huevo marinado.", price: "15.50", image: img("photo-1569718212165-3a8278d5f624"), rating: "4.9", prepMinutes: 18, tags: ["ramen", "caliente"] },
    ],
  },
];

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL no está configurada");
  const pg = postgres(url, { max: 1 });
  const db = drizzle(pg, { schema });

  const superEmail = (process.env.SUPERADMIN_EMAIL ?? "super@nanoclaw.app").toLowerCase();
  const superPass = process.env.SUPERADMIN_PASSWORD ?? "CambiaEsto123!";
  const exists = await db.select().from(users).where(eq(users.email, superEmail));
  if (exists.length === 0) {
    await db.insert(users).values({
      email: superEmail,
      passwordHash: await bcrypt.hash(superPass, 12),
      name: "Super Administrador",
      role: "SUPER_ADMIN",
      tenantId: null,
    });
    console.log(`✔ Super admin: ${superEmail}`);
  } else console.log(`• Super admin ya existe: ${superEmail}`);

  const demoPass = await bcrypt.hash("Demo12345!", 12);
  for (const d of DEMOS) {
    const [found] = await db.select().from(tenants).where(eq(tenants.slug, d.slug));
    if (found) {
      console.log(`• Restaurante ya existe: ${d.slug}`);
      continue;
    }
    const [t] = await db
      .insert(tenants)
      .values({ slug: d.slug, name: d.name, plan: d.plan, branding: d.branding, agentName: d.agentName, agentInstructions: d.agentInstructions })
      .returning();
    await db.insert(users).values({ tenantId: t.id, email: d.owner.email, name: d.owner.name, passwordHash: demoPass, role: "OWNER" });
    const cats = await db
      .insert(categories)
      .values(d.categories.map((c, i) => ({ tenantId: t.id, name: c.name, emoji: c.emoji, sort: i })))
      .returning();
    const catId = new Map(cats.map((c) => [c.name, c.id]));
    await db.insert(products).values(
      d.products.map((p) => ({
        tenantId: t.id,
        categoryId: catId.get(p.cat) ?? null,
        name: p.name,
        description: p.description,
        price: p.price,
        compareAtPrice: p.compareAtPrice ?? null,
        imageUrl: p.image,
        rating: p.rating,
        prepMinutes: p.prepMinutes,
        tags: p.tags,
        stock: 40,
        minStock: 5,
      })),
    );
    await db.insert(restaurantTables).values([1, 2, 3, 4, 5, 6].map((n) => ({ tenantId: t.id, number: n, name: `Mesa ${n}`, capacity: n % 3 === 0 ? 6 : n % 2 === 0 ? 4 : 2 })));
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    await db.insert(bookings).values({ tenantId: t.id, name: "Armando Isaí", phone: "555-0199", date: tomorrow, time: "20:00", people: 4, status: "CONFIRMED" });
    const [s] = await db.insert(suppliers).values({ tenantId: t.id, name: "Distribuidora Central", contactName: "Laura", phone: "555-0101" }).returning();
    await db.insert(bills).values({ tenantId: t.id, supplierId: s.id, concept: "Insumos semanales", amount: "320.00", date: new Date().toISOString().slice(0, 10) });
    await db.insert(clients).values({ tenantId: t.id, name: "Cliente Frecuente", phone: "555-0123", email: "cliente@example.com" });
    console.log(`✔ Restaurante ${d.name} → /r/${d.slug}  (login ${d.owner.email} / Demo12345!)`);
  }
  await pg.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
