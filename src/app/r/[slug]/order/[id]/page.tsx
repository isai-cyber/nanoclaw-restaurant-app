import { OrderTracker } from "@/components/concierge/OrderTracker";
import { loadTenantView } from "@/lib/tenant-view";

export const metadata = { title: "Seguimiento del pedido" };

export default async function Page({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const { view } = await loadTenantView(slug);
  return <OrderTracker tenant={view} orderId={id} />;
}
