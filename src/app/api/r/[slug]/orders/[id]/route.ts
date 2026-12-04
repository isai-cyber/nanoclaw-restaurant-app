import { fail, json } from "@/lib/api";
import { getActiveTenantBySlug, getOrderWithItems } from "@/lib/restaurant";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const tenant = await getActiveTenantBySlug(slug);
  if (!tenant) return fail("Restaurante no encontrado", 404);
  const order = await getOrderWithItems(tenant.id, id);
  if (!order) return fail("Pedido no encontrado", 404);
  return json({ id: order.id, number: order.number, status: order.status, total: order.total, fulfillment: order.fulfillment, createdAt: order.createdAt, items: order.items.map((i) => ({ name: i.name, quantity: i.quantity, unitPrice: i.unitPrice })) });
}
