"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { categories, tenants, users } from "@/db/schema";
import { hashPassword, requireSuperAdmin, setImpersonation } from "@/lib/auth";
import { slugify } from "@/lib/format";

/* Acciones exclusivas del super administrador de la plataforma. */

const uuid = z.string().uuid();
function back(path: string, msg: string, err = false): never {
  revalidatePath("/admin", "layout");
  redirect(`${path}?${err ? "error" : "ok"}=${encodeURIComponent(msg)}`);
}

export async function createTenant(form: FormData) {
  await requireSuperAdmin();
  const data = z
    .object({
      name: z.string().trim().min(2).max(120),
      ownerName: z.string().trim().min(2).max(120),
      ownerEmail: z.string().trim().toLowerCase().email(),
      ownerPassword: z.string().min(8).max(100),
      plan: z.enum(["FREE", "PRO", "BUSINESS"]),
    })
    .safeParse(Object.fromEntries(form));
  if (!data.success) back("/admin", "Datos inválidos: revisa correo y contraseña (mín. 8)", true);
  const d = data.data;
  const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.email, d.ownerEmail));
  if (taken) back("/admin", "Ese correo ya existe", true);

  let slug = slugify(String(form.get("slug") || d.name)) || "restaurante";
  const [dup] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.slug, slug));
  if (dup) slug = `${slug}-${Math.floor(Math.random() * 900 + 100)}`;

  await db.transaction(async (tx) => {
    const [t] = await tx.insert(tenants).values({ name: d.name, slug, plan: d.plan }).returning();
    await tx.insert(categories).values({ tenantId: t.id, name: "Platos fuertes", emoji: "🍽️" });
    await tx.insert(users).values({ tenantId: t.id, email: d.ownerEmail, name: d.ownerName, role: "OWNER", passwordHash: await hashPassword(d.ownerPassword) });
  });
  back("/admin", `Restaurante creado: /r/${slug}`);
}

export async function updateTenant(form: FormData) {
  await requireSuperAdmin();
  const id = uuid.parse(form.get("id"));
  const plan = z.enum(["FREE", "PRO", "BUSINESS"]).safeParse(form.get("plan"));
  const status = z.enum(["ACTIVE", "SUSPENDED"]).safeParse(form.get("status"));
  await db
    .update(tenants)
    .set({ ...(plan.success && { plan: plan.data }), ...(status.success && { status: status.data }) })
    .where(eq(tenants.id, id));
  back(String(form.get("back") || `/admin/tenants/${id}`), "Restaurante actualizado");
}

export async function deleteTenant(form: FormData) {
  await requireSuperAdmin();
  const id = uuid.parse(form.get("id"));
  const [t] = await db.select().from(tenants).where(eq(tenants.id, id));
  if (!t) back("/admin", "No existe", true);
  if (String(form.get("confirm")) !== t.slug) back(`/admin/tenants/${id}`, "Escribe el slug exacto para confirmar", true);
  await db.delete(tenants).where(eq(tenants.id, id)); // cascada: borra todos sus datos
  back("/admin", `Restaurante ${t.name} eliminado`);
}

export async function resetUserPassword(form: FormData) {
  await requireSuperAdmin();
  const tenantId = uuid.parse(form.get("tenantId"));
  const userId = uuid.parse(form.get("userId"));
  const pw = String(form.get("password") ?? "");
  if (pw.length < 8) back(`/admin/tenants/${tenantId}`, "Mínimo 8 caracteres", true);
  await db.update(users).set({ passwordHash: await hashPassword(pw), active: true }).where(and(eq(users.id, userId), eq(users.tenantId, tenantId)));
  back(`/admin/tenants/${tenantId}`, "Contraseña restablecida");
}

export async function impersonate(form: FormData) {
  const id = uuid.parse(form.get("id"));
  await setImpersonation(id);
  redirect("/dashboard");
}

export async function stopImpersonation() {
  await setImpersonation(null);
  redirect("/admin");
}

export async function createSuperAdmin(form: FormData) {
  await requireSuperAdmin();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const pw = String(form.get("password") ?? "");
  const name = String(form.get("name") ?? "").trim();
  if (!z.string().email().safeParse(email).success || pw.length < 10 || !name) back("/admin/admins", "Datos inválidos (contraseña mínima 10)", true);
  const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (taken) back("/admin/admins", "Ese correo ya existe", true);
  await db.insert(users).values({ email, name, role: "SUPER_ADMIN", tenantId: null, passwordHash: await hashPassword(pw) });
  back("/admin/admins", "Super admin creado");
}

export async function toggleSuperAdmin(form: FormData) {
  const me = await requireSuperAdmin();
  const id = uuid.parse(form.get("id"));
  if (id === me.id) back("/admin/admins", "No puedes desactivarte a ti mismo", true);
  const [u] = await db.select().from(users).where(and(eq(users.id, id), eq(users.role, "SUPER_ADMIN")));
  if (u) await db.update(users).set({ active: !u.active }).where(eq(users.id, id));
  back("/admin/admins", "Actualizado");
}
