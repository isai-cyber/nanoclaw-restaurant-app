"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { money } from "@/lib/format";
import { IconBack, IconCheck, IconPlay, IconRoute } from "../icons";
import type { TenantView } from "./types";

type Order = {
  id: string;
  number: number;
  status: string;
  total: string;
  fulfillment: string;
  items: { name: string; quantity: number; unitPrice: string }[];
};

const STEPS = [
  { key: "PENDING", title: "Pedido recibido", sub: "El restaurante ya lo tiene" },
  { key: "PREPARING", title: "En cocina", sub: "Preparando tus platillos" },
  { key: "READY", title: "Listo", sub: "Esperando entrega" },
  { key: "DELIVERED", title: "Entregado", sub: "¡Buen provecho!" },
];
const rank = (s: string) => (s === "PAID" ? 3 : Math.max(0, STEPS.findIndex((x) => x.key === s)));

export function OrderTracker({ tenant, orderId }: { tenant: TenantView; orderId: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch(`/api/r/${tenant.slug}/orders/${orderId}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => alive && setOrder(d))
        .catch(() => alive && setMissing(true));
    load();
    const t = setInterval(load, 5000); // actualiza el estado mientras cocina
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [tenant.slug, orderId]);

  if (missing && !order) return <p className="p-10 text-center">Pedido no encontrado.</p>;
  const current = order ? rank(order.status) : 0;
  const cancelled = order?.status === "CANCELLED";

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col bg-white">
      <header className="flex items-center justify-between border-b border-black/5 px-4 pb-3 pt-4">
        <Link href={`/r/${tenant.slug}`} aria-label="Volver" className="grid h-11 w-11 place-items-center rounded-full border border-black/10"><IconBack /></Link>
        <div className="rounded-2xl border border-black/10 px-4 py-1 text-center leading-tight">
          <p className="text-[11px] text-[var(--color-muted)]">{tenant.name}</p>
          <p className="text-sm font-medium">Pedido #{order?.number ?? "…"}</p>
        </div>
        <span className="h-11 w-11" />
      </header>

      <section className="flex-1 px-4 pt-5">
        <h1 className="text-[28px] font-bold tracking-tight">{cancelled ? "Pedido cancelado" : "Seguimiento"}</h1>
        {order && (
          <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-black/10 py-3 text-sm">
            <IconRoute size={18} /> {order.items.reduce((a, i) => a + i.quantity, 0)} platillos • {money(order.total, tenant.currency)} •{" "}
            {order.fulfillment === "DELIVERY" ? "Domicilio" : order.fulfillment === "PICKUP" ? "Recoger" : "En mesa"}
          </div>
        )}

        {!cancelled && (
          <ol className="mt-6">
            {STEPS.map((s, i) => {
              const done = i < current;
              const active = i === current;
              return (
                <li key={s.key} className="relative flex items-center gap-4 pb-7">
                  {i < STEPS.length - 1 && <span className={`absolute left-[21px] top-[46px] h-6 border-l-2 border-dotted ${done ? "border-[var(--color-lime-strong)]" : "border-black/15"}`} />}
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 text-sm font-semibold ${done || active ? "border-[#9be04f] bg-[var(--color-lime)]" : "border-black/10 bg-white text-black/40"} ${active ? "animate-pulse" : ""}`}>
                    {done ? <IconCheck size={18} /> : i + 1}
                  </span>
                  <div>
                    <p className={`text-[17px] font-semibold ${!done && !active ? "text-black/35" : ""}`}>{s.title}</p>
                    <p className="text-sm text-[var(--color-muted)]">{s.sub}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {order && (
          <div className="mt-2 rounded-2xl bg-[#f6f6f7] p-4 text-sm">
            {order.items.map((it, i) => (
              <div key={i} className="flex justify-between py-1">
                <span>{it.quantity} × {it.name}</span>
                <span>{money(Number(it.unitPrice) * it.quantity, tenant.currency)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="px-4 pb-[max(env(safe-area-inset-bottom),18px)] pt-6">
        <Link href={`/r/${tenant.slug}`} className="btn btn-lime w-full rounded-2xl py-4 text-[15px]"><IconPlay size={16} /> Seguir pidiendo</Link>
      </div>
    </main>
  );
}
