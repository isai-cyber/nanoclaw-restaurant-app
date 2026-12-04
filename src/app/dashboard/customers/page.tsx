import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { clients, orders } from "@/db/schema";
import { MANAGER_ROLES, requireStaff } from "@/lib/auth";
import { money } from "@/lib/format";
import { Card, Flash, PageHeader, Table, type SP } from "@/components/ui";
import { deleteClient, saveClient } from "../actions";

export default async function Customers({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { tenant, user, impersonating } = await requireStaff(["OWNER", "ADMIN", "WAITER"]);
  const manager = impersonating || MANAGER_ROLES.includes(user.role);
  const [list, chatCustomers] = await Promise.all([
    db.select().from(clients).where(eq(clients.tenantId, tenant.id)).orderBy(desc(clients.createdAt)),
    // Clientes que pidieron por el concierge IA (agrupados por teléfono)
    db
      .select({ name: sql<string>`max(${orders.customerName})`, phone: orders.customerPhone, n: sql<number>`count(*)::int`, total: sql<string>`sum(${orders.total})` })
      .from(orders)
      .where(sql`${orders.tenantId} = ${tenant.id} and ${orders.customerPhone} <> '' and ${orders.status} <> 'CANCELLED'`)
      .groupBy(orders.customerPhone)
      .orderBy(sql`sum(${orders.total}) desc`)
      .limit(20),
  ]);

  return (
    <>
      <PageHeader title="Clientes" />
      <Flash sp={sp} />
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card title="Directorio">
            <Table head={["Nombre", "Contacto", "Dirección", ""]} empty={list.length === 0}>
              {list.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 font-medium">{c.name}</td>
                  <td className="py-2.5">{c.phone}<p className="text-xs text-[var(--color-muted)]">{c.email}</p></td>
                  <td className="py-2.5 text-xs">{c.address}</td>
                  <td className="py-2.5 text-right">{manager && (<form action={deleteClient}><input type="hidden" name="id" value={c.id} /><button className="text-xs text-rose-600">Eliminar</button></form>)}</td>
                </tr>
              ))}
            </Table>
          </Card>
          <Card title="Mejores clientes por pedidos">
            <Table head={["Cliente", "Teléfono", "Pedidos", "Total gastado"]} empty={chatCustomers.length === 0}>
              {chatCustomers.map((c) => (
                <tr key={c.phone}><td className="py-2.5">{c.name}</td><td className="py-2.5">{c.phone}</td><td className="py-2.5">{c.n}</td><td className="py-2.5">{money(c.total, tenant.currency)}</td></tr>
              ))}
            </Table>
          </Card>
        </div>
        <Card title="Nuevo cliente">
          <form action={saveClient} className="space-y-2.5">
            <input name="name" placeholder="Nombre" className="input" required />
            <input name="phone" placeholder="Teléfono" className="input" />
            <input name="email" type="email" placeholder="Correo" className="input" />
            <input name="address" placeholder="Dirección" className="input" />
            <button className="btn btn-dark w-full">Guardar</button>
          </form>
        </Card>
      </div>
    </>
  );
}
