import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { NavLink } from "@/components/NavLink";
import { logoutAction } from "../auth-actions";
import { stopImpersonation } from "../admin/actions";
import { DASHBOARD_NAV } from "./nav";
import { PLANS } from "@/lib/plans";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, tenant, impersonating } = await requireStaff();
  const nav = DASHBOARD_NAV.filter((n) => impersonating || n.roles.includes(user.role));

  return (
    <div className="bg-soft min-h-[100dvh]">
      {impersonating && (
        <div className="flex items-center justify-center gap-3 bg-[var(--color-ink)] px-4 py-2 text-sm text-white">
          🛡️ Super admin operando como <b>{tenant.name}</b>
          <form action={stopImpersonation}>
            <button className="rounded-full bg-[var(--color-lime)] px-3 py-1 text-xs font-medium text-black">Volver al super admin</button>
          </form>
        </div>
      )}
      <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 lg:flex-row lg:p-6">
        <aside className="glass-strong shrink-0 rounded-[28px] p-4 lg:sticky lg:top-6 lg:h-[calc(100dvh-3rem)] lg:w-64 lg:overflow-y-auto">
          <div className="flex items-center gap-3 px-1">
            <span className="orb inline-block h-11 w-11 shrink-0" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{tenant.name}</p>
              <p className="text-xs text-[var(--color-muted)]">Plan {PLANS[tenant.plan].label} · {user.name.split(" ")[0]}</p>
            </div>
          </div>
          <nav className="no-scrollbar mt-4 flex gap-1 overflow-x-auto lg:flex-col">
            {nav.map((n) => (
              <NavLink key={n.href} href={n.href} exact={n.href === "/dashboard"}>
                <span>{n.emoji}</span> {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-4 space-y-2 border-t border-black/5 pt-4 text-sm">
            <Link href={`/r/${tenant.slug}`} target="_blank" className="flex items-center gap-2 rounded-2xl bg-[var(--color-lime)] px-3.5 py-2.5 font-medium">
              🔗 Ver app de clientes
            </Link>
            {!impersonating && (
              <form action={logoutAction}>
                <button className="w-full rounded-2xl px-3.5 py-2.5 text-left text-[#4a4458] hover:bg-white/70">↩︎ Cerrar sesión</button>
              </form>
            )}
          </div>
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
