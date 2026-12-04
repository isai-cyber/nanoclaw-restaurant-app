import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { chatMessages } from "@/db/schema";
import { fail, json } from "@/lib/api";
import { getActiveTenantBySlug, getOrCreateSession } from "@/lib/restaurant";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tenant = await getActiveTenantBySlug(slug);
  if (!tenant) return fail("Restaurante no encontrado", 404);
  const sessionId = new URL(req.url).searchParams.get("sessionId");
  const session = await getOrCreateSession(tenant.id, sessionId);
  const messages = await db
    .select({ id: chatMessages.id, role: chatMessages.role, content: chatMessages.content, payload: chatMessages.payload })
    .from(chatMessages)
    .where(eq(chatMessages.sessionId, session.id))
    .orderBy(asc(chatMessages.createdAt));
  const total = session.cart.reduce((a, l) => a + l.unitPrice * l.quantity, 0);
  return json({ sessionId: session.id, messages, cart: { lines: session.cart, total: Math.round(total * 100) / 100 } });
}
