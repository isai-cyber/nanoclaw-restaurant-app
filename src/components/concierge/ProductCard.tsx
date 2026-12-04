"use client";

import { useState } from "react";
import type { ProductCard as Card } from "@/db/schema";
import { money } from "@/lib/format";
import { IconCheck, IconStar } from "../icons";

export function ProductCard({ p, currency, onAdd, onOrderNow }: { p: Card; currency: string; onAdd: () => Promise<boolean>; onOrderNow: () => void }) {
  const [added, setAdded] = useState(false);
  return (
    <article className="glass w-[270px] shrink-0 snap-start overflow-hidden rounded-[28px] p-1.5">
      <div className="relative rounded-[24px] bg-gradient-to-b from-[#f4e8fb] to-[#fbeef6] px-4 pt-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[15px] font-medium leading-tight text-[#1d1a3a]">{p.name}</h3>
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold shadow-sm">
            <IconStar size={13} /> {p.rating.toFixed(1)}
          </span>
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-[30px] font-semibold tracking-tight">{money(p.price, currency)}</span>
          {p.compareAtPrice && <span className="text-sm text-[var(--color-muted)] line-through">{money(p.compareAtPrice, currency)}</span>}
        </div>
        <p className="text-[11px] text-[var(--color-muted)]">⏱ {p.prepMinutes} min</p>
        <div className="relative -mx-4 mt-1 h-36 overflow-hidden">
          <div className="absolute inset-0 grid place-items-center text-6xl opacity-60">🍽️</div>
          {p.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.imageUrl} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.display = "none")} className="absolute inset-x-0 bottom-0 h-full w-full object-cover [mask-image:linear-gradient(to_top,#000_70%,transparent)]" />
          ) : (
            <div className="grid h-full place-items-center text-5xl">🍽️</div>
          )}
        </div>
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
        <button type="button" onClick={onOrderNow} className="rounded-full bg-white py-3 text-[15px] font-medium text-[#1d1a3a] shadow-sm active:scale-[.98]">
          Ordenar ya
        </button>
        <button
          type="button"
          onClick={async () => {
            if (await onAdd()) {
              setAdded(true);
              setTimeout(() => setAdded(false), 1500);
            }
          }}
          className="flex items-center justify-center gap-1 rounded-full bg-[var(--brand)] py-3 text-[15px] font-medium text-white active:scale-[.98]"
        >
          {added ? (<><IconCheck size={16} /> Agregado</>) : "Agregar"}
        </button>
      </div>
    </article>
  );
}
