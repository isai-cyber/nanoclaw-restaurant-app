import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { loginAttempts, tenants, users, type Role, type Tenant, type User } from "@/db/schema";

const COOKIE = "nc_session";
const MAX_AGE = 60 * 60 * 12; // 12 h
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

type SessionPayload = { uid: string; act?: string | null };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET debe tener al menos 32 caracteres");
  return new TextEncoder().encode(s);
}

export const hashPassword = (plain: string) => bcrypt.hash(plain, 12);

async function writeSession(payload: SessionPayload) {
  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

async function readSession(): Promise<SessionPayload | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function logout() {
  (await cookies()).delete(COOKIE);
}

/* ---------------------------- login ---------------------------- */

async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
}

export type LoginResult = { ok: true; user: User } | { ok: false; error: string };

export async function login(emailRaw: string, password: string): Promise<LoginResult> {
  const email = emailRaw.trim().toLowerCase();
  const identifier = `${await clientIp()}|${email}`;

  const [attempt] = await db.select().from(loginAttempts).where(eq(loginAttempts.identifier, identifier));
  if (attempt?.lockedUntil && attempt.lockedUntil > new Date()) {
    return { ok: false, error: `Demasiados intentos. Intenta de nuevo en ${LOCK_MINUTES} minutos.` };
  }

  const [user] = await db.select().from(users).where(eq(users.email, email));
  // Compara siempre contra un hash para no revelar si el correo existe (timing).
  const valid = await bcrypt.compare(password, user?.passwordHash ?? "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva");

  if (!user || !valid || !user.active) {
    const attempts = (attempt?.attempts ?? 0) + 1;
    const lockedUntil = attempts >= MAX_ATTEMPTS ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null;
    await db
      .insert(loginAttempts)
      .values({ identifier, attempts, lockedUntil })
      .onConflictDoUpdate({
        target: loginAttempts.identifier,
        set: { attempts: lockedUntil ? 0 : attempts, lockedUntil, updatedAt: sql`now()` },
      });
    return { ok: false, error: "Correo o contraseña incorrectos." };
  }

  if (user.tenantId) {
    const [tenant] = await db.select().from(tenants).where(eq(tenants.id, user.tenantId));
    if (tenant?.status !== "ACTIVE") return { ok: false, error: "Esta cuenta está suspendida. Contacta a soporte." };
  }

  await db.delete(loginAttempts).where(eq(loginAttempts.identifier, identifier));
  await writeSession({ uid: user.id });
  return { ok: true, user };
}

/** Inicia sesión directamente (tras el registro de un restaurante nuevo). */
export async function startSession(userId: string) {
  await writeSession({ uid: userId });
}

/* ---------------------------- guards ---------------------------- */

export type StaffContext = {
  user: User;
  tenant: Tenant;
  /** true cuando un super admin está operando dentro de un restaurante */
  impersonating: boolean;
};

export async function currentUser(): Promise<{ user: User; act: string | null } | null> {
  const s = await readSession();
  if (!s) return null;
  const [user] = await db.select().from(users).where(eq(users.id, s.uid));
  if (!user || !user.active) return null;
  return { user, act: s.act ?? null };
}

/** Exige un usuario del restaurante (o un super admin suplantando). Todo dato se filtra por `tenant.id`. */
export async function requireStaff(allowed?: Role[]): Promise<StaffContext> {
  const cu = await currentUser();
  if (!cu) redirect("/login");
  const { user, act } = cu;

  let tenantId = user.tenantId;
  let impersonating = false;
  if (user.role === "SUPER_ADMIN") {
    if (!act) redirect("/admin");
    tenantId = act;
    impersonating = true;
  }
  if (!tenantId) redirect("/login");

  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId));
  if (!tenant) redirect("/login");
  // (Las cookies no se pueden borrar desde un Server Component; basta con sacar al usuario.)
  if (tenant.status !== "ACTIVE" && !impersonating) redirect("/login?suspended=1");
  if (allowed && !impersonating && !allowed.includes(user.role)) redirect("/dashboard?denied=1");
  return { user, tenant, impersonating };
}

export async function requireSuperAdmin(): Promise<User> {
  const cu = await currentUser();
  if (!cu) redirect("/login");
  if (cu.user.role !== "SUPER_ADMIN") redirect("/dashboard");
  return cu.user;
}

/** El super admin entra al panel de un restaurante (o sale con `null`). */
export async function setImpersonation(tenantId: string | null) {
  const user = await requireSuperAdmin();
  await writeSession({ uid: user.id, act: tenantId });
}

export const STAFF_ROLES: Role[] = ["OWNER", "ADMIN", "WAITER", "COOK"];
export const MANAGER_ROLES: Role[] = ["OWNER", "ADMIN"];
