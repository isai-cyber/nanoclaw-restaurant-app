"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, children, exact = false, dark = false }: { href: string; children: React.ReactNode; exact?: boolean; dark?: boolean }) {
  const path = usePathname();
  const active = exact ? path === href : path === href || path.startsWith(href + "/");
  return (
    <Link
      href={href}
      className={`flex shrink-0 items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm transition ${dark ? (active ? "bg-white text-black" : "text-white/70 hover:bg-white/10") : active ? "bg-[var(--color-ink)] text-white shadow" : "text-[#4a4458] hover:bg-white/70"}`}
    >
      {children}
    </Link>
  );
}
