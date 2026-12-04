import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { aiUsage, chatSessions, orders, products, tenants, users } from "@/db/schema";
import { requireSuperAdmin } from "@/lib/auth";
import { money } from "@/lib/format";
import { PLANS } from "@/lib/plans";
import { Badge, Flash, type SP } from "@/components/ui";
import { deleteTenant, impersonate, resetUserPassword, updateTenant } from "../../actions";

const box = "rounded-[24px] border border-white/10 bg-white/[0.04] p-5";

export default async function TenantDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireSuperAdmin();
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [t] = await db.select().from(tenants).where(eq(tenants.id, id));
  if (!t) notFound();

  const [staff, usage, [p], [s], [o]] = await Promise.all([
    db.select().from(users).where(eq(users.tenantId, id)).orderBy(asc(users.createdAt)),
    db.select().from(aiUsage).where(eq(aiUsage.tenantId, id)).orderBy(desc(aiUsage.month)).limit(12),
    db.select({ n: count() }).from(products).where(eq(products.tenantId, id)),
    db.select({ n: count() }).from(chatSessions).where(eq(chatSessions.tenantId, id)),
    db.select({ n: count() }).from(orders).where(eq(orders.tenantId, id)),
  ]);
  const plan = PLANS[t.plan];

  return (
    <>
      <Link href="/admin" className="text-sm text-white/50 hover:text-white">← Restaurantes</Link>
      <div className="mb-6 mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">{t.name} <Badge value={t.status} /></h1>
          <p className="text-sm text-white/50">/r/{t.slug} · alta {t.createdAt.toLocaleDateString("es-MX")} · {t.currency}</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/r/${t.slug}`} target="_blank" className="btn bg-white/10">Ver app</Link>
          <form action={impersonate}><input type="hidden" name="id" value={t.id} /><button className="btn btn-lime">Entrar al panel</button></form>
        </div>
      </div>
      <Flash sp={sp} />

      <div className="grid gap-4 sm:grid-cols-3">
        {[["Platillos", `${p.n} / ${plan.maxProducts}`], ["Conversaciones IA", String(s.n)], ["Pedidos totales", String(o.n)]].map(([l, v]) => (
          <div key={l} className={box}><p className="text-sm text-white/50">{l}</p><p className="mt-1 text-2xl font-semibold">{v}</p></div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className={box}>
          <h2 className="mb-3 font-semibold">Plan y estado</h2>
          <form action={updateTenant} className="flex flex-wrap gap-2">
            <input type="hidden" name="id" value={t.id} />
            <select name="plan" defaultValue={t.plan} className="input w-44 text-black">{Object.entries(PLANS).map(([k, v]) => (<option key={k} value={k}>{v.label} · ${v.priceMonthly}</option>))}</select>
            <select name="status" defaultValue={t.status} className="input w-40 text-black"><option value="ACTIVE">Activo</option><option value="SUSPENDED">Suspendido</option></select>
            <button className="btn btn-lime">Guardar</button>
          </form>
          <h3 className="mb-2 mt-6 text-sm font-semibold text-white/70">Consumo de IA por mes</h3>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-white/5">
              {usage.map((u) => (<tr key={u.month}><td className="py-1.5">{u.month}</td><td>{u.messages.toLocaleString("es-MX")} msgs</td><td className="text-white/50">{(u.tokens / 1000).toFixed(1)}k tokens</td></tr>))}
              {usage.length === 0 && <tr><td className="py-2 text-white/40">Sin uso todavía</td></tr>}
            </tbody>
          </table>
        </section>

        <section className={box}>
          <h2 className="mb-3 font-semibold">Usuarios ({staff.length} / {plan.maxStaff})</h2>
          <ul className="space-y-3 text-sm">
            {staff.map((u) => (
              <li key={u.id} className="rounded-2xl bg-white/5 p-3">
                <div className="flex justify-between"><span>{u.name} · <span className="text-white/50">{u.role}</span></span><span className="text-white/50">{u.active ? "activo" : "inactivo"}</span></div>
                <p className="text-xs text-white/50">{u.email}</p>
                <form action={resetUserPassword} className="mt-2 flex gap-2">
                  <input type="hidden" name="tenantId" value={t.id} /><input type="hidden" name="userId" value={u.id} />
                  <input name="password" type="password" minLength={8} placeholder="Nueva contraseña" className="input py-1.5 text-black" required />
                  <button className="btn bg-white/10 px-3 text-xs">Restablecer</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-4 rounded-[24px] border border-rose-500/30 bg-rose-500/5 p-5">
        <h2 className="font-semibold text-rose-200">Zona peligrosa</h2>
        <p className="mt-1 text-sm text-white/50">Elimina el restaurante y TODOS sus datos (menú, pedidos, clientes, conversaciones). No se puede deshacer.</p>
        <form action={deleteTenant} className="mt-3 flex flex-wrap gap-2">
          <input type="hidden" name="id" value={t.id} />
          <input name="confirm" placeholder={`Escribe "${t.slug}" para confirmar`} className="input w-72 text-black" required />
          <button className="btn bg-rose-600 text-white">Eliminar definitivamente</button>
        </form>
      </section>
    </>
  );
}
