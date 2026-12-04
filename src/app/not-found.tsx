import Link from "next/link";

export default function NotFound() {
  return (
    <main className="bg-dream grid min-h-[100dvh] place-items-center p-8 text-center">
      <div>
        <div className="orb mx-auto h-24 w-24" />
        <h1 className="mt-6 text-2xl font-semibold">No encontramos esta página</h1>
        <p className="mt-2 text-[var(--color-muted)]">Puede que el restaurante no exista o esté suspendido.</p>
        <Link href="/" className="btn btn-dark mt-6">Ir al inicio</Link>
      </div>
    </main>
  );
}
