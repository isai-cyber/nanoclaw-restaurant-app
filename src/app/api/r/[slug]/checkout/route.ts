import { z } from "zod";
import { fail, json, parseBody } from "@/lib/api";
import { checkoutCart, getActiveTenantBySlug, getOrCreateSession } from "@/lib/restaurant";

const Body = z.object({
  sessionId: z.string().uuid(),
  customerName: z.string().trim().min(1).max(100),
  customerPhone: z.string().trim().min(5).max(30),
  fulfillment: z.enum(["DINE_IN", "PICKUP", "DELIVERY"]),
  address: z.string().max(300).optional(),
  tableNumber: z.number().int().positive().optional(),
  notes: z.string().max(500).optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tenant = await getActiveTenantBySlug(slug);
  if (!tenant) return fail("Restaurante no encontrado", 404);
  const body = await parseBody(req, Body);
  if (!body) return fail("Completa nombre y teléfono");
  if (body.fulfillment === "DELIVERY" && !body.address?.trim()) return fail("Falta la dirección de entrega");
  const session = await getOrCreateSession(tenant.id, body.sessionId);
  try {
    const { sessionId: _s, ...info } = body;
    const order = await checkoutCart(tenant.id, session.id, info);
    return json({ orderId: order.id, number: order.number });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "No se pudo crear el pedido");
  }
}
