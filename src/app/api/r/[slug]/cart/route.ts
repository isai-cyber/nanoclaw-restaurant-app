import { z } from "zod";
import { fail, json, parseBody } from "@/lib/api";
import { getActiveTenantBySlug, getOrCreateSession, updateCart } from "@/lib/restaurant";

const Body = z.object({ sessionId: z.string().nullish(), productId: z.string().uuid(), delta: z.number().int().min(-99).max(20) });

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tenant = await getActiveTenantBySlug(slug);
  if (!tenant) return fail("Restaurante no encontrado", 404);
  const body = await parseBody(req, Body);
  if (!body) return fail("Datos inválidos");
  const session = await getOrCreateSession(tenant.id, body.sessionId);
  try {
    const cart = await updateCart(tenant.id, session.id, body.productId, body.delta);
    return json({ sessionId: session.id, cart });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "No se pudo actualizar el carrito");
  }
}
