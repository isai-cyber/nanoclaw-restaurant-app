"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({ children, className = "btn btn-dark w-full py-3", pendingText = "Un momento…" }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className={`${className} disabled:opacity-60`}>
      {pending ? pendingText : children}
    </button>
  );
}
