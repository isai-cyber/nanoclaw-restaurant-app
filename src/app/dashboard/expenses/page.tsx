import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { bills, suppliers } from "@/db/schema";
import { MANAGER_ROLES, requireStaff } from "@/lib/auth";
import { money } from "@/lib/format";
import { Badge, Card, Flash, PageHeader, Stat, Table, type SP } from "@/components/ui";
import { deleteBill, deleteSupplier, saveBill, saveSupplier, toggleBill } from "../actions";

export default async function Expenses({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { tenant } = await requireStaff(MANAGER_ROLES);
  const [list, sups, [totals]] = await Promise.all([
    db.select({ b: bills, supplier: suppliers.name }).from(bills).leftJoin(suppliers, eq(bills.supplierId, suppliers.id)).where(eq(bills.tenantId, tenant.id)).orderBy(desc(bills.date)).limit(100),
    db.select().from(suppliers).where(eq(suppliers.tenantId, tenant.id)),
    db
      .select({
        pending: sql<string>`coalesce(sum(case when ${bills.status} = 'PENDING' then ${bills.amount} end), 0)`,
        month: sql<string>`coalesce(sum(case when date_trunc('month', ${bills.date}) = date_trunc('month', now()) then ${bills.amount} end), 0)`,
      })
      .from(bills)
      .where(eq(bills.tenantId, tenant.id)),
  ]);

  return (
    <>
      <PageHeader title="Gastos y proveedores" />
      <Flash sp={sp} />
      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <Stat emoji="📅" label="Gastos del mes" value={money(totals.month, tenant.currency)} />
        <Stat emoji="⏳" label="Por pagar" value={money(totals.pending, tenant.currency)} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Card title="Gastos">
          <Table head={["Fecha", "Concepto", "Proveedor", "Monto", "Estado", ""]} empty={list.length === 0}>
            {list.map(({ b, supplier }) => (
              <tr key={b.id}>
                <td className="py-2.5">{b.date}</td>
                <td className="py-2.5">{b.concept}</td>
                <td className="py-2.5 text-[var(--color-muted)]">{supplier ?? "—"}</td>
                <td className="py-2.5">{money(b.amount, tenant.currency)}</td>
                <td className="py-2.5">
                  <form action={toggleBill}><input type="hidden" name="id" value={b.id} /><button><Badge value={b.status === "PAID" ? "PAID" : "PENDING"} label={b.status === "PAID" ? "Pagado" : "Pendiente"} /></button></form>
                </td>
                <td className="py-2.5 text-right"><form action={deleteBill}><input type="hidden" name="id" value={b.id} /><button className="text-xs text-rose-600">Eliminar</button></form></td>
              </tr>
            ))}
          </Table>
        </Card>
        <div className="space-y-4">
          <Card title="Registrar gasto">
            <form action={saveBill} className="space-y-2.5">
              <input name="concept" placeholder="Concepto" className="input" required />
              <div className="flex gap-2">
                <input name="amount" type="number" step="0.01" min="0.01" placeholder="Monto" className="input" required />
                <input name="date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className="input" required />
              </div>
              <select name="supplierId" className="input"><option value="">Sin proveedor</option>{sups.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}</select>
              <select name="status" className="input"><option value="PENDING">Pendiente</option><option value="PAID">Pagado</option></select>
              <button className="btn btn-dark w-full">Guardar</button>
            </form>
          </Card>
          <Card title="Proveedores">
            <ul className="mb-3 space-y-1.5 text-sm">
              {sups.map((s) => (
                <li key={s.id} className="flex items-center justify-between rounded-xl bg-white/70 px-3 py-2">
                  <span>{s.name}<span className="block text-xs text-[var(--color-muted)]">{s.contactName} {s.phone}</span></span>
                  <form action={deleteSupplier}><input type="hidden" name="id" value={s.id} /><button className="text-xs text-rose-600">Eliminar</button></form>
                </li>
              ))}
            </ul>
            <form action={saveSupplier} className="space-y-2">
              <input name="name" placeholder="Nombre del proveedor" className="input" required />
              <div className="flex gap-2"><input name="contactName" placeholder="Contacto" className="input" /><input name="phone" placeholder="Teléfono" className="input" /></div>
              <input name="email" type="email" placeholder="Correo" className="input" />
              <button className="btn btn-light w-full">Agregar proveedor</button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
