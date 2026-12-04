import { z } from "zod";
import { and, asc, count, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { aiUsage, chatMessages } from "@/db/schema";
import { fail, json, parseBody } from "@/lib/api";
import { PLANS, currentMonth } from "@/lib/plans";
import { getActiveTenantBySlug, getCart, getOrCreateSession } from "@/lib/restaurant";
import { runConcierge } from "@/agent/graph";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({ sessionId: z.string().nullish(), message: z.string().trim().min(1).max(1000) });

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tenant = await getActiveTenantBySlug(slug);
  if (!tenant) return fail("Restaurante no encontrado", 404);
  const body = await parseBody(req, Body);
  if (!body) return fail("Mensaje inválido");

  // Límite mensual de mensajes IA según el plan del restaurante.
  const month = currentMonth();
  const [usage] = await db
    .select()
    .from(aiUsage)
    .where(and(eq(aiUsage.tenantId, tenant.id), eq(aiUsage.month, month)));
  if ((usage?.messages ?? 0) >= PLANS[tenant.plan].aiMessagesPerMonth) {
    return fail("El asistente no está disponible por ahora. Puedes pedir directamente al personal 🙏", 429);
  }

  const session = await getOrCreateSession(tenant.id, body.sessionId);

  // Anti-abuso: máximo 12 mensajes por minuto por sesión.
  const [{ recent }] = await db
    .select({ recent: count() })
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.sessionId, session.id),
        eq(chatMessages.role, "user"),
        gt(chatMessages.createdAt, sql`now() - interval '1 minute'`),
      ),
    );
  if (recent >= 12) return fail("Vas muy rápido, espera unos segundos ⏳", 429);

  const history = await db
    .select({ role: chatMessages.role, content: chatMessages.content })
    .from(chatMessages)
    .where(eq(chatMessages.sessionId, session.id))
    .orderBy(asc(chatMessages.createdAt));

  let result;
  try {
    result = await runConcierge({
      tenant,
      sessionId: session.id,
      history: history.map((h) => ({ role: h.role as "user" | "assistant", content: h.content })),
      message: body.message,
    });
  } catch (e) {
    console.error("[concierge]", e);
    return fail("El asistente tuvo un problema. Intenta de nuevo en un momento.", 502);
  }

  await db.insert(chatMessages).values([
    { sessionId: session.id, tenantId: tenant.id, role: "user", content: body.message },
    {
      sessionId: session.id,
      tenantId: tenant.id,
      role: "assistant",
      content: result.reply,
      payload: { products: result.products, orderId: result.orderId, bookingId: result.bookingId },
    },
  ]);
  await db
    .insert(aiUsage)
    .values({ tenantId: tenant.id, month, messages: 1, tokens: result.tokens })
    .onConflictDoUpdate({
      target: [aiUsage.tenantId, aiUsage.month],
      set: { messages: sql`${aiUsage.messages} + 1`, tokens: sql`${aiUsage.tokens} + ${result.tokens}` },
    });

  return json({
    sessionId: session.id,
    reply: result.reply,
    products: result.products,
    orderId: result.orderId ?? null,
    bookingId: result.bookingId ?? null,
    cart: await getCart(tenant.id, session.id),
  });
}
