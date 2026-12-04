import Link from "next/link";

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <main className="bg-dream flex min-h-[100dvh] items-center justify-center p-5">
      <div className="w-full max-w-sm">
        <Link href="/" className="mx-auto block w-fit">
          <div className="orb h-24 w-24" />
        </Link>
        <h1 className="mt-6 text-center text-[28px] font-semibold tracking-tight text-[#4a4458]">{title}</h1>
        <p className="mt-1 text-center text-sm text-[var(--color-muted)]">{subtitle}</p>
        <div className="glass-strong mt-6 rounded-[28px] p-6">{children}</div>
        <p className="mt-5 text-center text-sm text-[var(--color-muted)]">{footer}</p>
      </div>
    </main>
  );
}
