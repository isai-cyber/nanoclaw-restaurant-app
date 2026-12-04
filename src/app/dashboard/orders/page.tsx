import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders, products, restaurantTables } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { ORDER_STATUS_LABEL, money } from "@/lib/format";
import { AutoRefresh } from "@/components/AutoRefresh";
import { SubmitButton } from "@/components/SubmitButton";
import { Badge, Card, Flash, PageHeader, Table, type SP } from "@/components/ui";
import { createPosOrder, setOrderStatus } from "../actions";

const NEXT: Record<string, { status: string; label: string } | undefined> = {
  PENDING: { status: "PREPARING", label: "A cocina" },
  PREPARING: { status: "READY", label: "Listo" },
  READY: { status: "DELIVERED", label: "Entregar" },
  DELIVERED: { status: "PAID", label: "Cobrar" },
};

export default async function OrdersPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { tenant } = await requireStaff(["OWNER", "ADMIN", "WAITER"]);
  const filter = typeof sp.status === "string" ? sp.status : "open";

  const statuses = filter === "open" ? (["PENDING", "PREPARING", "READY", "DELIVERED"] as const) : filter === "closed" ? (["PAID", "CANCELLED"] as const) : null;
  const [list, menu, tables] = await Promise.all([
    db
      .select({ o: orders, table: restaurantTables.name })
      .from(orders)
      .leftJoin(restaurantTables, eq(orders.tableId, restaurantTables.id))
      .where(and(eq(orders.tenantId, tenant.id), statuses ? inArray(orders.status, [...statuses]) : undefined))
      .orderBy(desc(orders.createdAt))
      .limit(60),
    db.select().from(products).where(and(eq(products.tenantId, tenant.id), eq(products.active, true))).orderBy(asc(products.name)),
    db.select().from(restaurantTables).where(eq(restaurantTables.tenantId, tenant.id)).orderBy(asc(restaurantTables.number)),
  ]);
  const items = list.length
    ? await db.select().from(orderItems).where(inArray(orderItems.orderId, list.map((l) => l.o.id)))
    : [];

  return (
    <>
      <AutoRefresh seconds={15} />
      <PageHeader title="Pedidos / POS" subtitle="Los pedidos del concierge IA llegan aquí automáticamente">
        <div className="flex gap-1 rounded-full bg-white/70 p-1 text-sm">
          {[["open", "Abiertos"], ["closed", "Cerrados"], ["all", "Todos"]].map(([k, l]) => (
            <a key={k} href={`?status=${k}`} className={`rounded-full px-4 py-1.5 ${filter === k ? "bg-[var(--color-ink)] text-white" : ""}`}>{l}</a>
          ))}
        </div>
      </PageHeader>
      <Flash sp={sp} />

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <Card>
          <Table head={["#", "Cliente / mesa", "Platillos", "Total", "Estado", ""]} empty={list.length === 0}>
            {list.map(({ o, table }) => (
              <tr key={o.id} className="align-top">
                <td className="py-3 font-semibold">#{o.number}<p className="text-xs font-normal text-[var(--color-muted)]">{o.channel === "CHAT" ? "🤖 IA" : "🧾 POS"}</p></td>
                <td className="py-3">
                  {o.customerName || "—"}
                  <p className="text-xs text-[var(--color-muted)]">{table ?? (o.fulfillment === "DELIVERY" ? `🛵 ${o.address}` : o.fulfillment === "PICKUP" ? "Para recoger" : "")} {o.customerPhone}</p>
                </td>
                <td className="py-3 text-xs">
                  {items.filter((i) => i.orderId === o.id).map((i) => (<div key={i.id}>{i.quantity}× {i.name}</div>))}
                  {o.notes && <p className="mt-1 italic text-[var(--color-muted)]">“{o.notes}”</p>}
                </td>
                <td className="py-3">{money(o.total, tenant.currency)}</td>
                <td className="py-3"><Badge value={o.status} label={ORDER_STATUS_LABEL[o.status]} /></td>
                <td className="py-3 text-right">
                  <div className="flex justify-end gap-1">
                    {NEXT[o.status] && (
                      <form action={setOrderStatus}>
                        <input type="hidden" name="id" value={o.id} />
                        <input type="hidden" name="status" value={NEXT[o.status]!.status} />
                        <button className="btn btn-dark px-3 py-1 text-xs">{NEXT[o.status]!.label}</button>
                      </form>
                    )}
                    {!["PAID", "CANCELLED"].includes(o.status) && (
                      <form action={setOrderStatus}>
                        <input type="hidden" name="id" value={o.id} />
                        <input type="hidden" name="status" value="CANCELLED" />
                        <button className="btn btn-danger px-3 py-1 text-xs">✕</button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        </Card>

        <Card title="Nuevo pedido (POS)">
          <form action={createPosOrder} className="space-y-3">
            <select name="tableId" className="input">
              <option value="">Para llevar / mostrador</option>
              {tables.map((t) => (
                <option key={t.id} value={t.id}>{t.name} · {t.capacity} pers. {t.status !== "AVAILABLE" ? `(${t.status === "OCCUPIED" ? "ocupada" : "reservada"})` : ""}</option>
              ))}
            </select>
            <input name="customerName" placeholder="Nombre del cliente (opcional)" className="input" />
            <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
              {menu.map((p) => (
                <label key={p.id} className="flex items-center gap-3 rounded-xl bg-white/70 px-3 py-2 text-sm">
                  <span className="flex-1">{p.name}<span className="block text-xs text-[var(--color-muted)]">{money(p.price, tenant.currency)} · stock {p.stock}</span></span>
                  <input type="number" name={`qty_${p.id}`} min={0} max={Math.min(50, p.stock)} defaultValue={0} className="input w-16 text-center" />
                </label>
              ))}
              {menu.length === 0 && <p className="text-sm text-[var(--color-muted)]">Agrega platillos en el menú.</p>}
            </div>
            <input name="notes" placeholder="Notas para cocina" className="input" />
            <SubmitButton pendingText="Enviando…">Enviar a cocina</SubmitButton>
          </form>
        </Card>
      </div>
    </>
  );
}
