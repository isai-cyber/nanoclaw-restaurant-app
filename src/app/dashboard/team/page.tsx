import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { MANAGER_ROLES, requireStaff } from "@/lib/auth";
import { PLANS } from "@/lib/plans";
import { Badge, Card, Flash, PageHeader, Table, type SP } from "@/components/ui";
import { addStaff, toggleStaff } from "../actions";

const ROLE_LABEL: Record<string, string> = { OWNER: "Dueño", ADMIN: "Administrador", WAITER: "Mesero", COOK: "Cocina" };

export default async function Team({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { tenant, user } = await requireStaff(MANAGER_ROLES);
  const list = await db.select().from(users).where(eq(users.tenantId, tenant.id)).orderBy(asc(users.createdAt));

  return (
    <>
      <PageHeader title="Equipo" subtitle={`${list.length} de ${PLANS[tenant.plan].maxStaff} usuarios en tu plan`} />
      <Flash sp={sp} />
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Card>
          <Table head={["Nombre", "Correo", "Rol", "Estado", ""]}>
            {list.map((u) => (
              <tr key={u.id}>
                <td className="py-2.5 font-medium">{u.name}</td>
                <td className="py-2.5">{u.email}</td>
                <td className="py-2.5">{ROLE_LABEL[u.role]}</td>
                <td className="py-2.5"><Badge value={u.active ? "ACTIVE" : "SUSPENDED"} label={u.active ? "Activo" : "Inactivo"} /></td>
                <td className="py-2.5 text-right">
                  {u.role !== "OWNER" && u.id !== user.id && (
                    <form action={toggleStaff}><input type="hidden" name="id" value={u.id} /><button className="text-xs underline">{u.active ? "Desactivar" : "Activar"}</button></form>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card title="Invitar usuario">
          <form action={addStaff} className="space-y-2.5">
            <input name="name" placeholder="Nombre" className="input" required />
            <input name="email" type="email" placeholder="Correo" className="input" required />
            <input name="password" type="password" minLength={8} placeholder="Contraseña temporal" className="input" required />
            <select name="role" className="input">
              <option value="WAITER">Mesero (pedidos, mesas, reservas)</option>
              <option value="COOK">Cocina (KDS, inventario)</option>
              <option value="ADMIN">Administrador</option>
            </select>
            <button className="btn btn-dark w-full">Crear usuario</button>
          </form>
        </Card>
      </div>
    </>
  );
}
