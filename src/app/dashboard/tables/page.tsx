import { and, asc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { bookings, restaurantTables } from "@/db/schema";
import { MANAGER_ROLES, requireStaff } from "@/lib/auth";
import { Badge, Card, Flash, PageHeader, Table, type SP } from "@/components/ui";
import { addBooking, deleteTable, saveTable, setBookingStatus, setTableStatus } from "../actions";

export default async function TablesPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { tenant, user, impersonating } = await requireStaff(["OWNER", "ADMIN", "WAITER"]);
  const manager = impersonating || MANAGER_ROLES.includes(user.role);
  const today = new Date().toISOString().slice(0, 10);
  const [tables, list] = await Promise.all([
    db.select().from(restaurantTables).where(eq(restaurantTables.tenantId, tenant.id)).orderBy(asc(restaurantTables.number)),
    db.select().from(bookings).where(and(eq(bookings.tenantId, tenant.id), gte(bookings.date, today))).orderBy(asc(bookings.date), asc(bookings.time)).limit(50),
  ]);
  const next: Record<string, "AVAILABLE" | "OCCUPIED" | "RESERVED"> = { AVAILABLE: "OCCUPIED", OCCUPIED: "AVAILABLE", RESERVED: "OCCUPIED" };

  return (
    <>
      <PageHeader title="Mesas y reservas" />
      <Flash sp={sp} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tables.map((t) => (
          <div key={t.id} className="glass-strong rounded-[22px] p-4 text-center">
            <p className="text-2xl font-semibold">{t.number}</p>
            <p className="text-xs text-[var(--color-muted)]">{t.name} · {t.capacity} pers.</p>
            <div className="mt-2"><Badge value={t.status} /></div>
            <div className="mt-3 flex justify-center gap-1">
              <form action={setTableStatus}>
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="status" value={next[t.status]} />
                <button className="btn btn-light px-2.5 py-1 text-xs">{t.status === "OCCUPIED" ? "Liberar" : "Ocupar"}</button>
              </form>
              {t.status === "AVAILABLE" && (
                <form action={setTableStatus}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="status" value="RESERVED" /><button className="btn btn-light px-2.5 py-1 text-xs">Reservar</button></form>
              )}
              {manager && (
                <form action={deleteTable}><input type="hidden" name="id" value={t.id} /><button className="btn btn-danger px-2.5 py-1 text-xs">✕</button></form>
              )}
            </div>
          </div>
        ))}
      </div>
      {manager && (
        <Card className="mt-4" title="Agregar mesa">
          <form action={saveTable} className="flex flex-wrap gap-2">
            <input name="number" type="number" min={1} placeholder="Número" className="input w-28" required />
            <input name="name" placeholder="Nombre (Terraza 1)" className="input w-56" />
            <input name="capacity" type="number" min={1} placeholder="Capacidad" className="input w-28" required />
            <button className="btn btn-dark">Agregar</button>
          </form>
        </Card>
      )}

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_320px]">
        <Card title="Próximas reservas">
          <Table head={["Fecha", "Cliente", "Personas", "Origen", "Estado", ""]} empty={list.length === 0}>
            {list.map((b) => (
              <tr key={b.id}>
                <td className="py-2.5">{new Date(b.date + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "short" })} · {b.time.slice(0, 5)}</td>
                <td className="py-2.5">{b.name}<p className="text-xs text-[var(--color-muted)]">{b.phone}</p></td>
                <td className="py-2.5">{b.people}</td>
                <td className="py-2.5">{b.source === "CHAT" ? "🤖 IA" : "Personal"}</td>
                <td className="py-2.5"><Badge value={b.status} label={b.status === "PENDING" ? "Pendiente" : b.status === "CANCELLED" ? "Cancelada" : undefined} /></td>
                <td className="py-2.5 text-right">
                  <div className="flex justify-end gap-1">
                    {b.status !== "CONFIRMED" && (<form action={setBookingStatus}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="CONFIRMED" /><button className="btn btn-dark px-3 py-1 text-xs">Confirmar</button></form>)}
                    {b.status !== "CANCELLED" && (<form action={setBookingStatus}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="CANCELLED" /><button className="btn btn-danger px-3 py-1 text-xs">Cancelar</button></form>)}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card title="Nueva reserva">
          <form action={addBooking} className="space-y-2.5">
            <input name="name" placeholder="Nombre" className="input" required />
            <input name="phone" placeholder="Teléfono" className="input" required />
            <div className="flex gap-2"><input name="date" type="date" min={today} className="input" required /><input name="time" type="time" className="input" required /></div>
            <input name="people" type="number" min={1} max={30} placeholder="Personas" className="input" required />
            <button className="btn btn-dark w-full">Guardar reserva</button>
          </form>
        </Card>
      </div>
    </>
  );
}
