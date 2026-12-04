import type { CartLine, ProductCard } from "@/db/schema";

export type UIMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  products?: ProductCard[];
  orderId?: string | null;
  bookingId?: string | null;
};

export type Cart = { lines: CartLine[]; total: number };

export type TenantView = {
  slug: string;
  name: string;
  agentName: string;
  currency: string;
  tagline: string;
  primary: string;
  accent: string;
  logoUrl?: string;
};
