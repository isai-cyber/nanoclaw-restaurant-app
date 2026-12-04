"use client";

import Link from "next/link";
import { IconCart, IconChats, IconMenu } from "../icons";

export function RoundButton({ children, onClick, href, label }: { children: React.ReactNode; onClick?: () => void; href?: string; label: string }) {
  const cls = "glass-strong grid h-12 w-12 place-items-center rounded-full text-[#1d1a3a] transition active:scale-95";
  return href ? (
    <Link href={href} aria-label={label} className={cls}>
      {children}
    </Link>
  ) : (
    <button type="button" aria-label={label} onClick={onClick} className={cls}>
      {children}
    </button>
  );
}

export function CartButton({ slug, count }: { slug: string; count: number }) {
  return (
    <div className="relative">
      <RoundButton href={`/r/${slug}/cart`} label="Carrito">
        <IconCart size={22} />
      </RoundButton>
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--color-peach)] px-1 text-[10px] font-semibold text-white">
          {count}
        </span>
      )}
    </div>
  );
}

export function TopBar({ slug, count, onMenu, onHistory }: { slug: string; count: number; onMenu: () => void; onHistory: () => void }) {
  return (
    <header className="flex items-center justify-between px-4 pt-4">
      <RoundButton onClick={onMenu} label="Menú">
        <IconMenu size={22} />
      </RoundButton>
      <div className="flex gap-2">
        <RoundButton onClick={onHistory} label="Conversación">
          <IconChats size={22} />
        </RoundButton>
        <CartButton slug={slug} count={count} />
      </div>
    </header>
  );
}
