import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireSuperAdmin } from "@/lib/auth";
import { Flash, type SP } from "@/components/ui";
import { createSuperAdmin, toggleSuperAdmin } from "../actions";

const box = "rounded-[24px] border border-white/10 bg-white/[0.04] p-5";

export default async function Admins({ searchParams }: { searchParams: SP }) {
  const me = await requireSuperAdmin();
  const sp = await searchParams;
  const list = await db.select().from(users).where(eq(users.role, "SUPER_ADMIN")).orderBy(asc(users.createdAt));
  return (
    <>
      <Flash sp={sp} />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <section className={box}>
          <h2 className="mb-4 text-lg font-semibold">Super administradores</h2>
          <ul className="divide-y divide-white/5 text-sm">
            {list.map((u) => (
              <li key={u.id} className="flex items-center justify-between py-3">
                <span>{u.name}<span className="block text-xs text-white/50">{u.email}</span></span>
                {u.id === me.id ? <span className="text-xs text-white/40">tú</span> : (
                  <form action={toggleSuperAdmin}><input type="hidden" name="id" value={u.id} /><button className="text-xs underline">{u.active ? "Desactivar" : "Activar"}</button></form>
                )}
              </li>
            ))}
          </ul>
        </section>
        <section className={box}>
          <h2 className="mb-4 text-lg font-semibold">Nuevo super admin</h2>
          <form action={createSuperAdmin} className="space-y-2.5 text-black">
            <input name="name" placeholder="Nombre" className="input" required />
            <input name="email" type="email" placeholder="Correo" className="input" required />
            <input name="password" type="password" minLength={10} placeholder="Contraseña (mín. 10)" className="input" required />
            <button className="btn btn-lime w-full">Crear</button>
          </form>
        </section>
      </div>
    </>
  );
}
