import Link from "next/link";
import { and, count, desc, eq, gte, inArray, lte, sql, sum } from "drizzle-orm";
import { db } from "@/db";
import { aiUsage, bookings, orders, products, restaurantTables } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { ORDER_STATUS_LABEL, money } from "@/lib/format";
import { PLANS, currentMonth } from "@/lib/plans";
import { Badge, Card, Flash, PageHeader, Stat, type SP } from "@/components/ui";

export default async function Overview({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { tenant } = await requireStaff();
  const t = tenant.id;
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const today = startOfDay.toISOString().slice(0, 10);

  const [[sales], [active], tables, [bk], low, [usage], recent, week] = await Promise.all([
    db.select({ total: sum(orders.total), n: count() }).from(orders).where(and(eq(orders.tenantId, t), gte(orders.createdAt, startOfDay), sql`${orders.status} <> 'CANCELLED'`)),
    db.select({ n: count() }).from(orders).where(and(eq(orders.tenantId, t), inArray(orders.status, ["PENDING", "PREPARING", "READY"]))),
    db.select({ status: restaurantTables.status }).from(restaurantTables).where(eq(restaurantTables.tenantId, t)),
    db.select({ n: count() }).from(bookings).where(and(eq(bookings.tenantId, t), eq(bookings.date, today), sql`${bookings.status} <> 'CANCELLED'`)),
    db.select({ name: products.name, stock: products.stock, minStock: products.minStock }).from(products).where(and(eq(products.tenantId, t), lte(products.stock, products.minStock))).limit(6),
    db.select().from(aiUsage).where(and(eq(aiUsage.tenantId, t), eq(aiUsage.month, currentMonth()))),
    db.select().from(orders).where(eq(orders.tenantId, t)).orderBy(desc(orders.createdAt)).limit(8),
    db
      .select({ day: sql<string>`to_char(date_trunc('day', ${orders.createdAt}), 'YYYY-MM-DD')`, total: sum(orders.total) })
      .from(orders)
      .where(and(eq(orders.tenantId, t), gte(orders.createdAt, sql`now() - interval '6 days'`), sql`${orders.status} <> 'CANCELLED'`))
      .groupBy(sql`1`),
  ]);

  const occupied = tables.filter((x) => x.status === "OCCUPIED").length;
  const limit = PLANS[tenant.plan].aiMessagesPerMonth;
  const used = usage?.messages ?? 0;
  const days = [...Array(7)].map((_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86_400_000).toISOString().slice(0, 10);
    return { d, v: Number(week.find((w) => w.day === d)?.total ?? 0) };
  });
  const max = Math.max(1, ...days.map((d) => d.v));

  return (
    <>
      {sp.welcome && (
        <div className="glass-strong mb-5 rounded-[24px] p-5">
          <p className="font-semibold">¡Bienvenido! 🎉 Tu restaurante ya está en línea.</p>
          <p className="mt-1 text-sm text-[var(--color-muted)]">Agrega tus platillos en “Menú e inventario” y comparte el enlace <Link className="underline" href={`/r/${tenant.slug}`}>/r/{tenant.slug}</Link> con tus clientes.</p>
        </div>
      )}
      {sp.denied && <Flash sp={{ error: "No tienes permiso para esa sección." }} />}
      <PageHeader title="Resumen" subtitle={new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat emoji="💰" label="Ventas de hoy" value={money(sales?.total ?? 0, tenant.currency)} hint={`${sales?.n ?? 0} pedidos`} />
        <Stat emoji="🔥" label="Pedidos activos" value={String(active?.n ?? 0)} hint="Recibidos, en cocina o listos" />
        <Stat emoji="🪑" label="Mesas ocupadas" value={`${occupied}/${tables.length}`} />
        <Stat emoji="🤖" label="Mensajes IA del mes" value={`${used.toLocaleString("es-MX")}`} hint={`de ${limit.toLocaleString("es-MX")} · ${bk?.n ?? 0} reservas hoy`} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card title="Ventas últimos 7 días" className="xl:col-span-2">
          <div className="flex h-44 items-end gap-3">
            {days.map((d) => (
              <div key={d.d} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-[10px] text-[var(--color-muted)]">{d.v ? money(d.v, tenant.currency) : ""}</span>
                <div className="w-full rounded-t-xl bg-gradient-to-t from-[#ff8a5b] to-[#ffc6a8]" style={{ height: `${Math.max(4, (d.v / max) * 130)}px` }} />
                <span className="text-xs text-[var(--color-muted)]">{new Date(d.d + "T12:00:00").toLocaleDateString("es-MX", { weekday: "short" })}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Stock bajo">
          {low.length === 0 ? (
            <p className="text-sm text-[var(--color-muted)]">Todo en orden ✅</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {low.map((p) => (
                <li key={p.name} className="flex justify-between"><span>{p.name}</span><Badge value="CANCELLED" label={`${p.stock} uds`} /></li>
              ))}
            </ul>
          )}
          <div className="mt-5">
            <p className="text-xs text-[var(--color-muted)]">Uso de IA ({PLANS[tenant.plan].label})</p>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-black/5">
              <div className="h-full rounded-full bg-[var(--color-lime-strong)]" style={{ width: `${Math.min(100, (used / limit) * 100)}%` }} />
            </div>
          </div>
        </Card>
      </div>

      <Card title="Pedidos recientes" className="mt-4">
        <ul className="divide-y divide-black/5 text-sm">
          {recent.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="font-medium">#{o.number}</span>
              <span className="flex-1 truncate text-[var(--color-muted)]">{o.customerName || (o.channel === "CHAT" ? "Cliente (chat)" : "Mostrador")} · {o.channel === "CHAT" ? "🤖 IA" : "🧾 POS"}</span>
              <span>{money(o.total, tenant.currency)}</span>
              <Badge value={o.status} label={ORDER_STATUS_LABEL[o.status]} />
            </li>
          ))}
          {recent.length === 0 && <li className="py-6 text-center text-[var(--color-muted)]">Aún no hay pedidos.</li>}
        </ul>
      </Card>
    </>
  );
}
