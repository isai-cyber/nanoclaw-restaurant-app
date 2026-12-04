import { notFound } from "next/navigation";
import { cache } from "react";
import { getActiveTenantBySlug, listCategories } from "@/lib/restaurant";
import type { TenantView } from "@/components/concierge/types";

export const loadTenantView = cache(async (slug: string) => {
  const t = await getActiveTenantBySlug(slug);
  if (!t) notFound();
  const view: TenantView = {
    slug: t.slug,
    name: t.name,
    agentName: t.agentName,
    currency: t.currency,
    tagline: t.branding.tagline || "Dime tu antojo, yo me encargo del resto",
    primary: t.branding.primary || "#111111",
    accent: t.branding.accent || "#ff8a5b",
    logoUrl: t.branding.logoUrl,
  };
  return { tenant: t, view };
});

export async function suggestionsFor(tenantId: string) {
  const base = [
    { emoji: "🍔", label: "Lo más pedido", prompt: "¿Qué es lo más pedido? Recomiéndame lo más popular" },
    { emoji: "🥗", label: "Cena saludable", prompt: "Quiero una cena saludable" },
    { emoji: "⚡", label: "En menos de 15 min", prompt: "Lo necesito rápido, en menos de 15 minutos" },
    { emoji: "💵", label: "Menos de $15", prompt: "Recomiéndame algo de menos de $15" },
    { emoji: "🔥", label: "Algo picante", prompt: "Se me antoja algo picante" },
    { emoji: "📅", label: "Reservar mesa", prompt: "Quiero reservar una mesa" },
  ];
  const cats = (await listCategories(tenantId)).slice(0, 4).map((c) => ({ emoji: c.emoji, label: c.name, prompt: `Muéstrame ${c.name.toLowerCase()}` }));
  // Intercala categorías del restaurante con sugerencias genéricas.
  return [base[0], ...cats.slice(0, 2), base[1], base[2], ...cats.slice(2), base[3], base[4], base[5]];
}
