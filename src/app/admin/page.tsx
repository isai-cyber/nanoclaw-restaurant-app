import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { aiUsage, orders, tenants, users } from "@/db/schema";
import { requireSuperAdmin } from "@/lib/auth";
import { money } from "@/lib/format";
import { PLANS, currentMonth } from "@/lib/plans";
import { Badge, Flash, type SP } from "@/components/ui";
import { createTenant, impersonate, updateTenant } from "./actions";

const box = "rounded-[24px] border border-white/10 bg-white/[0.04] p-5";

export default async function AdminHome({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  await requireSuperAdmin();
  const month = currentMonth();
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const rows = await db
    .select({
      t: tenants,
      owner: sql<string>`(select email from ${users} u where u.tenant_id = "tenants"."id" and u.role = 'OWNER' limit 1)`,
      ordersMonth: sql<number>`(select count(*)::int from ${orders} o where o.tenant_id = "tenants"."id" and o.created_at >= date_trunc('month', now()))`,
      gmvMonth: sql<string>`(select coalesce(sum(o.total), 0) from ${orders} o where o.tenant_id = "tenants"."id" and o.created_at >= date_trunc('month', now()) and o.status <> 'CANCELLED')`,
      aiMsgs: sql<number>`coalesce((select messages from ${aiUsage} a where a.tenant_id = "tenants"."id" and a.month = ${month}), 0)`,
    })
    .from(tenants)
    .where(q ? sql`${tenants.name} ilike ${"%" + q + "%"} or ${tenants.slug} ilike ${"%" + q + "%"}` : undefined)
    .orderBy(desc(tenants.createdAt));

  const active = rows.filter((r) => r.t.status === "ACTIVE");
  const mrr = active.reduce((a, r) => a + PLANS[r.t.plan].priceMonthly, 0);
  const totalAi = rows.reduce((a, r) => a + r.aiMsgs, 0);
  const gmv = rows.reduce((a, r) => a + Number(r.gmvMonth), 0);
  const [{ tokens }] = await db.select({ tokens: sql<number>`coalesce(sum(${aiUsage.tokens}), 0)::int` }).from(aiUsage).where(eq(aiUsage.month, month));

  const stats = [
    ["Restaurantes activos", `${active.length} / ${rows.length}`],
    ["MRR estimado", money(mrr)],
    ["Ventas procesadas (mes)", money(gmv)],
    ["Mensajes IA (mes)", `${totalAi.toLocaleString("es-MX")} · ${(tokens / 1000).toFixed(1)}k tokens`],
  ];

  return (
    <>
      <Flash sp={sp} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(([l, v]) => (
          <div key={l} className={box}>
            <p className="text-sm text-white/50">{l}</p>
            <p className="mt-2 text-2xl font-semibold">{v}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-[1fr_340px]">
        <section className={box}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Restaurantes</h2>
            <form className="flex gap-2"><input name="q" defaultValue={q} placeholder="Buscar…" className="input w-48 text-black" /><button className="btn bg-white/10">Buscar</button></form>
          </div>
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="text-xs text-white/40">
                <tr><th className="pb-3">Restaurante</th><th>Dueño</th><th>Plan</th><th>IA (mes)</th><th>Pedidos / ventas</th><th>Estado</th><th></th></tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {rows.map(({ t, owner, ordersMonth, gmvMonth, aiMsgs }) => {
                  const lim = PLANS[t.plan].aiMessagesPerMonth;
                  return (
                    <tr key={t.id}>
                      <td className="py-3"><Link href={`/admin/tenants/${t.id}`} className="font-medium hover:underline">{t.name}</Link><p className="text-xs text-white/40">/r/{t.slug}</p></td>
                      <td className="text-white/70">{owner}</td>
                      <td>
                        <form action={updateTenant} className="flex gap-1">
                          <input type="hidden" name="id" value={t.id} /><input type="hidden" name="back" value="/admin" />
                          <select name="plan" defaultValue={t.plan} className="rounded-lg bg-white/10 px-2 py-1 text-xs">
                            {Object.keys(PLANS).map((p) => (<option key={p} value={p} className="text-black">{p}</option>))}
                          </select>
                          <button className="rounded-lg bg-white/10 px-2 text-xs">✓</button>
                        </form>
                      </td>
                      <td>
                        <p className="text-xs">{aiMsgs} / {lim.toLocaleString("es-MX")}</p>
                        <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-white/10"><div className={`h-full ${aiMsgs >= lim ? "bg-rose-400" : "bg-[var(--color-lime)]"}`} style={{ width: `${Math.min(100, (aiMsgs / lim) * 100)}%` }} /></div>
                      </td>
                      <td className="text-xs">{ordersMonth} · {money(gmvMonth, t.currency)}</td>
                      <td><Badge value={t.status} /></td>
                      <td className="text-right">
                        <div className="flex justify-end gap-1">
                          <form action={impersonate}><input type="hidden" name="id" value={t.id} /><button className="rounded-full bg-[var(--color-lime)] px-3 py-1 text-xs font-medium text-black">Entrar</button></form>
                          <form action={updateTenant}>
                            <input type="hidden" name="id" value={t.id} /><input type="hidden" name="back" value="/admin" />
                            <input type="hidden" name="status" value={t.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"} />
                            <button className={`rounded-full px-3 py-1 text-xs ${t.status === "ACTIVE" ? "bg-rose-500/20 text-rose-200" : "bg-emerald-500/20 text-emerald-200"}`}>{t.status === "ACTIVE" ? "Suspender" : "Reactivar"}</button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {rows.length === 0 && <p className="py-8 text-center text-white/40">Sin resultados.</p>}
          </div>
        </section>

        <section className={box}>
          <h2 className="mb-4 text-lg font-semibold">Alta de restaurante</h2>
          <form action={createTenant} className="space-y-2.5 text-black">
            <input name="name" placeholder="Nombre del restaurante" className="input" required />
            <input name="slug" placeholder="slug-publico (opcional)" className="input" />
            <input name="ownerName" placeholder="Nombre del dueño" className="input" required />
            <input name="ownerEmail" type="email" placeholder="Correo del dueño" className="input" required />
            <input name="ownerPassword" type="password" minLength={8} placeholder="Contraseña inicial" className="input" required />
            <select name="plan" className="input">{Object.entries(PLANS).map(([k, p]) => (<option key={k} value={k}>{p.label} · ${p.priceMonthly}/mes</option>))}</select>
            <button className="btn btn-lime w-full">Crear restaurante</button>
          </form>
        </section>
      </div>
    </>
  );
}
