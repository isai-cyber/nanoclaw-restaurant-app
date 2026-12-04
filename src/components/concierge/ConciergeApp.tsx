"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { IconMic, IconPlus, IconSend, IconX } from "../icons";
import { MiniOrb, Orb } from "./Orb";
import { ProductCard } from "./ProductCard";
import { TopBar } from "./TopBar";
import type { TenantView } from "./types";
import { useConcierge } from "./useConcierge";

type Suggestion = { emoji: string; label: string; prompt: string };

export function ConciergeApp({ tenant, suggestions }: { tenant: TenantView; suggestions: Suggestion[] }) {
  const router = useRouter();
  const c = useConcierge(tenant.slug);
  const [text, setText] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [forceHome, setForceHome] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const inChat = c.messages.length > 0 && !forceHome;

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [c.messages.length, c.loading]);

  const submit = async (value: string) => {
    setText("");
    setForceHome(false);
    const reply = await c.send(value);
    if (reply?.orderId) router.push(`/r/${tenant.slug}/order/${reply.orderId}`);
  };

  const rows = [suggestions.slice(0, Math.ceil(suggestions.length / 2)), suggestions.slice(Math.ceil(suggestions.length / 2))];

  return (
    <main className="bg-dream relative mx-auto flex h-[100dvh] max-w-md flex-col overflow-hidden" style={{ ["--brand" as string]: tenant.primary }}>
      <TopBar slug={tenant.slug} count={c.count} onMenu={() => setMenuOpen(true)} onHistory={() => setForceHome((v) => !v)} />

      {!inChat ? (
        /* ------------------------------ Pantalla de inicio ------------------------------ */
        <section className="flex flex-1 flex-col items-center overflow-y-auto pb-28">
          <Orb size={210} className="mt-14" />
          <p className="mt-6 text-[15px] text-[var(--color-muted)]">Pedidos con IA · {tenant.name}</p>
          <h1 className="mt-2 px-8 text-center text-[32px] font-semibold leading-[1.15] tracking-[-0.02em] text-[#5b5566]">
            {tenant.tagline}
          </h1>
          <p className="mt-12 text-sm text-[var(--color-muted)]">Sugerencias rápidas</p>
          <div className="mt-4 w-full space-y-3">
            {rows.map((row, i) => (
              <div key={i} className={`no-scrollbar flex gap-2.5 overflow-x-auto px-4 ${i === 1 ? "pl-0 -ml-2" : ""}`}>
                {row.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => submit(s.prompt)}
                    className="glass flex shrink-0 items-center gap-2 rounded-full py-2.5 pl-3 pr-5 text-[15px] text-[#4a4458] active:scale-95"
                  >
                    <span className="text-xl">{s.emoji}</span>
                    {s.label}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </section>
      ) : (
        /* ------------------------------ Conversación ------------------------------ */
        <section className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-3 pb-32 pt-5">
          <div className="flex items-start gap-2.5">
            <Orb size={50} className="shrink-0" />
            <div className="glass max-w-[78%] rounded-[26px] px-5 py-4 text-[15px] leading-relaxed text-[#1d1a3a]">
              ¡Hola! 👋 Soy {tenant.agentName}, tu concierge de comida personal. ¿Qué se te antoja hoy?
            </div>
          </div>
          {c.messages.map((m) =>
            m.role === "assistant" ? (
              <div key={m.id} className="animate-rise space-y-3">
                <div className="flex items-start gap-2.5">
                  <Orb size={50} className="shrink-0" />
                  <div className="glass max-w-[78%] whitespace-pre-line rounded-[26px] px-5 py-4 text-[15px] leading-relaxed text-[#1d1a3a]">
                    {m.content}
                    {m.orderId && (
                      <Link href={`/r/${tenant.slug}/order/${m.orderId}`} className="mt-3 block font-medium underline underline-offset-4">
                        Ver seguimiento del pedido →
                      </Link>
                    )}
                  </div>
                </div>
                {m.products && m.products.length > 0 && (
                  <>
                    <div className="no-scrollbar -mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1">
                      {m.products.map((p) => (
                        <ProductCard
                          key={p.id}
                          p={p}
                          currency={tenant.currency}
                          onAdd={() => c.changeCart(p.id, 1)}
                          onOrderNow={async () => {
                            if (await c.changeCart(p.id, 1)) router.push(`/r/${tenant.slug}/cart`);
                          }}
                        />
                      ))}
                    </div>
                    <button type="button" onClick={() => submit("Muéstrame más recomendaciones")} className="btn btn-dark ml-1 px-7 py-3 text-[15px]">
                      Ver recomendaciones
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div key={m.id} className="animate-rise flex items-start justify-end gap-2.5">
                <div className="glass max-w-[75%] rounded-[26px] px-5 py-3.5 text-[15px] text-[#1d1a3a]">{m.content}</div>
                <span className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#ffb3cf] to-[#ff8fb5] text-lg">🙂</span>
              </div>
            ),
          )}
          {c.loading && (
            <div className="flex items-center gap-2.5">
              <Orb size={50} active />
              <div className="glass typing flex gap-1.5 rounded-full px-5 py-4">
                <span /> <span /> <span />
              </div>
            </div>
          )}
          <div ref={bottom} />
        </section>
      )}

      {/* ------------------------------ Barra de entrada ------------------------------ */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(text);
        }}
        className="absolute inset-x-0 bottom-0 flex items-center gap-2 px-3 pb-[max(env(safe-area-inset-bottom),16px)] pt-3"
      >
        <div className="glass-strong flex min-w-0 flex-1 items-center gap-2 rounded-full p-1.5">
          <button type="button" onClick={() => submit("¿Qué me recomiendas hoy?")} aria-label="Sugerir" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/80 text-[#1d1a3a] shadow-sm">
            <IconPlus size={22} />
          </button>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={inChat ? "Quiero algo diferente, como…" : "¿Qué se te antoja?"}
            maxLength={1000}
            className="min-w-0 flex-1 bg-transparent text-[16px] text-[#1d1a3a] placeholder:text-[#a49cb0] focus:outline-none"
          />
          {text.trim() && (
            <button type="submit" disabled={c.loading} aria-label="Enviar" className="grid h-11 w-11 shrink-0 place-items-center text-[#111] disabled:opacity-40">
              <IconSend size={24} />
            </button>
          )}
        </div>
        <Link href={`/r/${tenant.slug}/voice`} aria-label="Chat de voz" className="relative grid shrink-0 place-items-center">
          <MiniOrb size={66} />
          <IconMic size={22} className="absolute text-white/90 drop-shadow" />
        </Link>
      </form>

      {/* ------------------------------ Menú lateral ------------------------------ */}
      {menuOpen && (
        <div className="absolute inset-0 z-20 bg-black/20 backdrop-blur-[2px]" onClick={() => setMenuOpen(false)}>
          <nav className="glass-strong absolute inset-x-3 top-3 rounded-[28px] p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-[var(--color-muted)]">Estás pidiendo en</p>
                <p className="text-lg font-semibold">{tenant.name}</p>
              </div>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Cerrar" className="grid h-10 w-10 place-items-center rounded-full bg-white">
                <IconX />
              </button>
            </div>
            <ul className="mt-4 space-y-1 text-[15px]">
              <li><button type="button" className="w-full rounded-2xl px-3 py-3 text-left hover:bg-white" onClick={() => { setForceHome(true); setMenuOpen(false); }}>🏠 Inicio</button></li>
              <li><button type="button" className="w-full rounded-2xl px-3 py-3 text-left hover:bg-white" onClick={() => { setForceHome(false); setMenuOpen(false); }}>💬 Conversación</button></li>
              <li><Link className="block rounded-2xl px-3 py-3 hover:bg-white" href={`/r/${tenant.slug}/voice`}>🎙️ Chat de voz</Link></li>
              <li><Link className="block rounded-2xl px-3 py-3 hover:bg-white" href={`/r/${tenant.slug}/cart`}>🛒 Mi carrito ({c.count})</Link></li>
              <li><button type="button" className="w-full rounded-2xl px-3 py-3 text-left hover:bg-white" onClick={() => { setMenuOpen(false); submit("Quiero reservar una mesa"); }}>📅 Reservar mesa</button></li>
              <li><button type="button" className="w-full rounded-2xl px-3 py-3 text-left hover:bg-white" onClick={() => { setMenuOpen(false); submit("¿Cómo va mi pedido?"); }}>📦 Mis pedidos</button></li>
            </ul>
          </nav>
        </div>
      )}
    </main>
  );
}
