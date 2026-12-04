import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Iniciar sesión" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const notice = sp.suspended ? "Tu restaurante está suspendido. Contacta a soporte." : sp.timeout ? "Tu sesión expiró." : undefined;
  return (
    <AuthShell title="Bienvenido de vuelta" subtitle="Panel de tu restaurante" footer={<>¿Aún no tienes cuenta? <Link href="/signup" className="font-medium text-[#1d1a3a] underline">Crea tu restaurante</Link></>}>
      <LoginForm notice={notice} />
    </AuthShell>
  );
}
