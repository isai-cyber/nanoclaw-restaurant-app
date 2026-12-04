"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, tenants, users } from "@/db/schema";
import { hashPassword, login, logout, startSession } from "@/lib/auth";
import { slugify } from "@/lib/format";

export type FormState = { error?: string } | undefined;

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Completa correo y contraseña." };
  const r = await login(email, password);
  if (!r.ok) return { error: r.error };
  redirect(r.user.role === "SUPER_ADMIN" ? "/admin" : "/dashboard");
}

const Signup = z.object({
  restaurant: z.string().trim().min(2, "Nombre del restaurante muy corto").max(120),
  name: z.string().trim().min(2, "Escribe tu nombre").max(120),
  email: z.string().trim().toLowerCase().email("Correo inválido"),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(100),
  slug: z.string().trim().optional(),
});

export async function signupAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = Signup.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.email, d.email));
  if (taken) return { error: "Ese correo ya tiene una cuenta. Inicia sesión." };

  let slug = slugify(d.slug || d.restaurant) || "restaurante";
  const reserved = ["admin", "api", "login", "signup", "dashboard", "r"];
  if (reserved.includes(slug)) slug += "-1";
  for (let i = 0; i < 20; i++) {
    const [exists] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.slug, slug));
    if (!exists) break;
    slug = `${slugify(d.slug || d.restaurant)}-${Math.floor(Math.random() * 900 + 100)}`;
  }

  const userId = await db.transaction(async (tx) => {
    const [t] = await tx
      .insert(tenants)
      .values({ slug, name: d.restaurant, branding: { primary: "#111111", accent: "#ff8a5b", tagline: "Dime tu antojo, yo me encargo del resto" } })
      .returning();
    await tx.insert(categories).values([
      { tenantId: t.id, name: "Platos fuertes", emoji: "🍽️", sort: 0 },
      { tenantId: t.id, name: "Bebidas", emoji: "🥤", sort: 1 },
      { tenantId: t.id, name: "Postres", emoji: "🍰", sort: 2 },
    ]);
    const [u] = await tx
      .insert(users)
      .values({ tenantId: t.id, email: d.email, name: d.name, role: "OWNER", passwordHash: await hashPassword(d.password) })
      .returning();
    return u.id;
  });

  await startSession(userId);
  redirect("/dashboard?welcome=1");
}

export async function logoutAction() {
  await logout();
  redirect("/login");
}
