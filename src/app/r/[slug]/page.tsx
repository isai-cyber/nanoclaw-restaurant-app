import type { Metadata } from "next";
import { ConciergeApp } from "@/components/concierge/ConciergeApp";
import { loadTenantView, suggestionsFor } from "@/lib/tenant-view";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { view } = await loadTenantView((await params).slug);
  return { title: view.name, description: view.tagline };
}

export default async function Page({ params }: Props) {
  const { tenant, view } = await loadTenantView((await params).slug);
  return <ConciergeApp tenant={view} suggestions={await suggestionsFor(tenant.id)} />;
}
