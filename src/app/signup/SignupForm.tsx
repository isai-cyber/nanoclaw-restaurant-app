"use client";

import { useActionState } from "react";
import { signupAction } from "../auth-actions";
import { SubmitButton } from "@/components/SubmitButton";

export function SignupForm() {
  const [state, action] = useActionState(signupAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <div>
        <label className="label" htmlFor="restaurant">Nombre del restaurante</label>
        <input id="restaurant" name="restaurant" required className="input" placeholder="Tacos Don Isaí" />
      </div>
      <div>
        <label className="label" htmlFor="slug">Dirección pública (opcional)</label>
        <div className="flex items-center gap-1 text-sm text-[var(--color-muted)]">
          <span>/r/</span>
          <input id="slug" name="slug" className="input" placeholder="tacos-don-isai" pattern="[a-z0-9-]*" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="name">Tu nombre</label>
        <input id="name" name="name" required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="email">Correo</label>
        <input id="email" name="email" type="email" required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="password">Contraseña</label>
        <input id="password" name="password" type="password" minLength={8} required className="input" />
      </div>
      {state?.error && <p className="text-sm text-rose-600">{state.error}</p>}
      <SubmitButton pendingText="Creando tu restaurante…">Crear restaurante gratis</SubmitButton>
    </form>
  );
}
