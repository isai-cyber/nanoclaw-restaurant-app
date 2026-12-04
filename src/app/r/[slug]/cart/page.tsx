import { CartView } from "@/components/concierge/CartView";
import { loadTenantView } from "@/lib/tenant-view";

export const metadata = { title: "Tu pedido" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { view } = await loadTenantView((await params).slug);
  return <CartView tenant={view} />;
}
