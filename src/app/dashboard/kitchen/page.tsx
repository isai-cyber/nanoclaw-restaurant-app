import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders, restaurantTables } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { AutoRefresh } from "@/components/AutoRefresh";
import { PageHeader } from "@/components/ui";
import { setOrderStatus } from "../actions";

const COLS = [
  { status: "PENDING", title: "Nuevos", next: "PREPARING", action: "Empezar", tone: "from-amber-100" },
  { status: "PREPARING", title: "En preparación", next: "READY", action: "Marcar listo", tone: "from-sky-100" },
  { status: "READY", title: "Listos para entregar", next: "DELIVERED", action: "Entregado", tone: "from-lime-100" },
] as const;

export default async function Kitchen() {
  const { tenant } = await requireStaff(["OWNER", "ADMIN", "COOK"]);
  const list = await db
    .select({ o: orders, table: restaurantTables.name })
    .from(orders)
    .leftJoin(restaurantTables, eq(orders.tableId, restaurantTables.id))
    .where(and(eq(orders.tenantId, tenant.id), inArray(orders.status, ["PENDING", "PREPARING", "READY"])))
    .orderBy(asc(orders.createdAt));
  const items = list.length ? await db.select().from(orderItems).where(inArray(orderItems.orderId, list.map((l) => l.o.id))) : [];
  const now = Date.now();

  return (
    <>
      <AutoRefresh seconds={8} />
      <PageHeader title="Cocina" subtitle="Se actualiza sola cada pocos segundos" />
      <div className="grid gap-4 lg:grid-cols-3">
        {COLS.map((col) => {
          const rows = list.filter((l) => l.o.status === col.status);
          return (
            <section key={col.status} className="glass-strong rounded-[24px] p-4">
              <h2 className="mb-3 flex items-center justify-between font-semibold">{col.title}<span className="rounded-full bg-black/5 px-2.5 text-sm">{rows.length}</span></h2>
              <div className="space-y-3">
                {rows.map(({ o, table }) => {
                  const mins = Math.floor((now - o.createdAt.getTime()) / 60000);
                  return (
                    <article key={o.id} className={`rounded-2xl bg-gradient-to-b ${col.tone} to-white p-4 shadow-sm`}>
                      <div className="flex items-baseline justify-between">
                        <p className="text-lg font-bold">#{o.number}</p>
                        <p className={`text-xs ${mins > 20 ? "font-semibold text-rose-600" : "text-[var(--color-muted)]"}`}>hace {mins} min</p>
                      </div>
                      <p className="text-xs text-[var(--color-muted)]">{table ?? (o.fulfillment === "DELIVERY" ? "🛵 Domicilio" : "🥡 Para llevar")} · {o.channel === "CHAT" ? "🤖 IA" : "POS"}</p>
                      <ul className="mt-2 space-y-0.5 text-[15px]">
                        {items.filter((i) => i.orderId === o.id).map((i) => (<li key={i.id}><b>{i.quantity}×</b> {i.name}</li>))}
                      </ul>
                      {o.notes && <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-800">📝 {o.notes}</p>}
                      <form action={setOrderStatus} className="mt-3">
                        <input type="hidden" name="id" value={o.id} />
                        <input type="hidden" name="status" value={col.next} />
                        <input type="hidden" name="back" value="/dashboard/kitchen" />
                        <button className="btn btn-dark w-full py-2">{col.action}</button>
                      </form>
                    </article>
                  );
                })}
                {rows.length === 0 && <p className="py-6 text-center text-sm text-[var(--color-muted)]">Nada por aquí</p>}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
