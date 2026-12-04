import { VoiceChat } from "@/components/concierge/VoiceChat";
import { loadTenantView } from "@/lib/tenant-view";

export const metadata = { title: "Chat de voz" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { view } = await loadTenantView((await params).slug);
  return <VoiceChat tenant={view} />;
}
