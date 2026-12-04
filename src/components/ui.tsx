import { ORDER_STATUS_LABEL } from "@/lib/format";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight text-[#2d2838]">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-[var(--color-muted)]">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function Card({ children, className = "", title }: { children: React.ReactNode; className?: string; title?: string }) {
  return (
    <section className={`glass-strong rounded-[24px] p-5 ${className}`}>
      {title && <h2 className="mb-4 text-[15px] font-semibold text-[#2d2838]">{title}</h2>}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, emoji }: { label: string; value: string; hint?: string; emoji: string }) {
  return (
    <div className="glass-strong rounded-[24px] p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[var(--color-muted)]">{label}</p>
        <span className="text-xl">{emoji}</span>
      </div>
      <p className="mt-2 text-[28px] font-semibold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-[var(--color-muted)]">{hint}</p>}
    </div>
  );
}

const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  PREPARING: "bg-sky-50 text-sky-700 border-sky-200",
  READY: "bg-lime-50 text-lime-800 border-lime-300",
  DELIVERED: "bg-violet-50 text-violet-700 border-violet-200",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
  CONFIRMED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  AVAILABLE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  OCCUPIED: "bg-rose-50 text-rose-700 border-rose-200",
  RESERVED: "bg-amber-50 text-amber-700 border-amber-200",
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  SUSPENDED: "bg-rose-50 text-rose-700 border-rose-200",
};
const LABELS: Record<string, string> = {
  ...ORDER_STATUS_LABEL,
  CONFIRMED: "Confirmada",
  AVAILABLE: "Libre",
  OCCUPIED: "Ocupada",
  RESERVED: "Reservada",
  ACTIVE: "Activo",
  SUSPENDED: "Suspendido",
};

export function Badge({ value, label }: { value: string; label?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[value] ?? "border-black/10 bg-white text-black/70"}`}>
      {label ?? LABELS[value] ?? value}
    </span>
  );
}

export function Flash({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const ok = typeof sp.ok === "string" ? sp.ok : null;
  const error = typeof sp.error === "string" ? sp.error : null;
  if (!ok && !error) return null;
  return (
    <div className={`mb-5 rounded-2xl border px-4 py-3 text-sm ${error ? "border-rose-200 bg-rose-50 text-rose-700" : "border-lime-300 bg-lime-50 text-lime-800"}`}>
      {error ?? ok}
    </div>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty?: boolean }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead>
          <tr className="text-xs text-[var(--color-muted)]">
            {head.map((h, i) => (
              <th key={i} className="pb-3 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-black/5">{children}</tbody>
      </table>
      {empty && <p className="py-8 text-center text-sm text-[var(--color-muted)]">Sin registros todavía.</p>}
    </div>
  );
}

export type SP = Promise<Record<string, string | string[] | undefined>>;
