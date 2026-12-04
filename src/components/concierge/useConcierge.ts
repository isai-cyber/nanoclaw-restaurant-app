"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Cart, UIMessage } from "./types";

const key = (slug: string) => `nc_session_${slug}`;

function readSessionId(slug: string) {
  try {
    return localStorage.getItem(key(slug));
  } catch {
    return null;
  }
}
function writeSessionId(slug: string, id: string) {
  try {
    localStorage.setItem(key(slug), id);
  } catch {
    /* almacenamiento no disponible: la sesión vive sólo en memoria */
  }
}

/** Estado compartido del concierge (chat de texto y de voz) para un restaurante. */
export function useConcierge(slug: string) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [cart, setCart] = useState<Cart>({ lines: [], total: 0 });
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sid = useRef<string | null>(null);

  const remember = (id: string) => {
    sid.current = id;
    setSessionId(id);
    writeSessionId(slug, id);
  };

  useEffect(() => {
    const stored = readSessionId(slug);
    fetch(`/api/r/${slug}/session${stored ? `?sessionId=${stored}` : ""}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.sessionId) remember(d.sessionId);
        setCart(d.cart ?? { lines: [], total: 0 });
        setMessages(
          (d.messages ?? []).map((m: { id: string; role: "user" | "assistant"; content: string; payload?: { products?: []; orderId?: string } }) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            products: m.payload?.products,
            orderId: m.payload?.orderId,
          })),
        );
      })
      .catch(() => setError("Sin conexión"))
      .finally(() => setReady(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const send = useCallback(
    async (text: string): Promise<UIMessage | null> => {
      const message = text.trim();
      if (!message || loading) return null;
      setError(null);
      setMessages((m) => [...m, { id: `u-${Date.now()}`, role: "user", content: message }]);
      setLoading(true);
      try {
        const r = await fetch(`/api/r/${slug}/chat`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ sessionId: sid.current, message }),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? "Error");
        remember(d.sessionId);
        setCart(d.cart);
        const reply: UIMessage = { id: `a-${Date.now()}`, role: "assistant", content: d.reply, products: d.products, orderId: d.orderId, bookingId: d.bookingId };
        setMessages((m) => [...m, reply]);
        return reply;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Error";
        setError(msg);
        setMessages((m) => [...m, { id: `e-${Date.now()}`, role: "assistant", content: msg }]);
        return null;
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slug, loading],
  );

  const changeCart = useCallback(
    async (productId: string, delta: number) => {
      const r = await fetch(`/api/r/${slug}/cart`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId: sid.current, productId, delta }),
      });
      const d = await r.json();
      if (!r.ok) {
        setError(d.error ?? "Error");
        return false;
      }
      remember(d.sessionId);
      setCart(d.cart);
      return true;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slug],
  );

  const count = cart.lines.reduce((a, l) => a + l.quantity, 0);
  return { sessionId, messages, cart, count, loading, ready, error, send, changeCart, setCart };
}
