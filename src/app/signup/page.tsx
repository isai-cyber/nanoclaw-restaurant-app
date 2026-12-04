import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { SignupForm } from "./SignupForm";

export const metadata = { title: "Crear restaurante" };

export default function Page() {
  return (
    <AuthShell title="Crea tu restaurante" subtitle="Plan Free · sin tarjeta" footer={<>¿Ya tienes cuenta? <Link href="/login" className="font-medium text-[#1d1a3a] underline">Inicia sesión</Link></>}>
      <SignupForm />
    </AuthShell>
  );
}
