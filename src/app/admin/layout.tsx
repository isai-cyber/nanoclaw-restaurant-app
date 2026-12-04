import { requireSuperAdmin } from "@/lib/auth";
import { NavLink } from "@/components/NavLink";
import { logoutAction } from "../auth-actions";

export const metadata = { title: "Super Admin" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireSuperAdmin();
  return (
    <div className="min-h-[100dvh] bg-[#14111c] text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="orb inline-block h-9 w-9" />
            <div>
              <p className="font-semibold">Nanoclaw · Super Admin</p>
              <p className="text-xs text-white/50">{me.email}</p>
            </div>
          </div>
          <nav className="flex items-center gap-1 rounded-full bg-white/5 p-1 text-sm">
            <NavLink dark href="/admin" exact>Restaurantes</NavLink>
            <NavLink dark href="/admin/admins">Administradores</NavLink>
            <form action={logoutAction}><button className="px-3.5 py-2.5 text-white/60 hover:text-white">Salir</button></form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-6">{children}</main>
    </div>
  );
}
