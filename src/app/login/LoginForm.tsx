"use client";

import { useActionState } from "react";
import { loginAction } from "../auth-actions";
import { SubmitButton } from "@/components/SubmitButton";

export function LoginForm({ notice }: { notice?: string }) {
  const [state, action] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-3">
      {notice && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{notice}</p>}
      <div>
        <label className="label" htmlFor="email">Correo</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="password">Contraseña</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
      </div>
      {state?.error && <p className="text-sm text-rose-600">{state.error}</p>}
      <SubmitButton>Entrar</SubmitButton>
    </form>
  );
}
