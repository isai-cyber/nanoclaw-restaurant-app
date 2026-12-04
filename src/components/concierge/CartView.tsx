"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { money } from "@/lib/format";
import { IconBack, IconMinus, IconPlay, IconPlus, IconRoute, IconX } from "../icons";
import type { TenantView } from "./types";
import { useConcierge } from "./useConcierge";

type Fulfillment = "DINE_IN" | "PICKUP" | "DELIVERY";
const OPTIONS: { v: Fulfillment; label: string }[] = [
  { v: "DINE_IN", label: "En mesa" },
  { v: "PICKUP", label: "Recoger" },
  { v: "DELIVERY", label: "Domicilio" },
];

export function CartView({ tenant }: { tenant: TenantView }) {
  const router = useRouter();
  const c = useConcierge(tenant.slug);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({ customerName: "", customerPhone: "", fulfillment: "PICKUP" as Fulfillment, tableNumber: "", address: "", notes: "" });

  const checkout = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await fetch(`/api/r/${tenant.slug}/checkout`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        sessionId: c.sessionId,
        customerName: form.customerName,
        customerPhone: form.customerPhone,
        fulfillment: form.fulfillment,
        address: form.fulfillment === "DELIVERY" ? form.address : undefined,
        tableNumber: form.fulfillment === "DINE_IN" && form.tableNumber ? Number(form.tableNumber) : undefined,
        notes: form.notes || undefined,
      }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return setErr(d.error ?? "No se pudo crear el pedido");
    router.push(`/r/${tenant.slug}/order/${d.orderId}`);
  };

  return (
    <main className="relative mx-auto flex h-[100dvh] max-w-md flex-col bg-white" style={{ ["--brand" as string]: tenant.primary }}>
      <header className="flex items-center justify-between border-b border-black/5 px-4 pb-3 pt-4">
        <Link href={`/r/${tenant.slug}`} aria-label="Volver" className="grid h-11 w-11 place-items-center rounded-full border border-black/10 bg-white">
          <IconBack />
        </Link>
        <div className="rounded-2xl border border-black/10 px-4 py-1 text-center leading-tight">
          <p className="text-[11px] text-[var(--color-muted)]">{tenant.name}</p>
          <p className="text-sm font-medium">Tu pedido</p>
        </div>
        <span className="h-11 w-11" />
      </header>

      <section className="flex-1 overflow-y-auto px-4 pb-32 pt-5">
        <h1 className="text-[28px] font-bold tracking-tight">Resumen del pedido</h1>
        <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-black/10 py-3 text-sm">
          <IconRoute size={18} />
          <span>{c.count} platillos</span> • <span className="font-semibold">{money(c.cart.total, tenant.currency)}</span>
        </div>

        {c.ready && c.cart.lines.length === 0 && (
          <div className="mt-16 text-center text-[var(--color-muted)]">
            <p className="text-5xl">🛒</p>
            <p className="mt-3">Tu carrito está vacío.</p>
            <Link href={`/r/${tenant.slug}`} className="btn btn-dark mt-5">Pedirle algo a {tenant.agentName}</Link>
          </div>
        )}

        <ol className="mt-5">
          {c.cart.lines.map((l, i) => (
            <li key={l.productId} className="relative flex items-center gap-4 pb-6">
              {i < c.cart.lines.length - 1 && <span className="absolute left-[33px] top-[74px] h-5 border-l-2 border-dotted border-black/20" />}
              <div className="relative shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {l.imageUrl ? <img src={l.imageUrl} alt="" className="h-[68px] w-[68px] rounded-xl object-cover" /> : <div className="grid h-[68px] w-[68px] place-items-center rounded-xl bg-[var(--color-lilac)] text-2xl">🍽️</div>}
                <span className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full border-2 border-white bg-[var(--color-lime)] text-xs font-semibold">{i + 1}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-[var(--color-muted)]">{money(l.unitPrice, tenant.currency)} c/u</p>
                <p className="truncate text-[17px] font-semibold">{l.name}</p>
                <p className="text-sm text-[#555]">{money(l.unitPrice * l.quantity, tenant.currency)}</p>
              </div>
              <div className="flex items-center gap-1 rounded-full border border-black/10 p-1">
                <button type="button" aria-label="Quitar uno" onClick={() => c.changeCart(l.productId, -1)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-black/5"><IconMinus size={16} /></button>
                <span className="w-5 text-center text-sm font-semibold">{l.quantity}</span>
                <button type="button" aria-label="Agregar uno" onClick={() => c.changeCart(l.productId, 1)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-black/5"><IconPlus size={16} /></button>
              </div>
            </li>
          ))}
        </ol>
        {c.error && <p className="text-sm text-rose-600">{c.error}</p>}
      </section>

      {c.cart.lines.length > 0 && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-white via-white to-white/0 px-4 pb-[max(env(safe-area-inset-bottom),18px)] pt-6">
          <button type="button" onClick={() => setSheet(true)} className="btn btn-lime w-full rounded-2xl py-4 text-[15px]">
            <IconPlay size={16} /> Confirmar pedido · {money(c.cart.total, tenant.currency)}
          </button>
        </div>
      )}

      {sheet && (
        <div className="absolute inset-0 z-20 flex items-end bg-black/45" onClick={() => setSheet(false)}>
          <form onSubmit={checkout} onClick={(e) => e.stopPropagation()} className="animate-rise w-full space-y-3 rounded-t-[32px] bg-white px-5 pb-[max(env(safe-area-inset-bottom),20px)] pt-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[24px] font-bold">¿Cómo lo quieres?</h2>
              <button type="button" onClick={() => setSheet(false)} aria-label="Cerrar" className="grid h-10 w-10 place-items-center rounded-full border border-black/10"><IconX /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {OPTIONS.map((o) => (
                <button key={o.v} type="button" onClick={() => setForm({ ...form, fulfillment: o.v })} className={`rounded-xl py-3 text-sm font-medium ${form.fulfillment === o.v ? "bg-[var(--color-ink)] text-white" : "bg-[#f2f2f3]"}`}>
                  {o.label}
                </button>
              ))}
            </div>
            <input required className="w-full rounded-xl bg-[#f2f2f3] px-4 py-3.5 text-[15px] outline-none" placeholder="Tu nombre" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
            <input required type="tel" className="w-full rounded-xl bg-[#f2f2f3] px-4 py-3.5 text-[15px] outline-none" placeholder="Teléfono" value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} />
            {form.fulfillment === "DINE_IN" && (
              <input type="number" min={1} className="w-full rounded-xl bg-[#f2f2f3] px-4 py-3.5 text-[15px] outline-none" placeholder="Número de mesa" value={form.tableNumber} onChange={(e) => setForm({ ...form, tableNumber: e.target.value })} />
            )}
            {form.fulfillment === "DELIVERY" && (
              <input required className="w-full rounded-xl bg-[#f2f2f3] px-4 py-3.5 text-[15px] outline-none" placeholder="Dirección de entrega" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            )}
            <input className="w-full rounded-xl bg-[#f2f2f3] px-4 py-3.5 text-[15px] outline-none" placeholder="Notas (sin cebolla, extra salsa…)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            {err && <p className="text-sm text-rose-600">{err}</p>}
            <button disabled={busy} className="btn btn-lime w-full rounded-2xl py-4 text-[15px] disabled:opacity-60">
              <IconPlay size={16} /> {busy ? "Enviando…" : `Pedir · ${money(c.cart.total, tenant.currency)}`}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
