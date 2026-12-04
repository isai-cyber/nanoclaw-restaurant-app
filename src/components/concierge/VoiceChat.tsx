"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { money } from "@/lib/format";
import { IconBubble, IconMic, IconMute, IconSpeaker, IconX } from "../icons";
import { MiniOrb, Orb } from "./Orb";
import { CartButton } from "./TopBar";
import type { TenantView } from "./types";
import { useConcierge } from "./useConcierge";

type Phase = "idle" | "listening" | "thinking" | "speaking" | "unsupported";

// Tipos mínimos de la Web Speech API (no vienen en lib.dom de TypeScript).
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

export function VoiceChat({ tenant }: { tenant: TenantView }) {
  const router = useRouter();
  const c = useConcierge(tenant.slug);
  const [phase, setPhase] = useState<Phase>("idle");
  const [transcript, setTranscript] = useState("");
  const [speakerOn, setSpeakerOn] = useState(true);
  const rec = useRef<Recognition | null>(null);
  const finalText = useRef("");

  const last = [...c.messages].reverse().find((m) => m.role === "assistant");

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setPhase("unsupported");
      return;
    }
    const r = new Ctor();
    r.lang = "es-MX";
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText.current += res[0].transcript;
        else interim += res[0].transcript;
      }
      setTranscript(finalText.current + interim);
    };
    r.onerror = () => setPhase("idle");
    r.onend = () => {
      const said = finalText.current.trim();
      finalText.current = "";
      if (said) void ask(said);
      else setPhase((p) => (p === "listening" ? "idle" : p));
    };
    rec.current = r;
    return () => {
      r.onend = null;
      r.stop();
      window.speechSynthesis?.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const speak = (text: string) =>
    new Promise<void>((resolve) => {
      if (!speakerOn || !("speechSynthesis" in window)) return resolve();
      const u = new SpeechSynthesisUtterance(text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ""));
      u.lang = "es-MX";
      u.rate = 1.03;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    });

  async function ask(said: string) {
    setPhase("thinking");
    const reply = await c.send(said);
    if (reply) {
      setPhase("speaking");
      await speak(reply.content);
      if (reply.orderId) return router.push(`/r/${tenant.slug}/order/${reply.orderId}`);
    }
    setPhase("idle");
  }

  const toggleMic = () => {
    if (!rec.current) return;
    if (phase === "listening") return rec.current.stop();
    if (phase === "speaking") window.speechSynthesis.cancel();
    setTranscript("");
    finalText.current = "";
    try {
      rec.current.start();
      setPhase("listening");
    } catch {
      /* ya estaba escuchando */
    }
  };

  const status: Record<Phase, string> = {
    idle: "Toca el micrófono y dime tu antojo",
    listening: "La IA está escuchando…",
    thinking: "Buscando lo mejor para ti…",
    speaking: `${tenant.agentName} está respondiendo…`,
    unsupported: "Tu navegador no soporta voz. Usa el chat de texto.",
  };

  return (
    <main className="bg-dream relative mx-auto flex h-[100dvh] max-w-md flex-col overflow-hidden">
      <header className="flex items-center justify-between px-4 pt-4">
        <Link href={`/r/${tenant.slug}`} aria-label="Cerrar" className="glass-strong grid h-12 w-12 place-items-center rounded-full">
          <IconX size={22} />
        </Link>
        <h1 className="text-[22px] font-normal tracking-tight">Chat de voz</h1>
        <CartButton slug={tenant.slug} count={c.count} />
      </header>

      <p className="mt-10 text-center text-[15px] text-[var(--color-muted)]">Pedidos con IA</p>
      <div className="mt-8 flex justify-center">
        <Orb size={290} active={phase === "listening" || phase === "speaking" || phase === "thinking"} />
      </div>

      <div className="mt-auto px-6 text-center">
        {transcript && phase !== "idle" && <p className="mb-2 text-sm italic text-[#7d7690]">“{transcript}”</p>}
        {last && phase !== "listening" && (
          <p className="animate-rise mx-auto mb-3 line-clamp-3 max-w-sm text-[15px] text-[#4a4458]">{last.content}</p>
        )}
        {last?.products && last.products.length > 0 && phase !== "listening" && (
          <div className="no-scrollbar -mx-6 mb-3 flex gap-2 overflow-x-auto px-6">
            {last.products.slice(0, 4).map((p) => (
              <button key={p.id} type="button" onClick={() => c.changeCart(p.id, 1)} className="glass flex shrink-0 items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-left text-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.imageUrl && <img src={p.imageUrl} alt="" className="h-9 w-9 rounded-full object-cover" />}
                <span>
                  <span className="block font-medium leading-tight">{p.name}</span>
                  <span className="text-xs text-[var(--color-muted)]">+ {money(p.price, tenant.currency)}</span>
                </span>
              </button>
            ))}
          </div>
        )}
        <p className="text-[22px] font-light text-[#4a4458]">{status[phase]}</p>
      </div>

      <footer className="flex items-center justify-between px-10 pb-[max(env(safe-area-inset-bottom),28px)] pt-10">
        <Link href={`/r/${tenant.slug}`} aria-label="Chat de texto" className="glass-strong grid h-16 w-16 place-items-center rounded-full">
          <IconBubble size={24} />
        </Link>
        <button type="button" onClick={toggleMic} disabled={phase === "unsupported" || phase === "thinking"} aria-label="Hablar" className="relative grid place-items-center disabled:opacity-60">
          {phase === "listening" && <span className="ring-pulse" />}
          <MiniOrb size={112} />
          <IconMic size={30} className="absolute text-white drop-shadow" />
        </button>
        <button type="button" onClick={() => { setSpeakerOn((v) => !v); window.speechSynthesis?.cancel(); }} aria-label="Altavoz" className="glass-strong grid h-16 w-16 place-items-center rounded-full">
          {speakerOn ? <IconSpeaker size={24} /> : <IconMute size={24} />}
        </button>
      </footer>
    </main>
  );
}
